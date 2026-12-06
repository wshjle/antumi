# Kimi Code

Antumi 通过官方 `kimi acp` 接入 Kimi Code CLI，复用通用 ACP driver。支持聊天、任务、预约运行、原生会话恢复、图片输入、权限审批、提问和计划审批；模型及思考级别读取 CLI 实际返回的选项。

## 运行要求

- 使用 Node.js 版 `@moonshot-ai/kimi-code` 2.3.2 或更新版本；旧 Python 版 `kimi-cli` 不支持。
- 可从 设置 → 外部智能体 安装官方 npm 包（需要 Node.js 22.19 以上），也可使用官方独立安装器。启动时会重新核对 PATH 上的 CLI 版本。
- 登录使用 `kimi login`，也可在 Kimi Code 自己的配置中设置模型服务商。Antumi 通过 Kimi Code CLI 的本机接口检查默认模型配置。订阅额度由 Kimi Code 管理的官方账号提供，独立于当前模型服务商。
- 默认数据目录是 `~/.kimi-code`，尊重 `KIMI_CODE_HOME`。

## 会话项目与订阅

Antumi 通过 ACP 创建聊天时，将主项目的实际目录作为 `cwd` 交给 Kimi Code CLI，附加项目随会话传入。Kimi Code 有两种项目身份：CLI 按目录登记的项目（`wd_`）和桌面端手动创建的项目（`wm_`）。同名、同路径也可以有两个项目 ID。CLI 2.3.3 的 ACP 新建接口按目录选项目，其本机 HTTP 新建接口也只接受 `wd_` ID。

要让两个入口今后的聊天出现在同一组，可先在 Antumi 为该目录创建一条容易辨认的会话，再到 Kimi Code 桌面端找到包含它的项目，从该项目新建后续聊天。原有会话仍在各自的项目里。[Kimi Code 项目存储说明](https://moonshotai.github.io/kimi-code/en/configuration/data-locations.html)

无项目的新聊天共用 Antumi 数据目录下的 `chat-workspaces/Antumi 临时聊天`。这些聊天能看见同目录里的文件，聊天记录、附件和会话 ID 仍各自保存。后续添加主项目时沿用 Antumi 的会话交接流程。旧会话按已保存的目录恢复；独立工作树和需要隔离的运行保留实际工作目录。

「外部智能体」显示默认模型配置，状态栏和额度设置显示 Kimi Code 官方订阅返回的额度窗口、已用比例和重置时间。第三方模型可以和已登录的 Kimi Code 订阅共存，订阅额度仅供查看。月总额度由 Kimi 会员各项功能共享。CLI 返回月总额度时直接使用该读数。

若只有短期额度，在状态栏的 Kimi Code 卡片或「设置 → 用量额度」点击「连接订阅页以显示月额度」，在 Antumi 打开的官方页面登录与 CLI 相同的 Kimi 账号。登录后可关闭标签页。桌面端随额度刷新在独立的浏览器会话中读取「总使用量」和重置时间，core 核对网页与 CLI 的账号标识后补入「本月」。也可以点击「立即刷新」。网页登录过期时可重新连接。计费或每轮 token 明细与这些订阅窗口分别计算。

这些查询使用 `kimi web --no-open` 短暂启动仅监听本机的官方接口，查询结束后退出，只安装 CLI 也可使用。Antumi 通过临时进程提供的本机访问地址查询，Kimi Code 自行管理账号凭据。检查配置与列出模型均无需创建原生会话。

## 权限与边界

| Antumi / Kimi 名称 | ACP 模式 | 行为 |
| --- | --- | --- |
| Default | `default` | Kimi 的手动审批规则 |
| Plan | `plan` | Kimi 原生规划模式 |
| Auto | `auto` | Kimi 自动批准安全操作，其他操作询问 |
| YOLO | `yolo` | 全部放行，仅在 Antumi 允许全部放行时可选 |

命令只传 `['acp']`，权限通过会话配置设置；不使用根命令上的 `--auto` 或 `--yolo`，因为它们不配置 ACP 会话。提问使用官方兼容的权限请求桥接，显示单题单选；跳过、取消和中断会关闭对应请求。原生计划审批保留计划正文，批准后回到 Default，计划卡只提供这一执行模式。仅规划阶段可以保存或退回计划，不能批准执行。

Kimi 没有独立的只读工作模式或 Antumi 的「自由编辑」模式。团队设置和启动会提前检查队长、只读成员是否支持只读模式。Kimi 可担任开发测试成员。群聊讨论使用 Plan。参考项目的明确文件修改请求由 Antumi 拒绝，命令的副作用仍由 Kimi 自己的权限规则控制；这些模式不是操作系统沙箱。

会话绑定原工作目录；恢复使用 CLI 声明的 `session/load` 或 `session/resume`，历史重放不会重复进入聊天。工作目录变化或分叉通过交接创建新会话：Kimi 原生 fork 保留来源会话的 MCP 配置，会把旧 Antumi 会话权限带过去，因此不使用原生 fork。

Antumi 的 MCP 和用户选择的 MCP 随会话传入，不改写 Kimi 配置；设置 → MCP 也可导入 `~/.kimi-code/mcp.json`。额外项目通过 ACP additionalDirectories 传入，新建会话生效；恢复时 Kimi 忽略该字段，Antumi 仍在首条消息中告知额外项目路径。知识库规则沿用 ACP 公共启动说明。

暂不注入 Antumi 技能库、不使用 Antumi 托管的模型服务商，也不支持多账号或外部历史导入。Kimi 自己配置的技能和模型服务商照常生效。当前 CLI 返回真实上下文占用，不返回每轮计费 token 明细；Antumi 不用上下文占用代替每轮用量。

## 参考与验证

- [官方 IDE / ACP 文档](https://moonshotai.github.io/kimi-code/en/guides/ides.html)
- [官方配置与数据位置](https://moonshotai.github.io/kimi-code/en/configuration/data-locations.html)
- [官方 ACP 实现](https://github.com/MoonshotAI/kimi-code/tree/main/packages/acp-server)
- 本地只读参考：Multica 的 `server/pkg/agent/kimi.go`（ACP 会话、模型、审批与恢复），Magpie 的 `internal/agent/kimi.go`（新版目录和模型配置）。

`packages/core/src/agents/kimi/fixtures/` 保存官方 2.3.2 CLI 对本地模拟模型的通信记录。测试覆盖版本检测、模式与思考选项、会话恢复及重放、命令审批、提问、计划审批、参考项目拒写和认证失败；不需要真实登录或网络。
