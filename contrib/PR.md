# 提交到 awesome-dsh-plugin：PR 内容

## 文件

把 [mobius-2046__dsh-config-sync-lite.yml](mobius-2046__dsh-config-sync-lite.yml) 放到目标仓库的
`data/plugins/mobius-2046__dsh-config-sync-lite.yml`（一个 PR 只加这一个文件，不要改 README）。

## 标题

```
Add dsh-config-sync-lite (config sync across machines)
```

## 正文

```markdown
Adds `dsh-config-sync-lite`: a sidebar panel that syncs a DSH profile across machines
through your own git remote.

- **What syncs**: `profiles/<name>/{package.json,cordis.patch.yml,pnpm-workspace.yaml,pnpm-lock.yaml}`
  and `$DSH_HOME/AGENTS.md`. Nothing else — no `node_modules`, no credentials, no sessions or workspaces.
- **Merge, not overwrite**: on pull it does a semantic three-way merge against `git merge-base`
  (bundle lists are unioned, dependency versions follow whichever side changed them, plugin patch
  entries are merged by `id`). Conflicts are reported and the pull stops without committing or applying.
- **Reversible**: every apply backs the profile up to `$DSH_HOME/backups/profile-<timestamp>/`,
  and the panel can restore any of them.
- **No extra surface**: data goes through the authenticated `/api` channel; the plugin registers no
  tools and opens no ports.

Repo: https://github.com/mobius-2046/dsh-config-sync-lite
`engines.dsh`: `>=0.2.1-rc.5 <0.3.0-0`; installed and exercised on 0.2.2-rc.5 (macOS).
Tests: `npm test` (5 cases, real git fixtures, no network).
```

## 提交前自查（来自 contributing.md）

- [ ] 文件名 = `mobius-2046__dsh-config-sync-lite.yml`（与 url 推出的 slug 一致）
- [ ] `url` 是 `https://github.com/mobius-2046/dsh-config-sync-lite`
- [ ] `description.en` 单行、以句号结尾
- [ ] YAML 里没有注释
- [ ] `icon` 指向的 raw 链接可访问（`assets/icon-180.png` 已推上 main 后才有）
