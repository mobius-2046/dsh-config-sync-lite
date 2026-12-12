# 发布清单（dsh-config-sync-lite）

当前状态：

- ✅ **源码已推上 GitHub**（`mobius-2046/dsh-config-sync-lite`，main），`assets/icon-180.png` 的 raw 链接已可用（200 / 180×180 PNG）
- ✅ 包已就绪：`npm pack` / `npm publish --dry-run` 通过
- ✅ **已发布到 npm**：`dsh-config-sync-lite@0.1.0`（走 GitHub Actions + `secrets.NPM_TOKEN`，workflow 运行成功）
- ⬜ **只剩** awesome-dsh-plugin 的 PR（在作者账号下 fork 提交）

## 1. npm：走 GitHub Actions（推荐，不受本机 2FA 限制）

仓库已带 `.github/workflows/publish.yml`：打 tag `v*` 或手动 Run workflow 时，在 Actions 里跑测试后
用 `secrets.NPM_TOKEN` 发布。

一次性设置：

1. npmjs.com → Access Tokens → Generate New Token → **Granular Access Token**
   - Permissions：`Read and write`
   - Packages：选 `dsh-config-sync-lite`（或 All packages）
   - **勾上 Bypass 2FA**（关键，否则 CI 里也会 403）
   - 记下令牌（只显示一次；granular token 有有效期，最长 90 天）
2. GitHub 仓库 → Settings → Secrets and variables → Actions → New repository secret
   - Name：`NPM_TOKEN`
   - Secret：刚才的令牌
3. 发布：Actions → **publish** → Run workflow（或推送 tag，见下）

带 tag 发布（版本号必须与 `package.json` 一致）：

```sh
git tag v0.1.0 && git push origin v0.1.0
```

### 另一条路：本机发布（需要动态码或本地 token）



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
   仓库里已备好 `assets/icon-180.png`（180×180 位图，市场卡片用；SVG 不收，所以单独生成了 PNG）。
2. 本目录已经是 git 仓库，加远端后推：

```sh
git remote add origin git@github.com:<你的账号>/dsh-config-sync-lite.git
git push -u origin main
```

3. 告诉我仓库 URL，我补 `repository` / `homepage` / `bugs` 三个字段（npm 元数据 + 市场详情页会用到）。

## 3. 投稿到 awesome-dsh-plugin（一个文件 = 全部投稿）

PR 到 https://github.com/awesome-dsh-plugin/awesome-dsh-plugin ，
新增 `data/plugins/<owner>__<repo>.yml`。内容已备好：投稿文件已按真实账号生成：[contrib/mobius-2046__dsh-config-sync-lite.yml](contrib/mobius-2046__dsh-config-sync-lite.yml)。PR 里把它放到 `data/plugins/` 下即可（文件名与 url 推出的 slug 一致，不要留注释）：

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
