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

// Inline 128x128 PNG derived from Atlas's resources/icon.png so Magpie caches
// it immediately without relying on remote fetches or stale URL hashes.
const ICON =
  "data:image/png;base64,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"

const SUPPORTED_APIS = {
  "openai-responses": true,
  "openai-completions": true,
  "anthropic-messages": true,
}

export const agent = {
  id: "atlas",
  name: "Atlas",
  icon: ICON,
  website: "https://github.com/gvenusleo/Atlas",
  description:
    "Native desktop AI agent written in Go with built-in subagents, side chat, external ACP agents, and mobile remote control.",
  descriptions: {
    zh: "用 Go 编写的原生桌面 AI Agent，支持内置子代理、只读旁白、外部 ACP Agent 与移动端远程控制。",
    "zh-TW": "以 Go 編寫的原生桌面 AI Agent，支援內建子代理、唯讀旁白、外部 ACP Agent 與行動端遠端控制。",
    ja: "Go で書かれたネイティブデスクトップ AI エージェント。内蔵サブエージェント、読み取り専用サイドチャット、外部 ACP エージェント、モバイルリモート操作に対応します。",
    de: "Nativer Desktop-KI-Agent in Go mit integrierten Subagenten, schreibgeschütztem Side Chat, externen ACP-Agenten und mobiler Fernsteuerung.",
    ko: "Go로 작성된 네이티브 데스크톱 AI 에이전트예요. 내장 서브에이전트, 읽기 전용 사이드 채팅, 외부 ACP 에이전트, 모바일 원격 제어를 지원해요.",
  },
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
