// 配置同步核心：抓取（capture）、铺开（apply）、状态（status）、语义合并（merge）、备份。
//
// 设计约束（与仓库里 merge.mjs 保持一致）：
//   · 只同步 profile 的 4 个文件 + 全局 AGENTS.md；node_modules / 凭据 / 会话 / 工作区一律不碰。
//   · 合并按条目/键，不按行：bundles 并集、dependencies 谁改听谁、patch 按 id 三方合并。
//   · 覆盖前一律备份到 $DSH_HOME/backups/profile-<时间戳>/。

import { execFileSync } from 'node:child_process'
import {
  copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'

export const PROFILE_FILES = ['package.json', 'cordis.patch.yml', 'pnpm-workspace.yaml', 'pnpm-lock.yaml']
export const DEFAULT_BACKUP_KEEP = 10
export const PROFILE_NAME = 'desktop'

/** 当前 profile 名：优先 DSH_PROFILE（profile 启动的 shell 会带），否则 desktop。 */
export function profileName() {
  const fromSettings = readSettings().profile
  if (typeof fromSettings === 'string' && fromSettings.trim()) return fromSettings.trim()
  const fromEnv = process.env.DSH_PROFILE
  return fromEnv && fromEnv.trim() ? fromEnv.trim() : PROFILE_NAME
}

/** `git` 是否可用：没有 git 时状态里的 ahead/behind 全是假的，必须显式告诉面板。 */
export function gitAvailable() {
  try {
    execFileSync('git', ['--version'], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] })
    return true
  } catch {
    return false
  }
}

export function dshHome() {
  return process.env.DSH_HOME ?? join(homedir(), '.dsh')
}

export function settingsPath() {
  return join(dshHome(), 'dsh-config-sync-lite.json')
}

/** 插件自己的设置（跟本机走，不进仓库）：{ repoPath, remoteUrl, branch, profile }。 */
export function readSettings() {
  try { return JSON.parse(readFileSync(settingsPath(), 'utf8')) ?? {} } catch { return {} }
}

// 远端地址：网络 URL、scp 形式，以及本机/网络盘上的绝对路径（用 git 直接同步到目录也合理）。
const REMOTE_OK = /^(https?:\/\/[^\s]+|ssh:\/\/[^\s]+|file:\/\/[^\s]+|git@[^\s:]+:[^\s]+|git:\/\/[^\s]+|\/[^\s]+|~\/[^\s]+|[A-Za-z]:[\\/][^\s]*)$/

/** 规范化并校验设置；返回 { value, errors }。 */
export function normalizeSettings(input = {}) {
  const errors = []
  const out = {}
  if (input.repoPath !== undefined) {
    const v = String(input.repoPath).trim()
    out.repoPath = v
    if (v && !v.startsWith('/') && !/^[A-Za-z]:[\\/]/.test(v) && !v.startsWith('~')) {
      errors.push('仓库路径需要是绝对路径（/… 或 ~/… 或 C:\\…）')
    }
  }
  if (input.remoteUrl !== undefined) {
    const v = String(input.remoteUrl).trim()
    out.remoteUrl = v
    if (v && !REMOTE_OK.test(v)) errors.push('远端地址要写成 https://…、ssh://…、git@host:path、file://… 或一个绝对路径')
  }
  if (input.branch !== undefined) {
    const v = String(input.branch).trim()
    out.branch = v
    if (v && !/^[A-Za-z0-9._\/-]+$/.test(v)) errors.push('分支名只能包含字母、数字、. _ - /')
  }
  if (input.profile !== undefined) {
    const v = String(input.profile).trim()
    out.profile = v
    if (v && !/^[A-Za-z0-9._-]+$/.test(v)) errors.push('profile 名只能包含字母、数字、. _ -')
  }
  if (input.files !== undefined) {
    const list = Array.isArray(input.files) ? input.files : String(input.files).split(',')
    const files = list.map((f) => String(f).trim()).filter(Boolean)
    out.files = files
    for (const f of files) {
      if (!/^[A-Za-z0-9._-]+$/.test(f)) { errors.push(`文件名不合法：${f}（只能是 profile 目录下的普通文件名）`); break }
    }
    if (files.length === 0) errors.push('至少保留一个要同步的文件')
  }
  if (input.includeAgents !== undefined) {
    out.includeAgents = input.includeAgents === true || input.includeAgents === 'true'
  }
  if (input.backupKeep !== undefined) {
    const n = Number(input.backupKeep)
    if (!Number.isInteger(n) || n < 1 || n > 200) errors.push('备份保留数量要是 1–200 的整数')
    else out.backupKeep = n
  }
  return { value: out, errors }
}

export function writeSettings(patch) {
  const { value, errors } = normalizeSettings(patch)
  if (errors.length) throw new Error(errors.join('；'))
  const next = { ...readSettings(), ...value }
  mkdirSync(dirname(settingsPath()), { recursive: true })
  writeFileSync(settingsPath(), JSON.stringify(next, null, 2) + '\n')
  return next
}
export function profileDir(name = profileName()) {
  return join(dshHome(), 'profiles', name)
}

/** 生效配置：插件设置 → 环境变量 → 内置默认。 */
export function resolveConfig() {
  const s = readSettings()
  const expand = (p) => (p.startsWith('~/') ? join(homedir(), p.slice(2)) : p)
  return {
    repo: s.repoPath ? expand(s.repoPath) : (process.env.DSH_CONFIG_REPO ?? join(homedir(), 'dsh-config')),
    branch: s.branch || 'main',
    profile: s.profile || process.env.DSH_PROFILE || PROFILE_NAME,
    remoteUrl: s.remoteUrl || process.env.DSH_CONFIG_REMOTE || '',
    files: Array.isArray(s.files) && s.files.length ? s.files : PROFILE_FILES,
    includeAgents: s.includeAgents !== false,
    backupKeep: Number.isInteger(s.backupKeep) ? s.backupKeep : DEFAULT_BACKUP_KEEP,
  }
}

export function defaultRepoPath() {
  return resolveConfig().repo
}

/**
 * 面板显示的「生效配置」：设置没填远端时，回落到仓库自己的 origin，
 * 免得仓库已经在用、面板却显示成未配置。
 */
export function effectiveConfig() {
  const cfg = resolveConfig()
  if (!cfg.remoteUrl && repoState(cfg.repo) === 'ok') {
    const r = git(cfg.repo, ['remote', 'get-url', 'origin'])
    if (r.ok && r.out) cfg.remoteUrl = r.out
  }
  return cfg
}

/** 统一的 git 调用；失败不抛，返回 { ok, out, err }。 */
export function git(repo, args, { timeout = 30000 } = {}) {
  try {
    const out = execFileSync('git', args, {
      cwd: repo, encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    })
    return { ok: true, out: String(out).trim(), err: '' }
  } catch (error) {
    return { ok: false, out: String(error.stdout ?? '').trim(), err: String(error.stderr ?? error.message ?? '').trim() }
  }
}

export function repoState(repo) {
  if (!existsSync(repo)) return 'missing'
  if (!existsSync(join(repo, '.git'))) return 'norepo'
  return 'ok'
}

/** 本机 / 远端的相对位置与待办数量。 */
export function status(repo = defaultRepoPath(), { fetch: doFetch = false } = {}) {
  const state = repoState(repo)
  const cfg = resolveConfig()
  const base = {
    repo, state, profile: cfg.profile, branch: cfg.branch, configuredRemote: cfg.remoteUrl || null,
    git: gitAvailable(),
    remote: null, branch: null, dirty: false, ahead: 0, behind: false, diverged: false,
    backups: listBackups().length,
  }
  if (state !== 'ok') return base

  const remote = git(repo, ['remote', 'get-url', 'origin'])
  // 还没有任何提交时 `rev-parse --abbrev-ref HEAD` 会失败，用 symbolic-ref 读出「将要创建的分支」。
  const branch = (() => {
    const named = git(repo, ['rev-parse', '--abbrev-ref', 'HEAD'])
    if (named.ok && named.out && named.out !== 'HEAD') return named
    return git(repo, ['symbolic-ref', '--short', 'HEAD'])
  })()
  const dirty = git(repo, ['status', '--porcelain'])
  // 面板打开时不联网：只有显式刷新（?fetch=1）才去 fetch，避免开面板就卡在慢网络上。
  const fetch = doFetch ? git(repo, ['fetch', '--quiet', 'origin'], { timeout: 20000 }) : { ok: true }

  let ahead = 0, behind = false, diverged = false
  if (fetch.ok) {
    const upstream = git(repo, ['rev-parse', '--verify', '--quiet', `origin/${branch.out || 'main'}`])
    if (upstream.ok) {
      const counts = git(repo, ['rev-list', '--left-right', '--count', `HEAD...origin/${branch.out || 'main'}`])
      if (counts.ok) {
        const [a, b] = counts.out.split(/\s+/).map(Number)
        ahead = a ?? 0
        behind = (b ?? 0) > 0
        diverged = ahead > 0 && behind
      }
    }
  }

  const last = git(repo, ['log', '-1', '--format=%cI %h %s'])
  return {
    ...base,
    remote: remote.ok ? remote.out : null,
    branch: branch.ok ? branch.out : null,
    dirty: dirty.ok && dirty.out.length > 0,
    ahead, behind, diverged,
    lastSync: last.ok ? last.out : null,
    profileFiles: PROFILE_FILES.filter((f) => existsSync(join(repo, 'profile', f))).length,
    globalAgents: existsSync(join(repo, 'global', 'AGENTS.md')),
  }
}

// ---------- 捕获 / 铺开 ----------

function copyIfExists(src, dst) {
  if (!existsSync(src)) return false
  mkdirSync(dirname(dst), { recursive: true })
  copyFileSync(src, dst)
  return true
}

/** 本机 profile → 仓库的 profile/ 与 global/。返回写入了哪些文件。 */
export function capture(repo = defaultRepoPath(), name = profileName()) {
  const cfg = resolveConfig()
  const profile = profileDir(name)
  const written = []
  for (const f of cfg.files) {
    if (copyIfExists(join(profile, f), join(repo, 'profile', f))) written.push(`profile/${f}`)
  }
  if (cfg.includeAgents && copyIfExists(join(dshHome(), 'AGENTS.md'), join(repo, 'global', 'AGENTS.md'))) {
    written.push('global/AGENTS.md')
  }
  return written
}

/** 备份目录名：YYYYMMDD-HHMMSS，排序即时间序。 */
export function stamp() {
  const d = new Date()
  const two = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`
}

export function listBackups() {
  const dir = join(dshHome(), 'backups')
  if (!existsSync(dir)) return []
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name.startsWith('profile-'))
      .map((e) => ({ name: e.name, path: join(dir, e.name) }))
      .sort((a, b) => (a.name < b.name ? 1 : -1))
  } catch {
    return []
  }
}

/** 仓库的 profile/ 与 global/ → 本机（先备份）。 */
export function apply(repo = defaultRepoPath(), name = profileName()) {
  const profile = profileDir(name)
  const backup = join(dshHome(), 'backups', `profile-${stamp()}`)
  mkdirSync(backup, { recursive: true })
  if (existsSync(profile)) cpSync(profile, backup, { recursive: true })
  mkdirSync(profile, { recursive: true })

  const cfg = resolveConfig()
  const written = []
  for (const f of cfg.files) {
    if (copyIfExists(join(repo, 'profile', f), join(profile, f))) written.push(`profiles/${name}/${f}`)
  }
  const repoAgents = join(repo, 'global', 'AGENTS.md')
  if (cfg.includeAgents && existsSync(repoAgents)) {
    copyIfExists(join(dshHome(), 'AGENTS.md'), join(backup, 'AGENTS.md'))
    copyFileSync(repoAgents, join(dshHome(), 'AGENTS.md'))
    written.push('AGENTS.md')
  }
  return { written, backup }
}

/**
 * 初始化一个同步仓库：mkdir → git init → add remote → capture → commit → push -u。
 * 远端可以是空的（新仓库），也可以已有内容（那就该用「拉取」而不是初始化）。
 */
export function initRepo({ repo = defaultRepoPath(), remoteUrl = '', branch = 'main' } = {}) {
  const url = String(remoteUrl || '').trim()
  if (!url) throw new Error('初始化需要一个远端地址（https://… / git@host:path）')
  if (!REMOTE_OK.test(url)) throw new Error('远端地址格式不对：要用 https://、ssh://、git@host:path、file:// 或绝对路径')
  if (repoState(repo) === 'ok') throw new Error(`目录已经是 git 仓库：${repo}`)
  if (repoState(repo) === 'norepo' && existsSync(repo)) {
    // 允许非空目录（里面有 profile 文件也行），只要求它不是 git 仓库
  }
  mkdirSync(repo, { recursive: true })
  const init = git(repo, ['init', '-q', '-b', branch])
  if (!init.ok) throw new Error(`git init 失败：${init.err}`)
  const add = git(repo, ['remote', 'add', 'origin', url])
  if (!add.ok) throw new Error(`git remote add 失败：${add.err}`)

  const written = capture(repo)
  git(repo, ['config', 'user.name']) // 没配置时由 commit() 兜底
  const committed = commit(repo, `init: ${new Date().toISOString().slice(0, 19)}`)
  const p = git(repo, ['push', '-u', 'origin', branch], { timeout: 60000 })
  if (!p.ok) throw new Error(`git push 失败（远端地址或凭据有问题）：${p.err}`)
  return { repo, remote: url, branch, written, committed }
}

/** 用某个备份覆盖回去。 */
export function restore(backupName, name = profileName()) {
  const src = join(dshHome(), 'backups', backupName)
  if (!existsSync(src) || !basename(src).startsWith('profile-')) throw new Error(`备份不存在：${backupName}`)
  const profile = profileDir(name)
  const before = join(dshHome(), 'backups', `profile-${stamp()}`)
  mkdirSync(before, { recursive: true })
  if (existsSync(profile)) cpSync(profile, before, { recursive: true })
  mkdirSync(profile, { recursive: true })
  for (const f of resolveConfig().files) copyIfExists(join(src, f), join(profile, f))
  const agents = join(src, 'AGENTS.md')
  if (existsSync(agents)) copyFileSync(agents, join(dshHome(), 'AGENTS.md'))
  return { restored: backupName, previous: before }
}

export function pruneBackups(keep = resolveConfig().backupKeep) {
  const all = listBackups()
  for (const old of all.slice(keep)) rmSync(old.path, { recursive: true, force: true })
  return Math.max(0, all.length - keep)
}

// ---------- 语义合并（移植自 dsh-config/merge.mjs） ----------

const parseJson = (text) => { try { return JSON.parse(text) } catch { return null } }

function mergeSets(base, local, remote, label, notes) {
  const b = new Set(base), l = new Set(local), r = new Set(remote)
  const out = []
  for (const k of local) {
    if (r.has(k)) out.push(k)
    else if (b.has(k)) notes.push(`删除（远端）：${label} ${k}`)
    else { out.push(k); notes.push(`新增（本机）：${label} ${k}`) }
  }
  for (const k of remote) {
    if (l.has(k)) continue
    if (b.has(k)) { notes.push(`删除（本机）：${label} ${k}`); continue }
    out.push(k); notes.push(`新增（远端）：${label} ${k}`)
  }
  return out
}

function mergeMaps(base, local, remote, label, notes, conflicts) {
  const out = { ...local }
  const keys = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])
  for (const k of keys) {
    const bv = base[k], lv = local[k], rv = remote[k]
    if (lv === undefined && rv === undefined) continue
    if (lv === undefined) {
      if (bv === undefined) { out[k] = rv; notes.push(`新增（远端）：${label} ${k}@${rv}`) }
      else notes.push(`删除（本机）：${label} ${k}`)
      continue
    }
    if (rv === undefined) {
      if (bv === undefined) notes.push(`新增（本机）：${label} ${k}@${lv}`)
      else { delete out[k]; notes.push(`删除（远端）：${label} ${k}`) }
      continue
    }
    if (lv === rv) continue
    if (lv === bv) { out[k] = rv; notes.push(`更新（远端）：${label} ${k} ${bv} → ${rv}`) }
    else if (rv === bv) notes.push(`更新（本机）：${label} ${k} ${bv} → ${lv}`)
    else {
      conflicts.push({
        kind: label === '依赖' ? 'dependency' : 'bundle',
        key: k, local: String(lv), remote: String(rv),
        message: `${label} ${k}: 本机 ${lv} vs 远端 ${rv}`,
      })
      notes.push(`⚠ 冲突：${label} ${k} 本机=${lv} 远端=${rv}（保留本机）`)
    }
  }
  return out
}

function splitPatch(text) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n')
  const header = []
  const blocks = []
  let cur = null
  for (const line of lines) {
    if (/^-\s/.test(line)) { if (cur) blocks.push(cur); cur = [line] }
    else if (cur) cur.push(line)
    else header.push(line)
  }
  if (cur) blocks.push(cur)
  return {
    header: header.join('\n').replace(/\s+$/, ''),
    blocks: blocks.map((b) => {
      const idLine = b.find((l) => /^-\s+id:\s*\S/.test(l))
      const id = idLine ? idLine.replace(/^-\s+id:\s*/, '').replace(/^["']|["']\s*$/g, '').trim() : null
      return { id, text: b.join('\n').replace(/\s+$/, '') }
    }),
  }
}

export function mergePatch(baseText, localText, remoteText, notes, conflicts) {
  const B = splitPatch(baseText), L = splitPatch(localText), R = splitPatch(remoteText)
  if (L.blocks.some((b) => !b.id) || R.blocks.some((b) => !b.id)) {
    if (localText === remoteText) return localText
    if (localText === baseText) { notes.push('patch：采用远端版本'); return remoteText }
    if (remoteText === baseText) { notes.push('patch：保留本机版本'); return localText }
    conflicts.push({ kind: 'patch', key: null, message: 'cordis.patch.yml 含无 id 的块且两边都改过' })
    notes.push('⚠ 冲突：patch 里有 `- insert:` 之类无 id 的块，需手工合并')
    return localText
  }
  const bm = new Map(B.blocks.map((b) => [b.id, b.text]))
  const lm = new Map(L.blocks.map((b) => [b.id, b.text]))
  const rm = new Map(R.blocks.map((b) => [b.id, b.text]))
  const out = []
  for (const [id, lt] of lm) {
    const bt = bm.get(id), rt = rm.get(id)
    if (rt === undefined) {
      if (bt === undefined) { out.push(lt); notes.push(`新增（本机）：patch ${id}`) }
      else notes.push(`删除（远端）：patch ${id}`)
      continue
    }
    if (lt === rt) { out.push(lt); continue }
    if (lt === bt) { out.push(rt); notes.push(`更新（远端）：patch ${id}`); continue }
    if (rt === bt) { out.push(lt); notes.push(`更新（本机）：patch ${id}`); continue }
    conflicts.push({ kind: 'patch', key: id, message: `cordis.patch.yml 条目 ${id} 两边都改过` })
    notes.push(`⚠ 冲突：patch 条目 ${id} 两边都改过（保留本机）`)
    out.push(lt)
  }
  for (const [id, rt] of rm) {
    if (lm.has(id)) continue
    if (bm.has(id)) { notes.push(`删除（本机）：patch ${id}`); continue }
    out.push(rt); notes.push(`新增（远端）：patch ${id}`)
  }
  const sep = /\n\s*\n-\s/.test(localText) ? '\n\n' : '\n'
  return [L.header || R.header, ...out].filter(Boolean).join(sep) + '\n'
}

/** 以 origin/<branch> 为远端、merge-base 为基点，做一次三方合并并写回仓库文件。 */
export function syncFromRemote(repo = defaultRepoPath(), branch = resolveConfig().branch) {
  const notes = [], conflicts = []
  const fetch = git(repo, ['fetch', '--quiet', 'origin'], { timeout: 30000 })
  if (!fetch.ok) throw new Error(`git fetch 失败：${fetch.err}`)
  const remoteRef = `origin/${branch}`
  const hasRemote = git(repo, ['rev-parse', '--verify', '--quiet', remoteRef])
  if (!hasRemote.ok) return { notes: ['远端还没有分支，无需合并'], conflicts, files: [] }

  const base = git(repo, ['merge-base', 'HEAD', remoteRef])
  const readHead = (p) => { try { return readFileSync(join(repo, p), 'utf8') } catch { return null } }
  const readRev = (rev, p) => { const r = git(repo, ['show', `${rev}:${p}`]); return r.ok ? r.out + '\n' : null }

  const localPkg = readHead('profile/package.json')
  const remotePkg = readRev(remoteRef, 'profile/package.json')
  if (localPkg === null || remotePkg === null) {
    return { notes: ['仓库缺少 profile/package.json，跳过'], conflicts, files: [] }
  }
  const B = parseJson(base.ok ? readRev(base.out, 'profile/package.json') ?? '{}' : '{}') ?? {}
  const L = parseJson(localPkg) ?? {}
  const R = parseJson(remotePkg) ?? {}

  const merged = structuredClone(L)
  merged.dependencies ??= {}
  merged.dsh ??= {}
  merged.dsh.profile ??= {}
  merged.dsh.profile.bundles = mergeSets(
    B?.dsh?.profile?.bundles ?? [], L?.dsh?.profile?.bundles ?? [], R?.dsh?.profile?.bundles ?? [], 'bundle', notes)
  merged.dependencies = mergeMaps(B.dependencies ?? {}, L.dependencies ?? {}, R.dependencies ?? {}, '依赖', notes, conflicts)

  const localPatch = readHead('profile/cordis.patch.yml') ?? ''
  const remotePatch = readRev(remoteRef, 'profile/cordis.patch.yml') ?? ''
  const basePatch = base.ok ? readRev(base.out, 'profile/cordis.patch.yml') ?? '' : ''
  const mergedPatch = mergePatch(basePatch, localPatch, remotePatch, notes, conflicts)

  const files = []
  const pkgOut = JSON.stringify(merged, null, 2) + '\n'
  if (pkgOut !== localPkg) { writeFileSync(join(repo, 'profile/package.json'), pkgOut); files.push('profile/package.json') }
  if (mergedPatch !== localPatch) { writeFileSync(join(repo, 'profile/cordis.patch.yml'), mergedPatch); files.push('profile/cordis.patch.yml') }

  return { notes, conflicts, files, base: base.ok ? base.out.slice(0, 8) : null, remote: remoteRef }
}

/** 提交仓库里的改动（不带推送）。 */
export function commit(repo, message) {
  const add = git(repo, ['add', '-A'])
  if (!add.ok) throw new Error(`git add 失败：${add.err}`)
  const staged = git(repo, ['diff', '--cached', '--quiet'])
  if (staged.ok) return false // 无改动
  const who = git(repo, ['config', 'user.name'])
  if (!who.ok || !who.out) git(repo, ['config', 'user.name', process.env.USER ?? 'dsh'])
  const mail = git(repo, ['config', 'user.email'])
  if (!mail.ok || !mail.out) git(repo, ['config', 'user.email', 'dsh@localhost'])
  const c = git(repo, ['commit', '-m', message])
  if (!c.ok) throw new Error(`git commit 失败：${c.err}`)
  return true
}

/** 历史对齐，让之后的推送是快进。 */
export function alignHistory(repo, branch = resolveConfig().branch) {
  const remoteRef = `origin/${branch}`
  const hasRemote = git(repo, ['rev-parse', '--verify', '--quiet', remoteRef])
  if (!hasRemote.ok) return 'no-remote'
  const headBehind = git(repo, ['merge-base', '--is-ancestor', 'HEAD', remoteRef]).ok
  if (headBehind) {
    const ff = git(repo, ['merge', '--ff-only', remoteRef])
    return ff.ok ? 'fast-forward' : `fast-forward 失败：${ff.err}`
  }
  const headAhead = git(repo, ['merge-base', '--is-ancestor', remoteRef, 'HEAD']).ok
  if (headAhead) return 'local-ahead'
  const merge = git(repo, ['merge', '-s', 'ours', '--no-edit', '-m', 'merge: 历史对齐（内容采用语义合并结果）', remoteRef])
  return merge.ok ? 'merged-ours' : `历史对齐失败：${merge.err}`
}

export function push(repo, branch = resolveConfig().branch) {
  const p = git(repo, ['push', 'origin', 'HEAD'], { timeout: 60000 })
  if (!p.ok) throw new Error(`git push 失败：${p.err}`)
  return p.out
}

/** 完整推流：capture → commit → 对齐 → push。 */
export function pushFlow(repo = defaultRepoPath(), branch = resolveConfig().branch) {
  const written = capture(repo)
  const committed = commit(repo, `config snapshot ${new Date().toISOString().slice(0, 19)}`)
  const align = alignHistory(repo, branch)
  const out = push(repo, branch)
  return { written, committed, align, out }
}

/** 完整拉流：同步远端 → 应用回本机。 */
export function pullFlow(repo = defaultRepoPath(), branch = resolveConfig().branch) {
  const merged = syncFromRemote(repo, branch)
  if (merged.conflicts.length) return { ...merged, applied: null, committed: false }
  const committed = commit(repo, `merge: 同步 ${new Date().toISOString().slice(0, 19)}`)
  const aligned = committed ? alignHistory(repo, branch) : 'no-change'
  const applied = apply(repo)
  return { ...merged, committed, aligned, applied }
}
