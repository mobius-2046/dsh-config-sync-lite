// 核心逻辑测试：真 git 仓库 + 临时 DSH_HOME，不碰用户真实配置。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = mkdtempSync(join(tmpdir(), 'csl-test-'))
process.env.DSH_HOME = join(root, 'home')
const core = await import('../lib/core.js')

const sh = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' })
const HOME = process.env.DSH_HOME
const repo = join(root, 'repo')
const bare = join(root, 'origin.git')
const other = join(root, 'other')

function seedProfile() {
  mkdirSync(join(HOME, 'profiles', 'desktop'), { recursive: true })
  writeFileSync(join(HOME, 'profiles/desktop/package.json'), JSON.stringify({
    name: 'p', dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', 'dsh-lsp-actions'] } },
    dependencies: { 'dsh-lsp-actions': '0.5.24' },
  }, null, 2) + '\n')
  writeFileSync(join(HOME, 'profiles/desktop/cordis.patch.yml'), '- id: agent-default-model\n  name: x\n  config:\n    model: deepseek-flash\n')
  writeFileSync(join(HOME, 'AGENTS.md'), '# 全局约束\n- 用中文\n')
}

test('仓库不存在 / 不是仓库时给出明确状态', () => {
  assert.equal(core.status(join(root, 'nope')).state, 'missing')
  mkdirSync(join(root, 'plain'), { recursive: true })
  assert.equal(core.status(join(root, 'plain')).state, 'norepo')
})

test('capture → push：把本机 profile 与全局约束送进仓库', () => {
  seedProfile()
  // 必须显式 -b main：CI 上的 git 没有 init.defaultBranch，裸库 HEAD 会指向 master，
  // 之后 clone 出来的工作区就是空的，测试会在无关的地方炸。
  sh(root, 'init', '--bare', '-b', 'main', bare)
  mkdirSync(repo, { recursive: true }); sh(repo, 'init', '-q', '-b', 'main')
  sh(repo, 'remote', 'add', 'origin', bare)
  const written = core.capture(repo)
  assert.deepEqual(written.sort(), ['global/AGENTS.md', 'profile/cordis.patch.yml', 'profile/package.json'].sort())
  const res = core.pushFlow(repo)
  assert.equal(res.committed, true)
  assert.match(sh(bare, 'log', '--oneline', '-1'), /config snapshot/)
  assert.equal(core.status(repo).globalAgents, true)
})

test('pull：语义合并远端新增，并铺回本机', () => {
  execFileSync('git', ['clone', '-q', bare, other])
  assert.ok(existsSync(join(other, 'profile/package.json')), 'clone 出来的工作区应有 profile/package.json')
  sh(other, 'config', 'user.name', 'b'); sh(other, 'config', 'user.email', 'b@x')
  const pkg = JSON.parse(readFileSync(join(other, 'profile/package.json'), 'utf8'))
  pkg.dsh.profile.bundles.push('dsh-code-index')
  pkg.dependencies['dsh-code-index'] = '0.14.2'
  writeFileSync(join(other, 'profile/package.json'), JSON.stringify(pkg, null, 2) + '\n')
  writeFileSync(join(other, 'profile/cordis.patch.yml'),
    readFileSync(join(other, 'profile/cordis.patch.yml'), 'utf8').replace('deepseek-flash', 'deepseek-reasoner'))
  sh(other, 'commit', '-qam', 'b: change'); sh(other, 'push', '-q')

  const res = core.pullFlow(repo)
  assert.deepEqual(res.conflicts, [])
  const local = JSON.parse(readFileSync(join(HOME, 'profiles/desktop/package.json'), 'utf8'))
  assert.ok(local.dsh.profile.bundles.includes('dsh-code-index'), 'bundle 应并集进来')
  assert.equal(local.dependencies['dsh-lsp-actions'], '0.5.24', '本机未改的版本保持不变')
  assert.match(readFileSync(join(HOME, 'profiles/desktop/cordis.patch.yml'), 'utf8'), /deepseek-reasoner/)
  assert.ok(core.listBackups().length >= 1, '铺开前应有备份')
})

test('同一个依赖两边改成不同版本 → 报冲突且不铺开', () => {
  writeFileSync(join(other, 'profile/package.json'), JSON.stringify((() => {
    const d = JSON.parse(readFileSync(join(other, 'profile/package.json'), 'utf8'))
    d.dependencies['dsh-lsp-actions'] = '0.5.30'
    return d
  })(), null, 2) + '\n')
  sh(other, 'commit', '-qam', 'b: bump'); sh(other, 'push', '-q')
  const repoPkg = JSON.parse(readFileSync(join(repo, 'profile/package.json'), 'utf8'))
  repoPkg.dependencies['dsh-lsp-actions'] = '0.5.29'
  writeFileSync(join(repo, 'profile/package.json'), JSON.stringify(repoPkg, null, 2) + '\n')

  const res = core.pullFlow(repo)
  assert.equal(res.conflicts.length, 1)
  assert.match(res.conflicts[0].message, /dsh-lsp-actions/)
  assert.equal(res.conflicts[0].kind, 'dependency')
  assert.equal(res.conflicts[0].local, '0.5.29')
  assert.equal(res.conflicts[0].remote, '0.5.30')
  assert.equal(res.applied, null, '有冲突时不能铺开')
})

test('restore：拒绝非法名，合法备份可回滚', () => {
  assert.throws(() => core.restore('../../etc'), /备份不存在/)
  const latest = core.listBackups()[0]
  assert.ok(latest, '至少有一个备份')
  const out = core.restore(latest.name)
  assert.equal(out.restored, latest.name)
  assert.ok(existsSync(out.previous), '回滚前应再留一份')
})

test('files / includeAgents / backupKeep 可配置', async () => {
  const { mkdirSync, readdirSync, writeFileSync } = await import('node:fs')
  // 只同步 package.json，且不碰 AGENTS.md
  core.writeSettings({ files: ['package.json'], includeAgents: false })
  assert.deepEqual(core.resolveConfig().files, ['package.json'])
  assert.equal(core.resolveConfig().includeAgents, false)

  const repo2 = join(root, 'repo2')
  mkdirSync(repo2, { recursive: true })
  sh(repo2, 'init', '-q', '-b', 'main')
  const written = core.capture(repo2)
  assert.deepEqual(written, ['profile/package.json'])

  // 备份保留数量：造 5 个备份，只留 2 个
  const backupsDir = join(HOME, 'backups')
  for (let i = 0; i < 5; i++) mkdirSync(join(backupsDir, `profile-test-${i}`), { recursive: true })
  const removed = core.pruneBackups(2)
  assert.ok(removed >= 4, `应清理掉多余备份，实际 ${removed}`)
  assert.ok(readdirSync(backupsDir).length <= 2 + 1, '最多留下 2 个（可能还有一次 apply 产生的）')

  // 恢复默认，避免影响其它测试
  core.writeSettings({ files: ['package.json', 'cordis.patch.yml', 'pnpm-workspace.yaml', 'pnpm-lock.yaml'], includeAgents: true, backupKeep: 10 })
})

test('非法文件清单被拒', () => {
  assert.throws(() => core.writeSettings({ files: ['../evil.json'] }), /文件名不合法/)
  assert.throws(() => core.writeSettings({ files: [] }), /至少保留一个/)
  assert.throws(() => core.writeSettings({ backupKeep: 0 }), /1–200/)
})
