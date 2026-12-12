// Host 半边：为侧栏面板提供 /api/config-sync-lite/* 的四个动作。
//
// 全部逻辑在 lib/core.js；这里只做路由、参数校验和错误转 JSON。
// 不注册任何工具、不占用 session 状态，面板关掉也不影响 Host。

import {
  apply as applyRepo, defaultRepoPath, initRepo, listBackups, pruneBackups, pullFlow, pushFlow,
  effectiveConfig, readSettings, restore, status, writeSettings,
} from './lib/core.js'

const PREFIX = '/api/config-sync-lite'

const json = (data, code = 200) =>
  new Response(JSON.stringify(data), { status: code, headers: { 'content-type': 'application/json; charset=utf-8' } })

/** 把抛出的错误压成一条可读消息，避免把堆栈丢给浏览器。 */
const fail = (error) => json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500)

const repoOf = (request) => {
  try {
    const url = new URL(request.url)
    const fromQuery = url.searchParams.get('repo')
    return fromQuery && fromQuery.trim() ? fromQuery.trim() : defaultRepoPath()
  } catch {
    return defaultRepoPath()
  }
}

async function bodyOf(request) {
  if (typeof request.json !== 'function') return {}
  try { return (await request.json()) ?? {} } catch { return {} }
}

export const routes = [
  {
    path: `${PREFIX}/status`,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const wantsFetch = /[?&]fetch=1\b/.test(String(request.url))
        return json({ ok: true, ...status(repoOf(request), { fetch: wantsFetch }) })
      } catch (error) { return fail(error) }
    },
  },
  {
    path: `${PREFIX}/settings`,
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        if (request.method === 'GET') {
          return json({ ok: true, settings: readSettings(), effective: effectiveConfig() })
        }
        const body = await bodyOf(request)
        const saved = writeSettings({
          repoPath: body.repoPath, remoteUrl: body.remoteUrl, branch: body.branch, profile: body.profile,
          files: body.files, includeAgents: body.includeAgents, backupKeep: body.backupKeep,
        })
        return json({ ok: true, settings: saved, effective: effectiveConfig() })
      } catch (error) { return fail(error) }
    },
  },
  {
    path: `${PREFIX}/init`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const body = await bodyOf(request)
        const cfg = effectiveConfig()
        const result = initRepo({
          repo: body.repo || cfg.repo,
          remoteUrl: body.remoteUrl || cfg.remoteUrl,
          branch: body.branch || cfg.branch,
        })
        return json({ ok: true, ...result })
      } catch (error) { return fail(error) }
    },
  },
  {
    path: `${PREFIX}/backups`,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async () => {
      try { return json({ ok: true, backups: listBackups() }) } catch (error) { return fail(error) }
    },
  },
  {
    path: `${PREFIX}/push`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const repo = repoOf(request)
        const result = pushFlow(repo)
        pruneBackups()
        return json({ ok: true, ...result })
      } catch (error) { return fail(error) }
    },
  },
  {
    path: `${PREFIX}/pull`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const repo = repoOf(request)
        const result = pullFlow(repo)
        pruneBackups()
        return json({ ok: result.conflicts.length === 0, ...result })
      } catch (error) { return fail(error) }
    },
  },
  {
    path: `${PREFIX}/apply`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const repo = repoOf(request)
        return json({ ok: true, ...applyRepo(repo) })
      } catch (error) { return fail(error) }
    },
  },
  {
    path: `${PREFIX}/restore`,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const body = await bodyOf(request)
        if (!body.backup || typeof body.backup !== 'string') return json({ ok: false, error: '缺少 backup' }, 400)
        return json({ ok: true, ...restore(body.backup) })
      } catch (error) { return fail(error) }
    },
  },
]

export function apply(ctx) {
  // 只有带浏览器连接面的组合（web / desktop）才有面板；CLI/TUI 下静默跳过。
  ctx.inject(['connection'], (webCtx) => {
    const connection = webCtx.get('connection')
    const register = typeof connection?.fetch?.register === 'function'
      ? connection.fetch.register.bind(connection.fetch)
      : undefined
    if (!register) {
      webCtx.logger?.warn?.('config-sync-lite: connection.fetch.register 不可用，面板数据接口未注册')
      return
    }
    for (const route of routes) {
      try {
        webCtx.effect(() => register(route), `config-sync-lite: ${route.methods.join(',')} ${route.path}`)
      } catch (error) {
        webCtx.logger?.warn?.(`config-sync-lite: 注册 ${route.path} 失败：${error instanceof Error ? error.message : String(error)}`)
      }
    }
  })
}
