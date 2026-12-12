// Host 半边：确认 6 个路由都注册，并且 status 处理器返回可解析的 JSON。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = mkdtempSync(join(tmpdir(), 'csl-host-'))
process.env.DSH_HOME = join(root, 'home')
const { apply, routes } = await import('../index.js')

test('八个路由全部注册到 connection.fetch', () => {
  const registered = []
  const ctx = {
    inject: (deps, fn) => fn({
      get: (name) => (name === 'connection' ? { fetch: { register: (route) => { registered.push(route); return () => {} } } } : undefined),
      effect: (fn) => fn(),
      logger: { warn: () => {} },
    }),
  }
  apply(ctx)
  const paths = registered.map((r) => r.path).sort()
  assert.deepEqual(paths, [
    '/api/config-sync-lite/apply',
    '/api/config-sync-lite/backups',
    '/api/config-sync-lite/init',
    '/api/config-sync-lite/pull',
    '/api/config-sync-lite/push',
    '/api/config-sync-lite/restore',
    '/api/config-sync-lite/settings',
    '/api/config-sync-lite/status',
  ])
  assert.equal(routes.length, 8)
})

test('status 路由对真实仓库返回 JSON', async () => {
  const repo = join(root, 'repo')
  mkdirSync(repo, { recursive: true })
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: repo })
  const route = routes.find((r) => r.path.endsWith('/status'))
  const res = await route.fetch(new Request(`http://x/api/config-sync-lite/status?repo=${encodeURIComponent(repo)}`))
  assert.equal(res.status, 200)
  const data = await res.json()
  assert.equal(data.ok, true)
  assert.equal(data.state, 'ok')
  assert.equal(data.branch, 'main')
})

test('repo 不存在时 status 仍返回 200 + state=missing（面板据此显示提示）', async () => {
  const route = routes.find((r) => r.path.endsWith('/status'))
  const res = await route.fetch(new Request(`http://x/api/config-sync-lite/status?repo=${encodeURIComponent(join(root, 'nope'))}`))
  const data = await res.json()
  assert.equal(data.state, 'missing')
})

test('restore 缺少 backup 参数时返回 400', async () => {
  const route = routes.find((r) => r.path.endsWith('/restore'))
  const res = await route.fetch(new Request('http://x/api/config-sync-lite/restore', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  }))
  assert.equal(res.status, 400)
})

test('settings：保存后 resolve 生效，非法远端被拒', async () => {
  const core = await import('../lib/core.js')
  const route = routes.find((r) => r.path.endsWith('/settings'))
  const save = await route.fetch(new Request('http://x/api/config-sync-lite/settings', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ remoteUrl: 'git@gitee.com:someone/sync.git', branch: 'trunk' }),
  }))
  const saved = await save.json()
  assert.equal(saved.ok, true)
  const eff = core.resolveConfig()
  assert.equal(eff.remoteUrl, 'git@gitee.com:someone/sync.git')
  assert.equal(eff.branch, 'trunk')

  const bad = await route.fetch(new Request('http://x/api/config-sync-lite/settings', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ remoteUrl: 'not-a-url' }),
  }))
  assert.equal(bad.status, 500)
  const err = await bad.json()
  assert.match(err.error, /远端地址/)
})

test('init：从空目录建仓库、推到一个本地 bare 远端', async () => {
  const core = await import('../lib/core.js')
  const { execFileSync } = await import('node:child_process')
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'csl-init-'))
  const bare = join(dir, 'remote.git')
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bare])
  const repo = join(dir, 'local')

  // 本机 profile 先就位，capture 才有东西可抓
  const { mkdirSync, writeFileSync } = await import('node:fs')
  mkdirSync(join(process.env.DSH_HOME, 'profiles', 'desktop'), { recursive: true })
  writeFileSync(join(process.env.DSH_HOME, 'profiles/desktop/package.json'), '{"name":"p"}\n')

  const route = routes.find((r) => r.path.endsWith('/init'))
  const res = await route.fetch(new Request('http://x/api/config-sync-lite/init', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ repo, remoteUrl: bare, branch: 'main' }),
  }))
  const out = await res.json()
  assert.equal(out.ok, true, out.error)
  assert.equal(core.repoState(repo), 'ok')
  const refs = execFileSync('git', ['--git-dir', bare, 'for-each-ref', '--format=%(refname)'], { encoding: 'utf8' })
  assert.match(refs, /refs\/heads\/main/)
})

test('settings：未配置远端时回落到仓库 origin', async () => {
  const { execFileSync } = await import('node:child_process')
  const { mkdirSync } = await import('node:fs')
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'csl-eff-'))
  const repo = join(dir, 'repo')
  mkdirSync(repo, { recursive: true })
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: repo })
  execFileSync('git', ['remote', 'add', 'origin', 'git@example.com:me/sync.git'], { cwd: repo })
  // 清空设置里的远端，确保走回落
  const { writeSettings, effectiveConfig, readSettings } = await import('../lib/core.js')
  writeSettings({ repoPath: repo, remoteUrl: '' })
  assert.equal(readSettings().remoteUrl, '')
  const eff = effectiveConfig()
  assert.equal(eff.repo, repo)
  assert.equal(eff.remoteUrl, 'git@example.com:me/sync.git')
})
