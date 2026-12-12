# dsh-config-sync-lite

在侧栏里同步 DSH 配置：**推送 / 拉取并应用 / 只铺到本机 / 从备份恢复**。

只同步这些，别的一律不碰：

- `profiles/<name>/package.json`、`cordis.patch.yml`、`pnpm-workspace.yaml`、`pnpm-lock.yaml`
- `$DSH_HOME/AGENTS.md`（全局约束）

**不同步**：`node_modules/`、`.credentials.yaml`、`sessions/`、`storages/`、工作区记录。

## 仓库布局

```
<repo>/
  profile/{package.json,cordis.patch.yml,pnpm-workspace.yaml,pnpm-lock.yaml}
  global/AGENTS.md
```

默认仓库路径 `~/dsh-config`，可用环境变量 `DSH_CONFIG_REPO` 覆盖。

## 合并规则

拉取时以 `git merge-base` 为基点做三方合并（不是文本合并）：

| 对象 | 规则 |
|---|---|
| `dsh.profile.bundles` | 并集，本机顺序保留，远端新增追加 |
| `dependencies` | 谁改过用谁的；两边都改成不同版本 → 冲突，保留本机 |
| `cordis.patch.yml` | 按 `id` 合并；两边都改且不同 → 冲突，保留本机 |

有冲突时**不提交、不推送**，面板列出每条「本机 vs 远端」。
