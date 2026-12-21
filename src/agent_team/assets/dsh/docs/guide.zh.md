# DeepSeek Harness 的 Agent Teams 角色预设

此插件包为 DSH 0.3.x（声明最低版本 `0.3.0-alpha.1`）提供六个 Agent Teams 角色预设、角色路由及共享技能。路由可行性在 `0.3.0-alpha.1` 测试，角色上下文管理在 `0.3.0-rc.1` 测试。请使用具备预设注册表以及原生团队、派发和技能服务的配置文件；通过路径安装插件包时，请保持生成目录的路径稳定。

| 预设 | 工具权限 |
| --- | --- |
| `agent-team-coordinator` | 读取、图片读取、写入、shell、后台任务、网页、技能、提问、原生团队任务及派发 |
| `agent-team-explorer` | 读取、图片读取、glob、grep、网页 |
| `agent-team-design-agent` | 读取、图片读取、glob、grep、网页 |
| `agent-team-implementer` | 读取、图片读取、写入、shell、后台任务 |
| `agent-team-ops` | 读取、图片读取、写入、shell、后台任务、网页 |
| `agent-team-reviewer` | 读取、图片读取、glob、grep |

启用团队模式后，工作成员可列出、读取、领取和完成主会话共享任务板中的任务。实际工具能力还受宿主沙箱权限、附件存储、模型图片支持及网页服务状态约束。

1. 使用 `agent-team dsh install --profile web` 安装；手动生成的插件包可在 **插件** 中添加其目录的绝对路径。新建会话并确认六个预设 ID 可用。升级 CLI 后使用 `agent-team dsh update --profile web`。
2. 在主会话选择 `agent-team-coordinator`，并启用原生团队模式以使用共享任务板。结构化提问需要宿主的 `userQuestions` 服务和可回答问题的客户端。
3. 对已配置路由的工作角色使用对应 `subagent_*` 工具；未配置路由时也可使用 `subagent` 指定相应 `agent_preset` 和模型。为每个子成员指定独立实例名，并在提示中包含共享任务 ID。

## 配置角色路由

在 Web 的设置中打开 **Agent Teams 角色预设**，或在 **插件** 的路由行选择 **配置**。展开角色，选择 **自定义路由**，选择提供方、模型和可选的推理强度，然后点击 **应用**。选择 **跟随默认路由** 并应用可移除覆盖设置。两个入口均提供可展开的帮助。

在使用原生 DSH 后端的 dsh-TUI 中，在 `/settings` 选择 **Agent Teams 角色预设**，输入 `provider :: model` 或 `provider :: model :: effort`。每个配置文件分别保存路由；更改对协调员之后的派发生效。如果 DSH 在工作成员启动时拒绝路由，请修正路由，或在 Web 中跟随默认路由、在 TUI 中使用空值。升级插件包后需新建协调员会话以加载新工具。

dsh-TUI 0.20.2 和 0.21.1 会在修订冲突后重试设置编辑。0.21.2 的双编辑器测试中，同一配置文件的同一角色两次保存均成功，较晚的旧编辑覆盖了第一次保存。使用 TUI 时请避免在同一配置文件中并发编辑同一角色。

## 角色预设的上下文管理

每个角色都包含隔离的原生压缩与工具结果剪枝组（含 `/compact`）以及预设级 `spill-policy` 写入截断。所有阈值与护栏均可在 **Agent Teams 角色预设** 设置页（Web 设置 / 插件配置，或 TUI `/settings`）中实时修改：

- `coordinatorThresholdRatio`: `0.35`、`workerThresholdRatio`: `0.6`、`retainRatio`: `0.12`
- `headroomTokens` / `maxTokens`: `8192`
- `prunerThresholdChars` / `prunerHeadChars` / `prunerTailChars`: `8192` / `4096` / `1024`
- `spillMaxInlineTokens`: `4000`（设为 `0` 关闭预设级写入截断）
- `minWaitTimeoutMs`: `120000`（设为 `0` 关闭 `wait_agent` 短轮询拦截）
- `bypassAutoReviewForReadOnly`: `true`（启动只读子角色时将 `auto` 降为 `workspace-write`）

在 32,768 token 窗口、4,096 token 输出预留下，协调员默认压力阈值为 11,468 token，工作角色为 19,660 token，尾部保留 3,440 token。当宿主为 `spill-policy`、`session-title-llm` 或 `auto-review` 暴露可写的 volatile 设置时，设置页会自动探测并显示。

在 DSH 配置文件补丁中编辑目标角色的完整插件列表。在 `compaction-basic` 行向其 `config` 加入精确路由覆盖，并将示例提供方和模型替换为你的路由。

```yaml
headroomTokens: 8192
maxTokens: 8192
modelPolicies:
  - provider: example-provider
    model: example-model
    headroomTokens: 2048
    maxTokens: 2048
```

要停用单个角色的该能力，在其 `compaction` 组上设置 `disabled: true`，或从该角色的完整列表中移除该组；这也会移除 `/compact`。在 `$DSH_HOME/profiles/<profile>/cordis.patch.yml`（默认目录 `~/.dsh`）中按顶层 `preset-agent-team-<role>` 行定位；它的 `config` 会替换整个预设配置（含 `plugins`），而不是合并嵌套行。请先复制当前完整配置，并保留其中的工具、派发和 `role-policy` 行；`--patch` 覆盖使用相同的替换规则。其他角色保留各自的组。保存的覆盖会遮蔽之后的插件包更新，升级时请复核。修改后请新建会话验证；移除预设覆盖或恢复原完整配置即可回到默认。请把决定和证据留在任务板、计划、报告和工作树中。

通过 `skill` 加载 `team-coordinate`，查看角色分工和任务生命周期。插件包也会在挂载技能工具时向标准模式提供该技能；同名项目或用户技能可能优先生效。标准模式的普通 `subagent` 默认不包含 `agent_preset`；需要明确选择工作角色时请使用协调员预设。对应预设不可用时，可在本地完成任务，或在提示约束足够且工具允许时派发给通用子成员，并以其当前配置判断工具权限。

共享工作区内请为成员分配不重叠的写入范围；负责人在成员记录进度后审阅结果并验证集成修改。

升级回滚时，在受影响的配置文件中重新安装上一版插件包。请将下方命令的配置文件名和上一版插件包的绝对路径替换为实际值。

```sh
dsh plugin --profile web add file:/absolute/path/to/previous-bundle
```

移除此次升级引入的预设覆盖，然后新建会话确认六个角色预设均可用。既有会话和任务记录无需迁移。要彻底移除角色预设，请在 DSH 中卸载本插件包。
