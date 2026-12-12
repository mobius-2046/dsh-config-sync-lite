# Changelog

## 0.1.0

- 侧栏「配置同步」：状态徽标（本机/远端）、推送、拉取并应用、只铺到本机、备份恢复。
- 只同步 profile 的四个文件与全局 `AGENTS.md`；不碰 `node_modules`、凭据、会话与工作区。
- 拉取使用语义三方合并（bundle 并集、依赖版本冲突保留本机、patch 按 id 合并），冲突时不提交、不推送。
- 覆盖前自动备份到 `$DSH_HOME/backups/profile-<时间戳>/`，面板内可回滚。
