# OpenClaw Lark/Feishu Plugin — Community Compatibility Build（社区兼容版）

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D22-blue.svg)](https://nodejs.org/)
[![OpenClaw](https://img.shields.io/badge/OpenClaw-%3E%3D2026.8.1-blue.svg)](https://openclaw.ai)

> **⚠️ 非官方版本声明 / NOT the official release**
>
> 本仓库是**社区维护的兼容适配版（Community Compatibility Build）**，基于飞书官方 `openclaw-lark` 插件源码（MIT 许可）二次开发，**并非飞书（Lark/Feishu）官方出品，也不享受任何官方支持**。
>
> 官方插件已于 **2026.7.16** 停止更新，无法在 OpenClaw 2026.9.x 及以上版本正常工作。本版本解决该问题，供社区自用与分享。
>
> *English: This is a community-maintained fork of the official Lark/Feishu plugin for OpenClaw (MIT licensed). It is NOT an official release and receives NO official support. The official plugin stopped at 2026.7.16 and is incompatible with OpenClaw 2026.9.x+; this build restores full functionality.*

---

## 一、这个插件解决什么问题（What this build fixes）

### 背景

| 事实 | 说明 |
|---|---|
| 官方插件停更 | `larksuite/openclaw-lark` 最后一个官方版本为 **2026.7.16**，之后官方不再维护 |
| 与新版 OpenClaw 不兼容 | 官方 2026.7.16 版无法安装/正常运行在 OpenClaw **2026.9.x 及以上**（插件 SDK API 已变化）；**2026.10.x 起官方移除了 `openclaw/plugin-sdk/command-auth` 子路径**，官方 7.16 的静态 import 会在插件注册前加载失败 |
| 官方新线门槛更高 | 官方替代插件 `@openclaw/feishu` 要求 OpenClaw **≥2026.9.8**，无法用于 9.7 及以下版本，且该插件**不提供卡片用量页脚（footer metrics）** |

### 本版本修复的核心问题（OpenClaw 2026.12.1 生产实测验证）

本社区版持续修复官方版在 OpenClaw 新版上的兼容性问题，**完整功能、完整配置、完整页脚指标**：

- **OpenClaw 8.1–12.x 全线兼容**：官方移除的 `command-auth` 子路径由内置双路径兼容层接管（9.x 走 legacy、10.x 走 `channel-ingress-runtime`），命令授权行为与 OpenClaw 10.x 主机其他渠道一致；
- **卡片页脚六项完整可用**：`状态 / 耗时 / Token 使用量 / 缓存命中 / 上下文占用 / 模型` 全部可独立开关（官方版升级后仅剩状态与耗时）；
- **manifest 契约合规**：`contracts.tools` 完整声明 39 个 `feishu_*` 工具，与代码注册逐一对应，agent 工具注册不再被 10.x 主机拒绝；
- **命令授权透明**：已配对主人未显式配置 `allowFrom` 时，系统命令给出明确拒绝原因而非静默丢弃；`channelId` 与 `conversationId` 分离，命令归属不再混淆；
- **安全与维护**：随 ClawHub 安全审计持续修复（8 项文案 + 10.12 的 9 组真实问题：日历参会人权限默认收紧为 none、云文档评论身份声明如实化、VC 会议合成事件静默处理、MCP 工具包固定版本、批量删除/客户导入警告补全、授权文案弱化；10.13 远程媒体下载重定向 SSRF 收紧；10.14 SSRF 根治（CIDR 数值匹配 / A+AAAA 全校验 / IP pin 防 rebinding / 25MB 流式上限 / abort 仅发起者可取消）；10.15 UAT 安全策略根治（声明的 uat.enabled/allowedScopes/blockedScopes 在用户令牌工具调用、token 读取/刷新、全部授权流程集中强制执行，随 2026.10.16 发布）；10.16 feishu_drive 根治「建文件夹不带父目录 token 失败」（新增 create_folder 动作、copy 未传目录时兜底根目录）；10.17 流式卡片页脚模型名修复（限流回退生效期间显示实际生效模型，与核心 fallback 提示文案一致）；`reports/` 等内部材料不入发布包。

> 每个版本的详细变更（修复内容、根因、权威包 sha256）见 [GitHub Releases](https://github.com/hotwvpyym/openclaw-lark-compat/releases) 与仓库 [CHANGELOG](./CHANGELOG.md)。

### 保留的官方全部功能

本版本**完整保留官方插件全部功能**（40+ 飞书工具族），未删减任何能力：

| 类别 | 能力 |
|---|---|
| 💬 消息 | 读取消息（群聊/私聊历史、线程回复）、发送消息、回复消息、搜索消息、下载图片/文件 |
| 📄 文档 | 创建、更新、读取文档 |
| 📊 多维表格 Base | 管理 Base/数据表/字段/记录（增删改查、批量、高级筛选）、视图 |
| 📈 电子表格 | 创建、编辑、查看表格 |
| 📅 日历 | 管理日历与日程（增删改查、搜索）、参与人管理、忙闲查询 |
| ✅ 任务 | 任务（增删改查、完成）、任务清单、子任务、评论 |
| 📁 云盘/维基 | 云盘文件（上传/下载/复制、新建文件夹）、知识库空间与节点 |
| 🔍 搜索 | 文档/消息搜索 |
| 🎴 交互卡片 | 实时状态更新（思考/生成/完成）+ 敏感操作确认按钮 |
| 🌊 流式输出 | 卡片内实时流式文本（私聊为流式、群聊为静态，设计如此） |
| 📊 卡片页脚六项 | 状态、耗时、Token 使用量、缓存命中、上下文占用、模型（全部可独立开关） |
| 🔒 权限策略 | 私聊/群聊灵活访问控制 |
| ⚙️ 群组高级配置 | 白名单、Skill 绑定、自定义系统提示词 |

---

## 二、兼容版本（Compatibility）

兼容 OpenClaw **2026.8.1 及以上所有稳定版**（当前最新验证版本：**2026.12.1**，官方 stable 生产实测（真机验证通过，含 2026.10.17 页脚 fallback 模型名修复复验）；仅维护稳定版，beta 不在支持范围）。

已实测：`2026.8.1 / 2026.8.35 / 2026.9.6 / 2026.9.7（生产实测）/ 2026.9.8 / 2026.10.3 / 2026.10.5 / 2026.10.7（生产实测）/ 2026.10.10（官方 stable，生产实测）/ 2026.11.2（生产实测）/ 2026.11.4（官方 stable，生产实测）/ 2026.12.1（官方 stable，生产实测）`——typecheck 全 0 错误，生产服务器全功能实测通过（消息收发 / 插件加载 / 页脚六项 / 工具注册）。

架构说明：OpenClaw 8.x / 9.6 使用 `sessions.json` 会话存储，9.7+ 使用 per-agent SQLite；OpenClaw 10.4+ 将会话主表迁移为 `session_nodes`——插件对两种 schema 均兼容（直读 SQL 双路径探测表名，不可用时自动回退 SDK 读取）。

---

## 三、安装与使用（Installation & Usage）

### 前置要求

- **Node.js**：v22 或更高
- **OpenClaw**：2026.8.1 或更高（`openclaw -v` 查看）

### 安装方式

**方式 A：本地 tgz 安装（推荐，最可控）**

```bash
openclaw plugins install npm-pack:/path/to/hotwvpyym-openclaw-lark-2026.10.17.tgz --force --accept-capabilities
```

**方式 B：从 GitHub Release 下载**

在 [Releases](../../releases) 页面下载 `hotwvpyym-openclaw-lark-2026.10.17.tgz`，然后按方式 A 安装。

**方式 C：ClawHub / npm（发布后可用）**

```bash
openclaw plugins install @hotwvpyym/openclaw-lark      # ClawHub
openclaw plugins install npm:@hotwvpyym/openclaw-lark  # npm
```

安装完成后确认：

```bash
openclaw plugins list        # 应看到 openclaw-lark，版本 2026.10.17
openclaw gateway restart     # 若安装过程提示 drain 超时，用此命令兜底
```

### 启用与配置

```bash
# 启用飞书渠道（WebSocket 长连接 + 流式输出）
openclaw config set channels.feishu.enabled true
openclaw config set channels.feishu.websocket true
openclaw config set channels.feishu.streaming true

# 卡片页脚六项指标（默认即可全部打开）
openclaw config set channels.feishu.footer.status true    # 状态
openclaw config set channels.feishu.footer.elapsed true   # 耗时
openclaw config set channels.feishu.footer.tokens true    # Token 使用量
openclaw config set channels.feishu.footer.cache true     # 缓存命中
openclaw config set channels.feishu.footer.context true   # 上下文占用
openclaw config set channels.feishu.footer.model true     # 模型
```

### UAT（用户访问令牌）安全策略（2026.10.16 起强制生效）

`channels.feishu.uat`（channel 级）与 `channels.feishu.accounts.<账号ID>.uat`（account 级）声明的安全策略，自 2026.10.16 起在全部用户令牌执行路径集中强制（此前仅有声明未执行，系 ClawHub 审计 MCP05 finding，已根治）：

```bash
# channel 级策略
openclaw config set channels.feishu.uat.enabled false
openclaw config set channels.feishu.uat.blockedScopes '["im:message"]'
openclaw config set channels.feishu.uat.allowedScopes '["docs:document"]'

# account 级策略（字段逐字段覆盖 channel 级）
openclaw config set channels.feishu.accounts.mybot.uat.enabled false
```

实际执行语义（本地 20 项回归测试覆盖）：

- **`enabled: false`**：所有用户令牌操作拒绝执行（**包括已存储 token 的调用**，读取凭据前即拒绝）；不再发起新授权流，挂起中的授权完成后结果作废不落盘；`revoke` 撤销操作不受限，作为禁用期间的补救手段。策略每次调用从 live 配置重新解析，改配置热加载后立即生效。
- **`blockedScopes`**（精确匹配，优先级最高）：操作所需 scope 命中即拒绝；授权请求自动过滤，不再向飞书请求被禁 scope。
- **`allowedScopes`**（精确匹配）：声明后仅允许清单内 scope 的操作与授权；`offline_access` 为 token 刷新基础设施权限，豁免清单检查。
- 应用身份（tenant）调用不受 UAT 策略影响。

### 行为说明

- **私聊**：流式输出（文字在卡片内实时滚动）；
- **群聊**：静态卡片（设计如此，避免刷屏）；
- **页脚指标**：`tokens/cache/context/model` 在每次回复完成后随卡片展示；
- **敏感操作**（如删除、批量操作）：卡片弹出确认按钮，需人工确认后执行。

---

## 四、风险与免责声明（Risk & Disclaimer）

**请在使用前完整阅读本节。**

1. **非官方声明**：本插件是社区适配版，**与飞书（Lark/Feishu）官方无关**，官方不提供任何支持、不承担任何责任；请勿将本插件相关问题提交给官方渠道。
2. **按现状提供（AS-IS）**：本插件按「现状」提供，**不提供任何明示或默示担保**，包括但不限于适销性、特定用途适用性、不侵权的默示担保。使用产生的任何后果由使用者自行承担。
3. **AI 自动化固有风险**：插件对接 OpenClaw AI 自动化能力，存在模型幻觉、不可预测执行、提示词注入等固有风险。授权飞书权限后，OpenClaw 将在授权范围内以你的用户身份执行操作，可能造成敏感数据泄露或未授权操作等高风险后果。
4. **使用建议**：强烈建议仅将机器人作为**私聊助手**使用，不要加入公开群聊或允许陌生人交互，避免权限滥用与数据泄露；生产环境使用前请充分评估。
5. **第三方条款**：插件运行时调用飞书开放平台 API，使用即视为同意遵守：
   - [飞书隐私政策](https://www.feishu.cn/en/privacy)
   - [飞书用户服务协议](https://www.feishu.cn/en/terms)
   - [Lark Privacy Policy](https://www.larksuite.com/privacy-policy)
   - [Lark User Terms of Service](https://www.larksuite.com/user-terms-of-service)
6. **兼容性边界**：虽已对 2026.8.1+ 全线做兼容验证，但 OpenClaw 与飞书 API 持续演进，未来版本可能出现新的不兼容；升级 OpenClaw 前请先验证本插件。
7. **授权与许可**：本插件基于官方 MIT 源码改造，保留官方版权声明，MIT 许可允许修改与再分发（详见 [LICENSE](./LICENSE)）；请勿以本插件名义冒充官方版本。

---

## 五、反馈与更新（Feedback & Updates）

**欢迎任何问题反馈！**

- 🐛 **Bug 报告**：请提交 [Issue](../../issues)，附上：OpenClaw 版本（`openclaw -v`）、插件版本（`openclaw plugins list`）、复现步骤、相关日志。
- 💡 **功能建议**：同样通过 Issue 提出。
- 🔄 **持续更新**：本仓库将跟随 OpenClaw 版本演进持续维护。升级方式三选一：
  - **热更新（推荐，无需重启 Gateway）**：`openclaw plugins update <id>` 或安装新版后执行 `openclaw plugins reload <id>`——OpenClaw 10.x 原生支持插件级热重载（60 秒 drain 窗口，失败自动回滚保留旧版本继续服务）；本插件已通过资源生命周期审计，兼容 reload；
  - **本地 tgz**：`openclaw plugins install npm-pack:/path/to/<新版.tgz> --force --accept-capabilities`（同名升级直接覆盖）；
  - **兜底**：`openclaw gateway restart`。

---

## 六、版本历史（Changelog）

每个版本的详细更新说明（修复内容、发布原因、权威包 sha256）请查看 [GitHub Releases](https://github.com/hotwvpyym/openclaw-lark-compat/releases)。

当前版本：**2026.10.17**（兼容 OpenClaw 2026.8.1 – 2026.12.1 stable：2026.11.4 与 2026.12.1 生产实测（12.1 含 2026.10.17 页脚修复复验）；三渠道同源发布：npm / GitHub Release / ClawHub，包内容逐字节一致）。

> **2026.10.10 主要变更**：manifest 补齐 `contracts.tools` 声明（39 个 `feishu_*` 工具，与代码注册逐一对应，10.x 主机工具注册不再被拒）；修复 10.x 命令授权——已配对主人未显式配置 `allowFrom` 时，系统命令不再静默失败（`delivered=false`）。完整变更见 Releases。

> **2026.10.11 主要变更**：README 双语章节精简同步（第一章并入 10.10 内容、兼容版本更新至官方 2026.10.10 stable）；修复 `feishu-bitable` 记录值文档附件段隐私警告缺失（ClawHub Finding 4/5）；`reports/hot-reload` 内部材料出库不再入远端仓库；getSessionEntry 同步 API 退役决策记录（兼容 8.1–10.3 需保留同步回退，官方 2026-12-31 退役前无影响）。完整变更见 Releases。

> **2026.10.12 主要变更**：ClawHub 安全审计 9 组真实问题修复——日历参会人权限默认收紧为 none、云文档评论身份如实声明为应用身份、VC 会议合成事件静默处理、MCP 工具包固定版本、批量删除/客户导入警告补全、授权文案弱化。完整变更见 Releases。

> **2026.10.13 主要变更**：ClawHub 安全审计（2026.10.12 重扫唯一 Warning）修复——远程媒体下载改为手动处理重定向、每个跳转目标在连接前重新做 SSRF 校验（最多 5 跳），不再盲跟随到内网地址；私有地址黑名单补全 IPv4-mapped IPv6 与 CGNAT 段；DNS 解析失败改为直接拒绝。同时清理依赖卫生：纯类型包 undici-types 移出 runtime dependencies。完整变更见 Releases。

> **2026.10.14 主要变更**：ClawHub 10.13 重扫 3 findings 根治——SSRF 改正经 CIDR 数值匹配、A/AAAA 全地址校验、连接 pin 到已批准 IP（防 DNS rebinding），每跳重定向重校（≤5 跳）；远程媒体 25MB 流式上限 + 并发下载上限 4；群聊 abort fast-path 仅发起者可取消。真机验证 OpenClaw 2026.11.2 与 2026.11.4 双环境通过。完整变更见 Releases。

> **2026.10.16 主要变更**：① UAT 安全策略根治（ClawHub 10.14 重扫唯一 finding，MCP05 Warning「声明的 UAT 安全限制未在用户令牌执行路径强制生效」；原 2026.10.15 内容，因源码工作区丢失随本版合并发布）——新增集中策略模块 `src/core/uat-policy.ts`，在工具调用用户路径、token 读取/刷新、授权流总入口（auto-auth/batch/onboarding/feishu_auth 全漏斗）强制执行 `uat.enabled/allowedScopes/blockedScopes`；禁用时已存 token 不绕过、挂起授权流作废、revoke 保持可用；② feishu_drive 修复「建文件夹不带父目录 token 失败」——新增 `create_folder` 动作（`folder_token` 不传=根目录，飞书 API 空串语义），`copy` 未传 `folder_token` 时自动取根目录 token 兜底；补 24 项回归测试（UAT 20 + drive 4）；③ SkillSpector 审计文档层修复——附件上传全部指令站点补「文件内容将传输至飞书」隐私警告（bitable SKILL/record-values/examples/field-properties + task），`batch_delete` 空行清理去除强制措辞并要求「先向用户展示待删清单、确认后执行」（此前 ClawScan 判 suspicious 的 UAT 未强制执行问题亦由 ① 根治）；④ OpenClaw 2026.12.1 clawhub validate 全绿（0 breakage / 0 warning / 0 deprecation）。完整变更见 Releases。
> **2026.10.17 主要变更**：流式卡片页脚模型名修复（真机验证缺陷报告 2026-12-03）——限流回退（fallback）生效期间，页脚此前的取数只读 `entry.model`（会话选定模型），未读核心写入同条 entry 的 `fallbackNotice.activeModel`（实际生效模型），导致页脚显示 `kimi-for-coding` 而实际由 `deepseek/deepseek-flash` 应答，与「Model switched …」提示自相矛盾且误导成本归因；现于 `extractFooterSessionMetrics` 中在 `kind === "active"` 时优先取 `activeModel`，回退结束后自动回到选定模型，旧核心（无该字段）行为不变，补 9 项回归测试；真机复验通过（OpenClaw 2026.12.1 生产环境，2026-12-03）。完整变更见 Releases。



---

## 七、许可证（License）

本项目基于 **MIT License** 分发，保留官方版权声明：

- Copyright (c) 2026 Lark Technologies Pte. Ltd.（官方原始版权）
- 本适配版在原作基础上修改，见 [LICENSE](./LICENSE) 全文。

---

## 致谢（Acknowledgements）

- [飞书官方 openclaw-lark 插件](https://github.com/larksuite/openclaw-lark)（MIT）—— 本仓库的源码基底
- OpenClaw 社区 —— 测试与反馈
