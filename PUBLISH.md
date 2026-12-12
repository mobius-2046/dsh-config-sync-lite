# 发布清单（dsh-config-sync-lite）

当前状态：包已就绪，`npm pack` / `npm publish --dry-run` 通过（12 个文件，~14 kB）。
**卡在两件需要你账号的事**：npm 登录、GitHub 仓库（市场投稿只收 github.com 链接）。

## 1. npm（必须用官方源）

本机默认 registry 是 `registry.npmmirror.com`（不能发布），包内已设
`publishConfig.registry = https://registry.npmjs.org/`，所以发布时会自动走官方源。

```sh
npm login --registry=https://registry.npmjs.org/     # 浏览器/一次性密码登录
npm whoami                                            # 应输出你的 npm 用户名
```

发布（我来跑，或你自己跑）：

```sh
cd dsh-config-sync-lite
npm publish                       # 公开、latest
# 如果需要 scope：先把 package.json 的 name 改成 @你/dsh-config-sync-lite 再发布
```

发布后自检：把本地 link 版换成 npm 版，确认行仍然 active。

```sh
# 用插件管理器或：
dsh plugin --profile desktop add dsh-config-sync-lite@0.1.0
```

## 2. GitHub 仓库（市场投稿硬性要求）

`awesome-dsh-plugin` 的 CI 只接受 `https://github.com/owner/repo` 形状的 `url`，
Gitee 地址会被直接拒。所以需要一个 **GitHub 公开仓库**（可以和 Gitee 那份镜像）。

1. 在 GitHub 建空仓库 `dsh-config-sync-lite`（不要勾 README）。
2. 本目录已经是 git 仓库，加远端后推：

```sh
git remote add origin git@github.com:<你的账号>/dsh-config-sync-lite.git
git push -u origin main
```

3. 告诉我仓库 URL，我补 `repository` / `homepage` / `bugs` 三个字段（npm 元数据 + 市场详情页会用到）。

## 3. 投稿到 awesome-dsh-plugin（一个文件 = 全部投稿）

PR 到 https://github.com/awesome-dsh-plugin/awesome-dsh-plugin ，
新增 `data/plugins/<owner>__<repo>.yml`。假定 GitHub 账号是 `owner`：

```yaml
url: https://github.com/owner/dsh-config-sync-lite
name: owner/dsh-config-sync-lite
category: dev
description:
  en: Sync a DSH profile across machines from the sidebar: capture and push, semantic pull, apply, and restore backups.
  zh: 在侧栏里同步 DSH 配置：抓取推送、语义合并拉取、铺回本机、备份恢复。
```

要点（来自其 contributing.md）：

- 文件名必须与 `url` 推出的 slug 一致：`owner__repo.yml`
- `description.en` 必填、单行、**以句号结尾**；含 `: ` 时必须加引号
- 不要在 YAML 里留注释（会被当成数据）
- 每个 PR 只投一个插件
- 可选 `icon`：必须是 **GitHub 图床上的位图**（png/jpg/webp），不收 SVG —— 我们只有 `icon.svg`，想上图标得转 PNG 并存到 GitHub
- 合并后 `main` 会自动重新生成 README，再由它生成市场索引 `dsh-plugin-catalog`

## 4. 合并进市场之后再做的

- 在 DSH 的「发现」里能搜到之后，把本机 profile 里 link 安装的这份换成 npm 版
- `version` 升到 0.1.1 时保持 `engines.dsh` 与目标 DSH 版本一致
