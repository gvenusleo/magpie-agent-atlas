# magpie-agent-atlas 开发约定

## Magpie 对接

接口约定见 [Magpie 官方文档的「Agent 插件」](https://usemagpie.ai/docs/zh/plugins#agents)。`package.json` 的 `magpie.agent` 指向 `atlas.agent.js`，入口运行在 moejs 沙箱中，不使用 Node.js、Bun API 或外部依赖。

- `agent` 声明模型字段 `default_model` 和前缀 `magpie/`。由 Magpie 写入模型、合并配置并在断开时恢复，插件不直接读写用户文件。
- `connect()` 按所选 `model.native_endpoints` 为整个服务选择协议，用 `models` 构建完整清单，只返回 `providers.magpie` 下的具体键路径。
- `own()` 列出 Atlas 自有模型，排除 `magpie` 服务，保留清单外的当前自有模型，方便切回。
- 插件只同步模型支持的思考档位，`default_thinking` 由 Atlas 管理。Atlas 会回退到首档，因此将 `none` 映射为 `off` 后放在末尾。

## 验证

修改插件行为时同步更新 `atlas.test.mjs`，运行 `bun test`。用 Magpie 验证连接和断开时，按 [README](README.md#开发与测试) 使用独立沙箱，避免改动日常配置。
