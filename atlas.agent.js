// Atlas (https://github.com/gvenusleo/Atlas) stores its default model and
// provider catalog in ~/.atlas/settings.json. Atlas manages default_thinking.
// Providers speak OpenAI Responses ("openai-responses"), OpenAI Chat
// Completions ("openai-completions"), or Anthropic Messages
// ("anthropic-messages"), and a provider entry may carry an optional inline
// "api_key" as a fallback when ~/.atlas/auth.json has no entry.
//
// This module runs inside Magpie's moejs sandbox: no Node/Bun APIs or external
// imports. Magpie merges "providers.magpie" beside the user's own providers,
// sets "default_model" to "magpie/<provider>/<model>", and restores everything
// cleanly when switched off.

const ICON = "https://raw.githubusercontent.com/gvenusleo/Atlas/main/resources/icon.png"

const SUPPORTED_APIS = {
  "openai-responses": true,
  "openai-completions": true,
  "anthropic-messages": true,
}

export const agent = {
  id: "atlas",
  name: "Atlas",
  icon: ICON,
  dir: "~/.atlas",
  config: "~/.atlas/settings.json",
  format: "json",
  model: "default_model",
  // Atlas splits model references on the first "/", so "magpie/<provider>/<id>"
  // resolves to provider "magpie" and sends "<provider>/<id>" to the gateway.
  prefix: "magpie/",
  // Return leaf paths under providers.magpie so Magpie detects drift on edits
  // and tracks providers.magpie.api_key as its wiring mark; merge ensures
  // empty providers.magpie (and providers if Magpie created it) is removed on
  // disconnect.
  merge: ["providers.magpie"],
  ua: ["atlas/"],
  notice:
    "New Atlas sessions use the new default. Reopened sessions prefer their saved model. Atlas 新会话使用新的默认模型，已有会话优先使用上次保存的模型。",
  library: {
    instructions: "~/.atlas/AGENTS.md",
    skills: "~/.atlas/skills",
  },
}

// Without a compatible default_thinking, Atlas uses the first supported level.
// Keep active levels in ascending order and put Magpie's "none" (Atlas "off") last.
const ACTIVE_LEVELS = ["minimal", "low", "medium", "high", "xhigh", "max"]

const SERVICE_HOSTS = [
  ["api.openai.com", "OpenAI"],
  ["api.anthropic.com", "Anthropic"],
  ["api.githubcopilot.com", "GitHub Copilot"],
  ["openrouter.ai", "OpenRouter"],
  ["generativelanguage.googleapis.com", "Google"],
  ["api.deepseek.com", "DeepSeek"],
  ["api.moonshot.ai", "Moonshot"],
  ["api.moonshot.cn", "Moonshot"],
  ["dashscope-intl.aliyuncs.com", "Alibaba"],
  ["dashscope.aliyuncs.com", "Alibaba"],
  ["api.z.ai", "Z.ai"],
  ["open.bigmodel.cn", "Zhipu"],
  ["api.minimax.io", "MiniMax"],
  ["api.minimax.cn", "MiniMax"],
  ["api.x.ai", "xAI"],
  ["api.groq.com", "Groq"],
  ["api.mistral.ai", "Mistral"],
]

function mapEfforts(efforts) {
  if (!Array.isArray(efforts) || efforts.length === 0) return []
  const seen = {}
  for (const raw of efforts) {
    if (typeof raw !== "string") continue
    const level = raw === "none" ? "off" : raw
    seen[level] = true
  }
  const active = []
  for (const level of ACTIVE_LEVELS) {
    if (seen[level]) active.push(level)
  }
  if (active.length === 0) return []
  if (seen.off) active.push("off")
  return active
}

function modelEntry(model) {
  const entry = {
    name: model.name || model.id,
    modalities: {
      input: model.images ? ["text", "image"] : ["text"],
      output: ["text"],
    },
  }
  if (model.context > 0) entry.context_window = model.context
  if (model.output > 0) {
    entry.max_output = model.context > 0 ? Math.min(model.output, model.context) : model.output
  }
  const values = mapEfforts(model.efforts)
  if (values.length > 0) {
    entry.reasoning_options = [{ type: "effort", values }]
  }
  return entry
}

function hostOf(url) {
  const match = /^https?:\/\/([^/:?#]+)/i.exec(String(url || "").trim())
  return match ? match[1].toLowerCase() : ""
}

function directVendor(baseURL) {
  const host = hostOf(baseURL)
  if (!host) return ""
  for (const [known, vendor] of SERVICE_HOSTS) {
    if (host === known || host.endsWith("." + known)) return vendor
  }
  return ""
}

// Pick the native Atlas wire protocol for the selected model so Magpie can
// forward it without translation when possible; other models in the catalog
// still work through Magpie's gateway translation.
function pickWireAPI(model, gateway) {
  const endpoints = Array.isArray(model?.native_endpoints) ? model.native_endpoints : []
  if (endpoints.includes("/v1/responses")) {
    return { api: "openai-responses", baseURL: gateway.v1 }
  }
  if (endpoints.includes("/v1/messages")) {
    return { api: "anthropic-messages", baseURL: gateway.url || gateway.v1 }
  }
  if (endpoints.includes("/v1/chat/completions")) {
    return { api: "openai-completions", baseURL: gateway.v1 }
  }
  return { api: "openai-responses", baseURL: gateway.v1 }
}

export function connect({ gateway, model, models } = {}) {
  const catalog = {}
  for (const m of models || []) {
    if (!m || typeof m.id !== "string" || !m.id || Object.prototype.hasOwnProperty.call(catalog, m.id)) {
      continue
    }
    catalog[m.id] = modelEntry(m)
  }
  const wire = pickWireAPI(model, gateway)
  return {
    "providers.magpie.api": wire.api,
    "providers.magpie.base_url": wire.baseURL,
    "providers.magpie.api_key": gateway.key,
    "providers.magpie.models": catalog,
  }
}

export function own({ config, model } = {}) {
  const out = []
  const seen = {}
  const providers = config && typeof config.providers === "object" && config.providers ? config.providers : {}
  for (const pid of Object.keys(providers).sort()) {
    if (pid === "magpie") continue
    const provider = providers[pid]
    if (!provider || typeof provider !== "object") continue
    if (!Object.prototype.hasOwnProperty.call(SUPPORTED_APIS, provider.api) || !String(provider.base_url || "").trim()) {
      continue
    }
    const direct = directVendor(provider.base_url)
    const models = provider.models && typeof provider.models === "object" ? provider.models : {}
    for (const mid of Object.keys(models).sort()) {
      const value = `${pid}/${mid}`
      seen[value] = true
      out.push(direct ? { value, model: mid, direct } : { value, model: mid })
    }
  }
  const current = typeof model === "string" ? model.trim() : ""
  if (current && !current.startsWith("magpie/") && !seen[current]) {
    const slash = current.indexOf("/")
    const display = slash > 0 && slash < current.length - 1 ? current.slice(slash + 1) : current
    out.unshift({ value: current, model: display })
  }
  return out
}
