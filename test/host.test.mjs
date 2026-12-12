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

test('六个路由全部注册到 connection.fetch', () => {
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
    '/api/config-sync-lite/pull',
    '/api/config-sync-lite/push',
    '/api/config-sync-lite/restore',
    '/api/config-sync-lite/status',
  ])
  assert.equal(routes.length, 6)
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
