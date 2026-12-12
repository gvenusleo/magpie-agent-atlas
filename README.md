# magpie-agent-atlas

Magpie Agent 插件，将桌面 AI Agent [Atlas](https://github.com/gvenusleo/Atlas) 接入 [Magpie](https://usemagpie.ai) 的 Agent 页。

## 安装

需要使用支持 `default_model`、内联 `api_key` 和三种模型协议的 Atlas 版本。Atlas v1.3.0 尚不支持这些功能。建议使用包含 [Atlas #102](https://github.com/gvenusleo/Atlas/pull/102) 的构建，避免编辑思考档位时丢失关闭选项或改变默认档。

如果旧版插件使用 `model` 字段，升级后请在 Magpie 中重新选择一次模型，以写入 `default_model`。

从 GitHub 安装：

```sh
magpie plugin add github:gvenusleo/magpie-agent-atlas
```

本地目录开发加载：

```sh
magpie plugin add /path/to/magpie-agent-atlas
```

## 接入方式

在 Magpie 的 Agent 页为 **Atlas** 选择一个 Magpie 模型后，Magpie 会原地更新 `~/.atlas/settings.json`（保留你的其他服务与设置）：

```json
{
  "default_model": "magpie/anthropic/claude-sonnet-4.6",
  "providers": {
    "magpie": {
      "api": "anthropic-messages",
      "base_url": "http://127.0.0.1:3425",
      "api_key": "magpie-atlas",
      "models": {
        "anthropic/claude-sonnet-4.6": {
          "name": "Claude Sonnet 4.6",
          "context_window": 200000,
          "max_output": 64000,
          "modalities": { "input": ["text", "image"], "output": ["text"] },
          "reasoning_options": [{ "type": "effort", "values": ["low", "medium", "high"] }]
        }
      }
    }
  }
}
```

- 插件按所选模型的 `native_endpoints` 选择协议，优先顺序为 OpenAI Responses（`/v1/responses`）、Anthropic Messages（`/v1/messages`）、OpenAI Chat Completions（`/v1/chat/completions`）。没有匹配的端点时使用 OpenAI Responses。`providers.magpie` 下的模型共享该协议，由 Magpie 按需转换请求。
- 在 Atlas 中设置默认思考深度。插件会同步模型支持的档位，将 `none` 映射为 `off`，保留已有的 `default_thinking`。未设置或当前模型不支持该档位时，Atlas 使用模型的第一个可用档位。
- Atlas 优先读取 `~/.atlas/auth.json` 中的密钥，缺失时使用服务配置中的 `api_key`。
- 在 Magpie 中可切回 Atlas 自有模型。断开连接时，Magpie 恢复接入前的服务配置和默认模型。
- 新会话使用新的默认模型。重新打开已有会话时，Atlas 优先使用上次保存的模型。
- 支持 Magpie 资源库（Library）同步全局指令（`~/.atlas/AGENTS.md`）与技能（`~/.atlas/skills`）。

## 开发与测试

```sh
bun test
```

使用独立沙箱测试 Magpie 加载（不触碰日常配置）：

```sh
sb=$(mktemp -d)
m() { env HOME=$sb XDG_CONFIG_HOME=$sb/.config XDG_CACHE_HOME=$sb/.cache MAGPIE_ADDR=127.0.0.1:3499 magpie "$@"; }
m plugin add . </dev/null
m plugin --json
```
