# dsh-config-sync-lite

在 DSH 侧栏里同步配置：**推送 / 拉取并应用 / 只铺到本机 / 从备份恢复**。

它只同步**配置**，别的一律不碰：

- `profiles/<name>/package.json`、`cordis.patch.yml`、`pnpm-workspace.yaml`、`pnpm-lock.yaml`
- `$DSH_HOME/AGENTS.md`（全局约束）

**不同步**：`node_modules/`、`.credentials.yaml`、`sessions/`、`storages/`、工作区记录、`AGENTS.local.md`。

## 安装

- 市场：「发现」里搜 `dsh-config-sync-lite`
- 或命令行：`dsh plugin --profile <profile> add dsh-config-sync-lite`
- 或插件页「添加插件」填包名

装好后侧栏出现「配置同步」。

## 配置

设置项在 **设置 → 配置同步** 里改（侧栏面板只显示摘要和入口），保存在 `$DSH_HOME/dsh-config-sync-lite.json`：

| 设置项 | 环境变量兜底 | 默认值 | 说明 |
|---|---|---|---|
| 本机仓库目录 | `DSH_CONFIG_REPO` | `~/dsh-config` | 同步仓库放在哪；支持 `~/…` 与绝对路径 |
| 远端地址 | `DSH_CONFIG_REMOTE` | 空 | `https://`、`ssh://`、`git@host:path`、`file://` 或绝对路径（本机/网络盘目录也行） |
| 分支 | — | `main` | 推拉用的分支 |
| profile | `DSH_PROFILE` | `desktop` | 读写 `profiles/<name>/` |
| 同步的文件 | — | `package.json`、`cordis.patch.yml`、`pnpm-workspace.yaml`、`pnpm-lock.yaml` | 逗号分隔，只能是 profile 目录下的普通文件名 |
| 同步全局 AGENTS.md | — | 开 | 关掉就完全不动 `$DSH_HOME/AGENTS.md` |
| 备份保留数量 | — | `10` | 1–200，超出自动清理最旧的 |

生效顺序：设置文件 → 环境变量 → 内置默认。设置不进仓库（跟本机走）。

## 首次使用：初始化仓库

没有仓库时面板会显示「还没有同步仓库」，填远端地址点**初始化仓库**，插件会：

1. `git init`（指定分支）
2. `git remote add origin <你的地址>`
3. 抓本机 profile 的四个文件 + 全局 `AGENTS.md`
4. 提交并 `git push -u origin <分支>`

远端可以是空仓库；如果远端已有别人的内容，就别初始化——用**拉取并应用**。

仓库布局：

```
<repo>/
  profile/{package.json,cordis.patch.yml,pnpm-workspace.yaml,pnpm-lock.yaml}
  global/AGENTS.md
```

## 使用

面板顶部是状态：仓库、远端、分支、`一致 / 待推送 N / 待拉取 / 两边都有改动`、profile 文件数、全局 `AGENTS.md` 是否存在、最后一次提交。

- **推送**：抓本机 profile + 全局 `AGENTS.md` → 提交 → 对齐历史 → 推送
- **拉取并应用**：fetch → 语义三方合并 → 提交 → 铺回本机（覆盖前自动备份）
- **只铺到本机**：不拉不推，把仓库现有内容铺下来
- **备份**：最近几次 `profile-<时间戳>`，一键恢复

面板打开不联网；点「刷新」才会 `git fetch`。

## 合并规则（拉取时）

以 `git merge-base` 为基点做三方合并，**不是文本合并**：

| 对象 | 规则 |
|---|---|
| `dsh.profile.bundles` | 并集；本机顺序保留，远端新增追加到末尾 |
| `dependencies` | 谁改过用谁的；两边都改成不同版本 → 冲突，保留本机 |
| `cordis.patch.yml` | 按 `id` 合并；两边都改且不同 → 冲突，保留本机 |

有冲突时**不提交、不推送、不铺开**，面板列出每条「本机 vs 远端」。

## 边界

- 需要 Host 有 `git`；没有时面板会显式警告，而不是显示假的 ahead/behind
- 不管 Git 认证：推送失败会把 git 原始错误显示出来，凭据交给系统 Git
- 只在有浏览器连接面的组合（web / desktop）里注册面板；CLI/TUI 下静默
- 合并只对齐「声明」，铺下来后要重启 DSH 才会重装依赖、重载插件

## 开发

```sh
npm test        # node:test，真 git 仓库 + 临时 DSH_HOME，不碰你的真实配置
```
