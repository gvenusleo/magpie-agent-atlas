# magpie-agent-atlas

Magpie Agent 插件，将桌面 AI Agent [Atlas](https://github.com/gvenusleo/Atlas) 接入 [Magpie](https://usemagpie.ai) 的 Agent 页。

## 安装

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
  "model": "magpie/anthropic/claude-sonnet-4.6",
  "providers": {
    "magpie": {
      "api": "openai-responses",
      "base_url": "http://127.0.0.1:3425/v1",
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

- 请求走 Magpie 的 OpenAI Responses 端点（`/v1/responses`），可直接使用 Magpie 路由的所有模型。
- 依赖 Atlas 支持服务条目中的可选内联 `api_key` 回退（优先读取 `~/.atlas/auth.json`，缺失时使用 `settings.json` 中的 `api_key`）。
- 切回 Atlas 自己的模型或关闭开关后，Magpie 自动恢复 `settings.json` 中的原配置。
- 新建或重新打开 Atlas 会话即可生效，无需重启应用。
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
