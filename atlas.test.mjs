import { expect, test } from "bun:test"
import { agent, connect, own } from "./atlas.agent.js"

const gateway = {
  url: "http://127.0.0.1:3425",
  v1: "http://127.0.0.1:3425/v1",
  key: "magpie-atlas",
}

test("declares Atlas paths, default_model, prefix, merge key, about metadata, and library targets", () => {
  expect(agent).toMatchObject({
    id: "atlas",
    name: "Atlas",
    website: "https://github.com/gvenusleo/Atlas",
    dir: "~/.atlas",
    config: "~/.atlas/settings.json",
    format: "json",
    model: "default_model",
    prefix: "magpie/",
    merge: ["providers.magpie"],
    ua: ["atlas/"],
    library: {
      instructions: "~/.atlas/AGENTS.md",
      skills: "~/.atlas/skills",
    },
  })
  expect(agent.description).toMatch(/Atlas|desktop AI agent/i)
  for (const lang of ["zh", "zh-TW", "ja", "de", "ko"]) {
    expect(agent.descriptions[lang]?.trim().length).toBeGreaterThan(0)
  }
})

test("leaves default_thinking to Atlas when selecting a model", () => {
  const model = { id: "deepseek/deepseek-chat", efforts: ["none", "low", "high"] }
  const out = connect({ gateway, model, models: [model] })
  expect((agent.settings ?? []).map((setting) => setting.path)).not.toContain("default_thinking")
  expect(out).not.toHaveProperty("default_thinking")
  expect(out["providers.magpie.models"][model.id].reasoning_options).toEqual([
    { type: "effort", values: ["low", "high", "off"] },
  ])
})

test("keeps package.json magpie metadata consistent with agent export and valid inline PNG icon", async () => {
  const pkg = await Bun.file(new URL("./package.json", import.meta.url)).json()
  expect(pkg.magpie.agent).toBe("./atlas.agent.js")
  expect(pkg.magpie.icon).toBe(agent.icon)
  expect(pkg.magpie.name).toBe(agent.name)

  for (const lang of ["en", "zh", "ja", "de", "ko"]) {
    const text = pkg.magpie.summary[lang]
    expect(typeof text).toBe("string")
    expect(text).not.toMatch(/[\r\n\t]/)
    expect(Buffer.byteLength(text, "utf8")).toBeGreaterThan(0)
    expect(Buffer.byteLength(text, "utf8")).toBeLessThanOrEqual(300)
  }

  const prefix = "data:image/png;base64,"
  expect(agent.icon.startsWith(prefix)).toBe(true)
  const png = Buffer.from(agent.icon.slice(prefix.length), "base64")
  expect(png.length).toBeLessThan(1024 * 1024)
  expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
})

test("maps gateway and models into Atlas providers.magpie format", () => {
  const out = connect({
    gateway,
    models: [
      {
        id: "anthropic/claude-sonnet-4.6",
        name: "Claude Sonnet 4.6",
        context: 200000,
        output: 64000,
        images: true,
        efforts: ["high", "medium", "low"],
      },
      {
        id: "deepseek/deepseek-chat",
        name: "DeepSeek Chat",
        context: 128000,
        output: 8192,
        images: false,
      },
    ],
  })

  expect(out).toEqual({
    "providers.magpie.api": "openai-responses",
    "providers.magpie.base_url": "http://127.0.0.1:3425/v1",
    "providers.magpie.api_key": "magpie-atlas",
    "providers.magpie.models": {
      "anthropic/claude-sonnet-4.6": {
        name: "Claude Sonnet 4.6",
        context_window: 200000,
        max_output: 64000,
        modalities: { input: ["text", "image"], output: ["text"] },
        reasoning_options: [{ type: "effort", values: ["low", "medium", "high"] }],
      },
      "deepseek/deepseek-chat": {
        name: "DeepSeek Chat",
        context_window: 128000,
        max_output: 8192,
        modalities: { input: ["text"], output: ["text"] },
      },
    },
  })
})

test("maps none to off at the end, filters ultra, and does not mutate input efforts", () => {
  const efforts = ["ultra", "max", "none", "high", "minimal", "low", "medium", "xhigh", "high"]
  const snapshot = [...efforts]
  const out = connect({
    gateway,
    models: [{ id: "openai/gpt-5.4", efforts }],
  })
  expect(efforts).toEqual(snapshot)
  expect(out["providers.magpie.models"]["openai/gpt-5.4"].reasoning_options).toEqual([
    { type: "effort", values: ["minimal", "low", "medium", "high", "xhigh", "max", "off"] },
  ])
})

test("omits reasoning_options when efforts has no active Atlas levels", () => {
  const out = connect({
    gateway,
    models: [
      { id: "m/none-only", efforts: ["none"] },
      { id: "m/ultra-only", efforts: ["ultra"] },
      { id: "m/empty", efforts: [] },
    ],
  })
  for (const entry of Object.values(out["providers.magpie.models"])) {
    expect(entry).not.toHaveProperty("reasoning_options")
  }
})

test("clamps max_output to context_window and omits non-positive limits", () => {
  const out = connect({
    gateway,
    models: [
      { id: "a/clamped", context: 64000, output: 128000 },
      { id: "a/zero", context: 0, output: 0 },
      { id: "a/output-only", output: 16000 },
    ],
  })
  const models = out["providers.magpie.models"]
  expect(models["a/clamped"]).toMatchObject({ context_window: 64000, max_output: 64000 })
  expect(models["a/zero"]).not.toHaveProperty("context_window")
  expect(models["a/zero"]).not.toHaveProperty("max_output")
  expect(models["a/output-only"]).not.toHaveProperty("context_window")
  expect(models["a/output-only"].max_output).toBe(16000)
})

test("handles empty or omitted models and skips invalid or duplicate entries", () => {
  expect(connect({ gateway })["providers.magpie.models"]).toEqual({})
  const out = connect({
    gateway,
    models: [
      null,
      { id: "" },
      { id: "openai/gpt-5", name: "First" },
      { id: "openai/gpt-5", name: "Duplicate" },
    ],
  })
  expect(out["providers.magpie.models"]).toEqual({
    "openai/gpt-5": {
      name: "First",
      modalities: { input: ["text"], output: ["text"] },
    },
  })
})

test("selects native Atlas wire protocol from selected model's native_endpoints", () => {
  const anthropic = connect({
    gateway,
    model: { id: "anthropic/claude-sonnet-4.6", native_endpoints: ["/v1/messages"] },
    models: [{ id: "anthropic/claude-sonnet-4.6", native_endpoints: ["/v1/messages"] }],
  })
  expect(anthropic["providers.magpie.api"]).toBe("anthropic-messages")
  expect(anthropic["providers.magpie.base_url"]).toBe("http://127.0.0.1:3425")

  const chat = connect({
    gateway,
    model: { id: "deepseek/deepseek-chat", native_endpoints: ["/v1/chat/completions"] },
    models: [{ id: "deepseek/deepseek-chat", native_endpoints: ["/v1/chat/completions"] }],
  })
  expect(chat["providers.magpie.api"]).toBe("openai-completions")
  expect(chat["providers.magpie.base_url"]).toBe("http://127.0.0.1:3425/v1")

  const both = connect({
    gateway,
    model: { id: "openai/gpt-5.4", native_endpoints: ["/v1/chat/completions", "/v1/responses"] },
    models: [],
  })
  expect(both["providers.magpie.api"]).toBe("openai-responses")
  expect(both["providers.magpie.base_url"]).toBe("http://127.0.0.1:3425/v1")

  const geminiFallback = connect({
    gateway,
    model: { id: "google/gemini-2.5-pro", native_endpoints: ["/v1beta/models/{model}:generateContent"] },
    models: [],
  })
  expect(geminiFallback["providers.magpie.api"]).toBe("openai-responses")
  expect(geminiFallback["providers.magpie.base_url"]).toBe("http://127.0.0.1:3425/v1")
})

test("lists user's own supported non-magpie models across all Atlas protocols with direct vendor detection", () => {
  const items = own({
    config: {
      providers: {
        magpie: {
          api: "anthropic-messages",
          base_url: "http://127.0.0.1:3425",
          models: { "anthropic/claude-sonnet-4.6": {} },
        },
        anthropic: {
          api: "anthropic-messages",
          base_url: "https://api.anthropic.com",
          models: { "claude-sonnet-4.6": {} },
        },
        deepseek: {
          api: "openai-completions",
          base_url: "https://api.deepseek.com/v1",
          models: { "deepseek-chat": {} },
        },
        openai: {
          api: "openai-responses",
          base_url: "https://api.openai.com/v1",
          models: { "gpt-5": {}, "gpt-5-mini": {} },
        },
        custom: {
          api: "openai-responses",
          base_url: "https://llm.internal.example/v1",
          models: { "org/model-a": {} },
        },
        unsupported: {
          api: "google-gemini",
          base_url: "https://generativelanguage.googleapis.com",
          models: { "gemini-2.5-pro": {} },
        },
        protoKey: {
          api: "toString",
          base_url: "https://example.com/v1",
          models: { bad: {} },
        },
        incomplete: {
          api: "openai-responses",
          models: { "no-url": {} },
        },
      },
    },
    model: "magpie/anthropic/claude-sonnet-4.6",
  })

  expect(items).toEqual([
    { value: "anthropic/claude-sonnet-4.6", model: "claude-sonnet-4.6", direct: "Anthropic" },
    { value: "custom/org/model-a", model: "org/model-a" },
    { value: "deepseek/deepseek-chat", model: "deepseek-chat", direct: "DeepSeek" },
    { value: "openai/gpt-5", model: "gpt-5", direct: "OpenAI" },
    { value: "openai/gpt-5-mini", model: "gpt-5-mini", direct: "OpenAI" },
  ])
})

test("keeps an undeclared current non-magpie model selectable", () => {
  expect(own({ config: {}, model: "openai/gpt-5" })).toEqual([
    { value: "openai/gpt-5", model: "gpt-5" },
  ])
  expect(own({ config: {}, model: "magpie/openai/gpt-5" })).toEqual([])
})
