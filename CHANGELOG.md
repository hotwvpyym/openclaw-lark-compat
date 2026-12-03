## 2026.10.17 — 2026-12-03（流式卡片页脚模型名：fallback 期间显示实际生效模型）

> 真机验证缺陷报告（2026-12-03，OpenClaw 2026.12.1 生产环境）：10.16 整体兼容核验通过，唯一缺陷为本条修复项。

- **根因**：`src/card/streaming-card-controller.ts` 的 `extractFooterSessionMetrics` 页脚模型名只读 `entry.model`（会话选定模型）。核心在限流回退命中时刻意保持 `entry.model` 不变（`preserveRuntimeModel`，防止一次 429 永久改写用户选定配置），并把实际生效模型写入同条 entry 的 `fallbackNotice.activeModel`；插件未读取该字段，导致页脚显示 `kimi-for-coding` 而实际由 `deepseek/deepseek-flash` 应答，与「Model switched from … (rate_limit)」提示自相矛盾，误导成本归因。
- **修复（缺陷报告方案 A）**：`kind === "active"` 且 `activeModel` 为非空字符串时优先取 `activeModel`（trim），否则回到 `entry.model`；全程类型收窄与可选链，旧核心（无 `fallbackNotice` 字段）行为不变；「任一指标存在」判定保持既有语义。回退结束后核心清除该字段，页脚自动回到选定模型，不残留旧值。
- **回归测试**：新增 `tests/footer-model-fallback.test.ts`（fallback 生效优先/非 active 回退/activeModel 缺失或空白/trim/旧核心兼容/畸形 fallbackNotice/无指标时返回 undefined）。
- **验收对照**（缺陷报告第七节）：限流回退期间页脚显示实际模型；回退结束显示选定模型；单模型会话与修复前行为一致；旧核心不显示 undefined；其余页脚指标不受影响。
- **真机复验**：2026-12-03 用户确认 OpenClaw 2026.12.1 生产环境验证通过——限流回退期间页脚显示实际生效模型、回退恢复后回到选定模型、其余页脚指标与消息收发无回归。
- `package.json`：版本号 `2026.10.16 → 2026.10.17`（10.16 已真机验证并发现缺陷，按纪律升版重打包，10.16 从未对外发布）。

## 2026.10.16 — 2026-12-02（UAT 安全策略根治 + feishu_drive 建文件夹修复）

> 2026.10.15 的 UAT 策略改动因源码工作区丢失未及发布，本版将其复刻重建（与权威 10.15 dist 5 文件逐字节一致验证）后合并发布。

- **UAT 安全策略根治（原 10.15 内容，ClawHub MCP05 Warning）**：
  - 新增集中策略模块 `src/core/uat-policy.ts`；`uat-client.ts` 增 `uatPolicy` 入口断言；`tool-client.ts` `_invokeInternal` 策略解析/断言；`oauth.ts` 授权流入口策略门 + scope 过滤 + `uat_scope_blocked` 结构化错误 + pending flow 保存前复检丢弃；`auto-auth.ts` 增 UatDisabledError/UatScopeBlockedError 分支。
  - `channels.feishu.uat` 与 `channels.feishu.accounts.<id>.uat` 声明的 `enabled/allowedScopes/blockedScopes` 在用户令牌工具调用、token 读取/刷新、全部授权流程集中强制；禁用时已存 token 不绕过、挂起授权流作废、revoke 保持可用。
  - 新增 `tests/uat-policy.test.ts` 20 用例（10.15 原版测试不在 dist 内，凭模块行为重写）。
- **feishu_drive 修复「建文件夹不带父目录 token 失败」**：
  - 根因：插件此前无 `create_folder` 动作，AI 通过 `create_document`/`copy` 等带 `folder_token` 的动作建目录必然失败；且旧 `copy` 的 `folder_token: targetFolderToken as any` 未传时字段被 JSON 序列化丢弃（飞书 copy API 该字段必填）。
  - `src/tools/oapi/drive/file.ts` 新增 `create_folder` 动作（`name` 必填；`folder_token` 可选，不传=根目录（飞书空串语义），兼容 `parent_node` 别名），响应返回 `{token,url}`。
  - `copy` 未传 `folder_token` 时经 `GET /open-apis/drive/explorer/v2/root_folder/meta`（`feishu_drive_file.get_root`）取根目录 token 兜底，兑现「不传则复制到根目录」承诺。
  - `src/core/tool-scopes.ts` 增 `feishu_drive_file.create_folder` / `feishu_drive_file.get_root` 两条空数组 scope 条目（两 API 均为「任一权限即可」，无法用 AND 预检表达，由飞书 API 层返回 1061004 类明确错误）。
  - 新增 `tests/tool-scopes-drive.test.ts` 4 用例（含 TOOL_SCOPES 完整性检查）。
- **SkillSpector 审计文档层修复（根治 ClawHub scan=suspicious）**：
  - 根因分析（scan download 10.14 报告）：ClawScan 判 suspicious 的主因是 10.14 代码「声明的 UAT 禁用/scope 限制未在执行路径强制」（即上条已根治的 UAT 策略问题）；另 SkillSpector 对 10.14 结果为 null、Endor 分析 failed（管道失败，需发布新版本触发重扫）；公开审计页 2 个 Medium findings（附件上传缺隐私警告、batch_delete 空行清理缺确认）停留在 2026.10.10 老版本。
  - 附件上传指令站点（bitable SKILL.md 附件行、record-values.md type=17 与 1254303 排错节、examples.md 场景 7 步骤 1、field-properties.md type=17、task SKILL.md 执行前必读）全部补「本地文件内容将传输至飞书服务器/挂载目标任务」隐私警告与「仅上传用户明确要求的文件」约束。
  - `examples.md` 模式 B 去除「必须先删除 / 步骤 5-6 必需不能跳过」强制措辞，改为「建议先清理 + 删除前向用户展示待删清单（record_id 与字段摘要）获明确确认后才执行 batch_delete，不同意时给出替代路径」；步骤 6 警告与 SKILL.md 空行坑说明同步加确认要求。
- **OpenClaw 2026.12.1 兼容验证**：`clawhub package validate --openclaw-version 2026.12.1` PASS（0 breakage / 0 warning / 0 deprecation；SDK 370 exports 下所用 17 个子路径全部存在，与 16 项弃用面零交集）。
- `package.json`：版本号 `2026.10.14 → 2026.10.16`（10.15 从未发布，直接跳号）。
- 本地验证：typecheck 0 error；lint 0 error（32 warning 为仓库原有）；tests 475/475（57 文件 = 451 基线 + 20 UAT + 4 drive）；UAT-only 状态构建与权威 10.15 dist 5 文件逐字节一致（byte-identity 复刻验证）；dist 5 文件核验。

## 2026.10.14 — 2026-11-10（ClawHub 10.13 重扫 3 findings 根治：SSRF 真 pin + 内存上限 + abort 授权）

- **SSRF 根治（Error）** `src/messaging/outbound/media.ts`：
  - 字符串前缀判断替换为正经 CIDR 数值匹配（IPv4 32位整数 / IPv6 BigInt），覆盖 16 段 v4 保留 CIDR + 8 段 v6 保留 CIDR。
  - `dns.lookup({ all:true, verbatim:true })` 同时解析并校验所有 A 与 AAAA 地址，任意一个命中黑名单即拒绝。
  - **连接 pin（DNS rebinding 根治）**：校验通过后用 `node:https.request` 直连已批准 IP，TCP 不再走系统 resolver；TLS SNI 与 Host 头仍用原域名，证书校验与虚拟主机正常。
  - 每跳重定向都重新执行「解析→校验→pin」，5 跳上限。
- **远程媒体无界 buffer（MCP05 Warning）**：
  - 25MB 硬上限：`Content-Length` 早拒；流式读取累计字节数超限立即 `req.destroy()`。
  - 并发下载信号量上限 4，防突发下载打爆网关内存。
- **abort fast-path 授权（MCP07 Warning）**：
  - `ActiveDispatcherEntry` 增加 `initiatorOpenId`，dispatch 时记录发起者 open_id。
  - 群聊中只有发起当前会话的用户发「停止」才触发 abort，其他群成员的同类消息走正常队列不再打断别人的运行；私聊（p2p）保持原行为。
- `package.json`：版本号 `2026.10.13 → 2026.10.14`。本地验证：typecheck 0 / lint 0 err / tests 451/451 / clawhub validate PASS（0 findings）。
- 真机验证：**通过**（OpenClaw 2026.11.2 与 2026.11.4 双环境实测，消息收发/卡片/媒体/abort 授权均正常；2026.11.4 兼容四重排查全绿：validate 0 breakages、29 符号类型+运行时面一致、弃用清单零交集）。

# Changelog

## 2026.10.13 — 2026-11-10（ClawHub 10.12 重扫唯一 Warning 修复：远程媒体下载重定向 SSRF 收紧）

- `src/messaging/outbound/media.ts`：远程媒体下载改为手动处理重定向（`redirect: "manual"`），每个跳转目标在连接前重新执行 SSRF 校验，最多 5 跳——修复 ClawHub 审计 Warning「Remote Media Downloads Follow Redirects Without Revalidating Destinations」。
- `src/messaging/outbound/media.ts`：地址黑名单补全——IPv4-mapped IPv6（`::ffff:10.x.x.x` 形式解包）与 CGNAT 段 `100.64.0.0/10` 纳入私有/保留地址拒绝范围。
- `src/messaging/outbound/media.ts`：DNS 解析失败由 warn 放行改为直接拒绝（fail closed，防歧义解析/rebinding，错误附 cause）。
- `package.json`：`undici-types` 从 dependencies 移至 devDependencies（纯类型包，构建期类型导入，不随包安装）；版本号 `2026.10.12 → 2026.10.13`。

## 2026.10.12 — 2026-11-09（ClawHub Security Audit 9 组修复：权限默认值收敛 + 身份描述对齐 + VC 副作用消除）

**变更：**

- **新建日程参会人默认权限收敛（审计 High）**：`src/tools/oapi/calendar/event.ts` 新建日程的 `attendee_ability` 默认值由 `can_modify_event` 改为 `none`，与工具 schema 描述一致；需参会人可编辑日程时须显式传 `can_modify_event`。`skills/feishu-calendar/SKILL.md` 参会人权限说明同步更新。
- **云文档评论工具身份描述对齐（审计 High）**：`src/tools/oapi/drive/doc-comments.ts` 工具描述由「以用户身份」更正为「以应用身份」（评论操作实际使用应用凭据 `as: 'tenant'`，访问范围限于应用可见的文档），描述与实现一致。
- **Synthetic VC final 不再回发 DM（审计 Medium）**：`src/messaging/inbound/dispatch.ts` 移除「VC 合成会话 final 结果显式 DM 邀请人」的发送块，final 载荷一律丢弃并记录日志，消除会议场景对邀请人的隐式 IM 副作用；`tests/vc-synthetic-notify.test.ts` 断言同步为不发送。
- **MCP 启动依赖 pin 版本（审计 Medium）**：`bin/openclaw-lark.js` 默认 `@larksuiteoapi/openclaw-lark-tools` 由最新浮动改为 pin `1.0.47`（当前发布版），避免 npx 拉取未经验证的新版本。
- **bitable 文档警告补全（审计 Missing User Warnings）**：`skills/feishu-bitable/references/examples.md` `batch_delete` 两处补「删除不可恢复」警告；客户/外部数据导入场景补隐私提示（确认数据来源与表格归属后再写入）。
- **授权提示按需化（审计措辞）**：`src/tools/auto-auth.ts` / `src/tools/oauth-cards.ts` 授权卡片文案由「申请所有权限」改为「按需完成应用所需授权」，保留「授予所有用户权限」作为一次性授权的可选项。
- `package.json`：版本号 `2026.10.11 → 2026.10.12`；README 双语同步（版本号 / tgz 文件名 / 最新验证版本 2026.10.10）。

## 2026.10.11 — 2026-11-04（README 双语同步 + 附件隐私警告补全 + 内部材料出库收尾）

**变更：**

- **README 双语章节精简同步**（双语一致）：第一章「本版本修复的核心问题」5 条并述 2026.10.10 内容（8.1–10.x 全线兼容 / 页脚六项 / manifest 契约合规 / 命令授权透明 / 安全与维护含审计 8 项修复与内部材料不入包）；「兼容版本」更新：当前最新验证版本 **2026.10.10（官方 stable，生产实测）**；版本号 / tgz 文件名 / 版本标注同步为 2026.10.11。
- **附件隐私警告补全（ClawHub Finding 4/5 引用点）**：`skills/feishu-bitable/references/record-values.md` 附件段（原 L438 附近）与「附件未挂载（错误码 1254303）」处理段补隐私/安全提示——附件以用户身份上传至当前多维表格、禁止直接传入外部 URL/本地路径/他表 file_token、写入前确认表格归属。
- **内部材料出库收尾**：`reports/hot-reload/REPORT.md`（内部热重载审计材料）解除 git 跟踪并加入 `.gitignore`，远端仓库 tree 不再包含 `reports/` 下任何内部材料。
- **getSessionEntry 退役决策记录**：同步 API 将于官方 **2026-12-31** 退役；`getSessionEntryCompat` 双路径兼容层（10.4+ 异步 `getSessionEntryAsync` / ≤10.3 同步回退）为最终方案——为兼容 8.1–10.3 保留同步回退分支，ClawHub `sdk-deprecated-api` 提示 1 条登记不阻断；退役日期后如最低支持版本提升至 10.4+ 可移除同步分支。
- `package.json`：版本号 `2026.10.10 → 2026.10.11`。

## 2026.10.10 — 2026-10-26（安全审计 8 项修复 + 命令拒绝提示 + channelId 分离 + 内部材料出库）

**变更：**

- **ClawHub 安全审计 8 项 Medium 全部修复（skills 文案层，不影响插件功能）**：
  - 触发词限定（3 项）：`feishu-im-read` / `feishu-bitable` / `feishu-task` 的 Skill 触发词限定为「意图明确为飞书场景」，避免无飞书上下文时被误触发；
  - 输出处理（5 项）：bitable 附件上传与 examples.md 上传示例新增外发隐私警告；im-read 资源下载改为「仅在用户明确需要或任务必要时」才拉取，避免自动下载私有内容；bitable 批量删除补充「不可恢复、执行前核对仅含空行」警告；calendar 时区由「固定 Asia/Shanghai」改为「默认 Asia/Shanghai，优先以用户/会话所在时区为准」。
- **命令拒绝原因提示（Issue #1 报告者建议 1）**：命令授权被拒（`commandAuthorized=false`）时，不再静默结束（`delivered=false`），向发送者回复明确的拒绝原因（需在账号 `allowFrom` 或全局 `commands.ownerAllowFrom` 中授权）。
- **channelId 与 conversation.id 分离（Issue #1 报告者建议 3）**：10.x ingress 授权路径中，`channelId` 固定为通道标识 `feishu`，真实聊天标识改传 `conversation.id`（`conversationId` 参数），不再混用。
- **session-store 读取迁移收敛**：`src/card/tool-use-config.ts` 的 SDK 同步兜底 `getSessionEntry`（2026-12-31 退役）改走 `getSessionEntryCompat` 双路径兼容层（10.4+ 异步 / ≤10.3 同步）；直读失败单独捕获后继续走兼容层兜底，不吞回退路径。
- **内部材料出库**：`reports/auth-consistency/` 与 `reports/compat-analysis/`（内部审计材料）解除 git 跟踪并加入 `.gitignore`，不再随公开仓库外发。
- `package.json`：版本号 `2026.10.9 → 2026.10.10`。

## 2026.10.9 — 2026-10-25（contracts.tools 声明 + 命令 owner 授权修复）

**变更：**

- **manifest 声明 contracts.tools（Issue #2）**：`openclaw.plugin.json` 顶层新增 `contracts.tools`（39 个 `feishu_*` 工具，与代码 `registerTool` 逐一对应，含 doc 系列 `fetch/create/update` 与 `ask_user_question`）。OpenClaw 10.x 主机要求插件在注册 agent 工具前声明 `contracts.tools`，此前缺失导致 10.x 主机拒绝工具注册；本版本补齐后，已真机验证重启 0 条注册拒绝警告。
- **命令 owner 授权修复（Issue #1）**：`src/messaging/inbound/command-auth-compat.ts` 的 10.x ingress 路径原将 `commandOwnerAllowFrom` 仅设为账号级 `allowFrom`；当账号未显式配置 `allowFrom`（`dmPolicy=pairing`）而发送者已列入全局 `commands.ownerAllowFrom` 时，主人系统命令被静默拒绝（`delivered=false`）。修复：命令 owner 白名单改为「账号级 allowFrom ∪ 全局 `commands.ownerAllowFrom`（按 `feishu:` 前缀归一化为纯 senderId）」，paired owner 未配 allowFrom 时命令可正常授权。
- `package.json`：版本号 `2026.10.8 → 2026.10.9`。

## 2026.10.8 — 2026-10-19（npm 10.7 渠道修复重发 · 三渠道统一）

**背景与变更：**

- **修复 npm 10.7 渠道打包事故**：2026.10.7 发布时 npm 渠道包遗漏 `dist/` 构建产物（git 仓库不跟踪 dist，发布流程从 clone 源码打包所致），该渠道包不完整、无法运行。
- **升版重发**：npm 撤回受账号 2FA 策略限制（unpublish 需 2FA 验证），坏版本无法删除，故升版发布 **2026.10.8**（内容与 2026.10.7 同源、构建产物完整），三渠道（npm / GitHub Release / ClawHub）统一为 2026.10.8。
- 功能变更与 2026.10.7 完全一致：OpenClaw 2026.10.5 兼容、footer 读库双路径修复（session_nodes / session_entries）、getSessionEntry 迁移、P6 措辞修复、实验三项不进标品。
- `package.json`：版本号 `2026.10.7 → 2026.10.8`。
- README（中英双语）：当前版本与安装示例同步 2026.10.8，补充 10.7 npm 事故说明。

**发布形态：**

- 权威 tgz：`hotwvpyym-openclaw-lark-2026.10.8.tgz`
- 三渠道同源发布：npm `@hotwvpyym/openclaw-lark@2026.10.8`（latest）/ GitHub Release `v2026.10.8` / ClawHub 2026.10.8
- 兼容范围不变：OpenClaw `>=2026.8.1`

All notable changes to this project are documented in this file.

## 2026.10.7 — 2026-10-19（OpenClaw 2026.10.5 兼容 + footer 读库双路径修复）

**变更：**

- **OpenClaw 2026.10.5 兼容**：SDK devDependency `2026.10.3 → 2026.10.5`，typecheck / lint / 445 tests 全绿
- **footer 指标读库修复（核心）**：OpenClaw 10.4+ 将会话主表从 `session_entries` 迁移为 `session_nodes`（entry_json 列结构不变），旧直读 SQL 在 10.4+ 上恒空，导致消息卡片 footer 的「上下文 / 缓存 / 输入输出 token」三项不显示。修复：新增 `src/card/session-store-compat.ts` 兼容层，直读 SQL **双路径探测表名**（`session_nodes` 优先、`session_entries` 回退），8.1 ~ 10.5 全线可用
- **getSessionEntry 退役迁移**：plugin-sdk 同步 `getSessionEntry` 将于 2026-12-31 退役，10.4+ 提供异步 `getSessionEntryAsync`。兼容层运行时探测异步 API（存在走异步，≤10.3 回退同步）；`streaming-card-controller` 的 SDK 兜底与 `tool-use-config` 的 verbose 读取均改走兼容层/直读双路径
- **ClawHub P6 措辞修复**：`skills/feishu-channel-rules/SKILL.md` 移除 `alwaysActive: true` 与「Always active in Lark conversations」等措辞（此前 skillSpector 审计 2×HIGH System Prompt Leakage）
- **实验三项不进标品**：footer 实验（工具统计 / 会话短标识 / 首 token 延迟）保持在实验分支自用验证，本标品版本不含这三项
- `package.json`：版本号 `2026.10.6 → 2026.10.7`
- README（中英双语）：兼容版本最新验证 `2026.10.3 → 2026.10.5`，架构说明补 10.4+ `session_nodes` 迁移说明

**发布形态：**

- 权威 tgz：`hotwvpyym-openclaw-lark-2026.10.7.tgz`
- 三渠道同源发布：npm `@hotwvpyym/openclaw-lark@2026.10.7`（latest）/ GitHub Release `v2026.10.7` / ClawHub 2026.10.7
- 兼容范围不变：OpenClaw `>=2026.8.1`

## 2026.10.6 — 2026-10-15（README 精简 + 版本表述修正）

**变更：**

- README（中英双语）精简：第二章「兼容版本」压缩为一行声明（仅列 OpenClaw 平台版本 8.1/8.35/9.6/9.7/9.8/10.3，移除误插入的插件版本行——OpenClaw 平台未发布 10.4/10.5）；第六章「版本历史」改为引导访问 GitHub Releases（每个版本更新详情在 Releases body 写清）
- 修正第一章对齐验证表述（10.3/10.4 → 10.3，OpenClaw 平台版本）与 contracts 告警消除版本（10.4 → 10.5）
- `package.json`：版本号 `2026.10.5` → `2026.10.6`，`build.openclawVersion` 同步

**影响：** 纯文档/版本号改动，插件运行时功能、兼容性、配置全部不变。

**发布形态：**

- 权威 tgz：`hotwvpyym-openclaw-lark-2026.10.6.tgz`
- 三渠道同源发布：npm `@hotwvpyym/openclaw-lark@2026.10.6`（latest）/ GitHub Release `v2026.10.6` / ClawHub 2026.10.6
- 兼容范围不变：OpenClaw `>=2026.8.1`

## 2026.10.5 — 2026-10-15（元数据规范化终版：移除 contracts 字段，ClawHub 扫描归零）

**为什么 10.3 → 10.4 → 10.5 间隔这么短：**

- 10.3 发布后，ClawHub **提交后安全扫描**（比本地 `clawhub package validate` 严格）检出 `manifest-unknown-contracts`（P1）：`contracts.tools` 声明的 key 不在平台契约白名单
- 10.4（同日）将 `contracts.tools` 39 个官方 7.16 遗留 key 对齐为官方内置 @openclaw/feishu@2026.10.3 的 14 个能力域级 key——**发布后平台扫描仍报同一告警**。实证结论：官方内置插件的工具名（feishu_*）同样不在 ClawHub 契约白名单（官方内置插件不经过 ClawHub 扫描注册，其工具名不会进入平台注册表）
- 10.5（本版）按平台指引（"Remove unsupported contract keys or move them to a documented OpenClaw contract field"）**直接移除 `contracts` 字段**，扫描告警归零

**变更：**

- `openclaw.plugin.json`：删除整个 `contracts` 字段（顶层 keys 变为 id/name/channels/skills/configSchema/channelConfigs 六个）
- `package.json`：版本号 `2026.10.4` → `2026.10.5`，`build.openclawVersion` 同步
- README（中英双语）与 CHANGELOG 同步更新

**影响说明（重要）：**

- `contracts` 是**静态能力所有权元数据**，仅用于 tool discovery 优化（让 OpenClaw 按需加载拥有目标工具的插件运行时），**不参与插件运行时逻辑**
- 官方文档明确：工具没有 `toolMetadata`/`contracts` 声明时，OpenClaw 保留既有行为——tool contract 匹配 policy 时正常加载拥有插件
- **插件运行时功能、39 个飞书工具、OpenClaw 8.1–10.3 兼容性（command-auth-compat 双路径）、footer/configSchema 41 字段、授权一致性 3840 组——全部不变**
- ClawHub 平台扫描预期 **0 errors / 0 warnings**
- 三渠道同源重新发布：npm `@hotwvpyym/openclaw-lark@2026.10.5` / GitHub Release `v2026.10.5` / ClawHub `@hotwvpyym/openclaw-lark` 2026.10.5

**发布形态：**

- 权威 tgz：`hotwvpyym-openclaw-lark-2026.10.5.tgz`
- 兼容范围不变：OpenClaw `>=2026.8.1`（8.1 / 8.35 / 9.6 / 9.7 / 9.8 / 10.3 实证）

## 2026.10.4 — 2026-10-15（元数据规范化第一步：contracts 对齐官方内置命名）

**为什么距 10.3 仅一天就发布 10.4：**

- 10.3 发布后，ClawHub **提交后安全扫描**（比本地 `clawhub package validate` 更严格，本地已 PASS）检出 `manifest-unknown-contracts`（P1）：manifest `contracts.tools` 声明的 39 个 contract keys 与平台契约白名单不一致
- 这 39 个 key 源自官方 @larksuite/openclaw-lark **2026.7.16 的遗留命名**（npm 包实测：官方 7.16 同样声明这 39 个 key）；官方内置 @openclaw/feishu@2026.10.3 已迁移为 **14 个能力域级 key**（`feishu_app_scopes` / `feishu_bitable_*` / `feishu_chat` / `feishu_doc` / `feishu_drive` / `feishu_perm` / `feishu_wiki`），交集仅 `feishu_chat` 一个

**变更：**

- `openclaw.plugin.json` 的 `contracts.tools`：39 个工具级 key → 官方内置 **14 个能力域级 key**（与 @openclaw/feishu@2026.10.3 完全一致）
- `package.json` 版本号：`2026.10.3` → `2026.10.4`
- README（中英双语）与 CHANGELOG 同步：版本历史、兼容表、安装命令更新为 2026.10.4

**影响说明（重要）：**

- 这是**纯元数据规范化**：`contracts` 是静态能力所有权元数据，不参与插件运行时
- **插件运行时功能、39 个飞书工具、OpenClaw 8.1–10.3 兼容性（command-auth-compat 双路径）、footer/configSchema 41 字段、授权一致性 3840 组——全部不变**
- ClawHub 平台扫描预期 **warning 归零**（0 errors / 0 warnings）
- 三渠道同源重新发布：npm `@hotwvpyym/openclaw-lark@2026.10.4` / GitHub Release `v2026.10.4` / ClawHub `@hotwvpyym/openclaw-lark` 2026.10.4

**发布形态：**

- 权威 tgz：`hotwvpyym-openclaw-lark-2026.10.4.tgz`
- 兼容范围不变：OpenClaw `>=2026.8.1`（8.1 / 8.35 / 9.6 / 9.7 / 9.8 / 10.3 实证）

## 2026.10.3 — 2026-10-14（对齐 OpenClaw 2026.10.3 稳定版）

**OpenClaw 10.x 兼容适配（核心变更）：**

- 适配 **OpenClaw 2026.10.3 稳定版**（npm latest，2026-10-13 发布）；SDK 依赖升级 `2026.10.2 → 2026.10.3`
- **新增 `command-auth-compat` 双路径兼容层**：OpenClaw 10.x 官方移除了 `openclaw/plugin-sdk/command-auth` 子路径（官方 7.16 静态 import 会在插件注册前加载失败）——9.x 走官方 legacy `command-auth`、10.x 自动切换官方 `channel-ingress-runtime`，覆盖 `2026.8.1` 至 `2026.10.3` 全线
- **授权一致性回归（对标官方 PR #638 方法论）**：3840 组参数对比 legacy vs ingress —— 3560 组一致（92.7%）；280 组差异全部为官方 10.x 语义收紧（更严格，无反向风险）；**修复空 sender + 通配 allowlist 越权缺口**（新增空 sender 恒拒绝保护）
- `openclaw.plugin.json` 补充 `name: "OpenClaw Lark (Community Compat)"`，消除 `manifest-name-missing` 警告
- **修复 manifest configSchema 空声明缺陷**：插件完整配置体系（41 个字段：footer/dmPolicy/replyMode/heartbeat/dedup/accounts 等，源自源码 `FEISHU_CONFIG_JSON_SCHEMA`）此前未同步到 manifest，导致 openclaw config validate 拒绝 `channels.feishu.footer` 等合法配置（报 `must not have additional properties`）。现已将源码自动生成的 JSON Schema 写入 manifest configSchema，页脚六项开关等配置可正常通过校验并生效
- ClawHub validate `2026.10.3`：**0 Breakages / 0 Warnings / PASS**
- 门禁全绿：typecheck 0 错误 / lint 0 errors / **54 文件 445 测试全绿** / build 通过
- 兼容范围：OpenClaw `>=2026.8.1`（8.1 / 8.35 / 9.6 / 9.7 / 9.8 / 10.3 实证）

**发布形态：**

- 权威 tgz：`hotwvpyym-openclaw-lark-2026.10.3.tgz`（sha256 `a22b3cda78bff3cf33ea0eea24e3af3f664c3e369e9f25b248db576672cf14fc`，含中英文 README）
- 三渠道同源发布：npm `@hotwvpyym/openclaw-lark` / GitHub Release `v2026.10.3` / ClawHub `@hotwvpyym/openclaw-lark`

## 2026.9.7 — 2026-10-04（正式发布版）

**发布就绪变更：**

- 包名改为 `@hotwvpyym/openclaw-lark`（npm scope 匹配 ClawHub 发布者，符合 ClawHub 发布规则）
- `openclaw.plugin.json` 的 `install.npmSpec` 同步更新
- 补充 `license: "MIT"` 字段（与 LICENSE 文件一致）
- 补充 `openclaw.build.openclawVersion: "2026.9.7"`（ClawHub 发布前置字段）
- README 全面改写：非官方声明、问题说明、兼容矩阵、安装使用、风险免责、反馈通道

**功能内容与 2026.9.6.11 一致：**

- 修复：卡片页脚 `tokens/cache/context/model` 指标在 OpenClaw 2026.9.7+ 丢失（agent 归属解析兜底）
- 修复：日历等 13 个文件 20 处 `page_size` 上下限按飞书官方文档全量补齐，calendar 系列增加运行时钳制（双保险）
- 优化：会话快照探测削峰（720 → ≤60 次/轮）、高频日志降噪、AbortController 生命周期管理
- 兼容：OpenClaw 2026.8.1 及以上全线（8.1 / 8.35 / 9.6 / 9.7 / 9.8 实证）

---

## 2026.9.6.11

- 修复：日历等 13 文件 20 处 `page_size` 上下限全量补齐（按飞书开放平台文档：calendar.list `[50,1000]`、event.search `[1,100]`、event.attendee `[10,100]`、task-v2 全系 `[1,100]`、wiki `[1,50]` 等）
- 修复：calendar 系列 execute 增加运行时钳制（`Math.min(max, Math.max(min, ps))` 防御模型违规）
- 清理上一版本批量注入产生的语法问题

## 2026.9.6.10

- 新增：流式卡片请求 AbortController 生命周期管理（可中断、随网关关闭清理）
- 优化：`not available` 日志降级 debug

## 2026.9.6.9

- 优化：会话快照探测削峰（SDK 探测一次缓存，每轮主组合 720 次 → ≤60 次）
- 优化：4 处高频日志 info → debug

## 2026.9.6.8

- **核心修复**：卡片页脚 `tokens / cache / context / model` 指标恢复显示
  - 根因：OpenClaw 2026.9.7 起会话存储改为 per-agent SQLite，agent 归属解析抛出 `AgentSelectionRequiredError` 被外层 catch 吞掉
  - 修复：`streaming-card-controller.ts` 与 `tool-use-config.ts` 两处 try/catch 兜底回退

## 2026.9.6.x（前序适配）

- 插件加载 / 飞书频道启动 / 收发消息适配 OpenClaw 9.6/9.7（对齐官方 9.6 基线）
