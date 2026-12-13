// 浏览器半边：侧栏「配置同步」面板 + 设置页里的「配置同步」一节。
//
// 交互参考同类插件：顶部状态条 → 分区卡片（概览 / 同步 / 冲突 / 备份）→
// 设置项先只读、点「修改」才解锁；没有仓库时给步骤引导而不是报错。

window.__ModuleLoader__.load({
  id: 'dsh-config-sync-lite',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const PANEL_ID = 'config-sync-lite'
    const NS = 'configSyncLite'
    const API = '/api/config-sync-lite'

    const zh = {
      panel: '配置同步',
      refresh: '刷新',
      localState: '本机',
      remoteState: '云端',
      branch: '分支',
      profile: 'profile',
      files: '文件',
      backups: '备份',

      stateOk: '正常',
      stateMissing: '仓库不存在',
      stateNorepo: '不是 git 仓库',
      badgeClean: '一致',
      badgeDirty: '有未提交改动',
      badgeAhead: '待推送 {n}',
      badgeBehind: '待拉取',
      badgeDiverged: '两边都有改动',
      badgeUnknown: '未知',
      remoteInSync: '一致',
      remoteAhead: '远端有新提交',
      remoteBehind: '远端落后',
      remoteUnknown: '不可达',

      overview: '概览',
      repo: '仓库',
      remote: '远端',
      lastSync: '上次同步',
      config: '生效配置',

      sync: '同步',
      push: '推送',
      pull: '拉取并应用',
      applyOnly: '只铺到本机',
      pushDesc: '把本机 profile 提交并推到远端',
      pullDesc: '先与远端合并，再把结果铺回本机',
      applyDesc: '不动远端，只把仓库里的内容铺下来',
      pullWarn: '拉取会用仓库版本覆盖本机 profile，覆盖前自动备份。',
      busy: '执行中…',
      done: '完成',
      failed: '失败',
      details: '详情',

      conflicts: '需要你处理的冲突',
      conflictKind: '类型',
      conflictKey: '条目',
      conflictLocal: '本机',
      conflictRemote: '远端',
      kindDependency: '依赖',
      kindBundle: '组合包',
      kindPatch: '配置条目',
      keepLocal: '文件里保留的是本机版本；改完再同步一次。',

      backup: '备份',
      restore: '恢复',
      noBackups: '还没有备份',
      backupHint: '每次铺开前都会自动备份，可从这里回滚。',

      initTitle: '还没有同步仓库',
      initIntro: '配置同步需要一个 git 仓库当中间人。三步：',
      step1: '把仓库 clone 到本机（比如 ~/dsh-config），或用下面的表单让插件建一个',
      step2: '填远端地址（https:// 或 git@host:path），初始化会抓取本机配置并推上去',
      step3: '以后改完配置点「推送」；另一台点「拉取并应用」',
      init: '初始化仓库',
      initNeedUrl: '先填远端地址',

      settings: '配置同步',
      settingsIntro: '这些值只存在本机（$DSH_HOME/dsh-config-sync-lite.json），不随仓库同步。',
      settingsGo: '在 设置 → 配置同步 里修改',
      target: '同步目标',
      content: '同步内容',
      repoPath: '本机仓库目录',
      remoteUrl: '远端地址',
      filesLabel: '同步的文件',
      includeAgents: '同步全局 AGENTS.md',
      backupKeep: '备份保留数量',
      filesHint: '逗号分隔，只能是 profile 目录下的文件名',
      remoteHint: 'https://、ssh://、git@host:path、file:// 或绝对路径',
      edit: '修改',
      save: '保存',
      cancel: '取消',
      saved: '已保存',
      on: '开',
      off: '关',
      effectiveRepo: '生效目录',
      effectiveRemote: '生效远端',

      missingRepo: '没有找到仓库：先按上面的步骤初始化，或把「本机仓库目录」改成已有的 clone。',
      gitMissing: '这台机器找不到 git，状态里的待推送/待拉取不可信。',
      deletedHint: '',
    }
    const en = {
      panel: 'Config sync',
      refresh: 'Refresh',
      localState: 'Local',
      remoteState: 'Remote',
      branch: 'Branch',
      profile: 'Profile',
      files: 'Files',
      backups: 'Backups',

      stateOk: 'ok',
      stateMissing: 'repo missing',
      stateNorepo: 'not a git repository',
      badgeClean: 'in sync',
      badgeDirty: 'uncommitted changes',
      badgeAhead: 'to push: {n}',
      badgeBehind: 'to pull',
      badgeDiverged: 'both sides changed',
      badgeUnknown: 'unknown',
      remoteInSync: 'in sync',
      remoteAhead: 'remote has new commits',
      remoteBehind: 'remote is behind',
      remoteUnknown: 'unreachable',

      overview: 'Overview',
      repo: 'Repository',
      remote: 'Remote',
      lastSync: 'Last commit',
      config: 'Effective config',

      sync: 'Sync',
      push: 'Push',
      pull: 'Pull & apply',
      applyOnly: 'Apply only',
      pushDesc: 'Commit this machine and push it to the remote',
      pullDesc: 'Merge the remote first, then apply the result here',
      applyDesc: 'Leave the remote alone; just lay the repository down here',
      pullWarn: 'Pull overwrites this machine\u2019s profile with the repository version; it backs up first.',
      busy: 'working…',
      done: 'done',
      failed: 'failed',
      details: 'Details',

      conflicts: 'Conflicts to resolve',
      conflictKind: 'Kind',
      conflictKey: 'Entry',
      conflictLocal: 'Local',
      conflictRemote: 'Remote',
      kindDependency: 'Dependency',
      kindBundle: 'Bundle',
      kindPatch: 'Config entry',
      keepLocal: 'The local value is kept in the file; sync again after you decide.',

      backup: 'Backups',
      restore: 'Restore',
      noBackups: 'No backups yet',
      backupHint: 'Every apply backs up first, so you can roll back from here.',

      initTitle: 'No sync repository yet',
      initIntro: 'Config sync needs a git repository as the go-between. Three steps:',
      step1: 'Clone a repository here (e.g. ~/dsh-config), or let the form below create one',
      step2: 'Enter a remote URL (https:// or git@host:path); initialization captures this machine and pushes',
      step3: 'Afterwards use Push here; on the other machine use Pull & apply',
      init: 'Initialize repository',
      initNeedUrl: 'Enter a remote URL first',

      settings: 'Config sync',
      settingsIntro: 'These values live on this machine only ($DSH_HOME/dsh-config-sync-lite.json); they never sync through the repo.',
      settingsGo: 'Edit under Settings → Config sync',
      target: 'Sync target',
      content: 'Sync content',
      repoPath: 'Local repository',
      remoteUrl: 'Remote URL',
      filesLabel: 'Files to sync',
      includeAgents: 'Sync global AGENTS.md',
      backupKeep: 'Backups to keep',
      filesHint: 'Comma separated file names inside the profile directory',
      remoteHint: 'https://, ssh://, git@host:path, file:// or an absolute path',
      edit: 'Edit',
      save: 'Save',
      cancel: 'Cancel',
      saved: 'Saved',
      on: 'on',
      off: 'off',
      effectiveRepo: 'Effective directory',
      effectiveRemote: 'Effective remote',

      missingRepo: 'No repository found: initialize it above, or point Local repository at an existing clone.',
      gitMissing: 'git is not on PATH, so the to-push/to-pull numbers are unreliable.',
      deletedHint: '',
    }

    const muted = { color: 'var(--dsw-color-text-secondary, #8b98a5)', fontSize: 12 }
    const card = { border: '1px solid var(--dsw-color-border, rgba(128,128,128,.32))', borderRadius: 10, padding: 14, marginBottom: 12 }
    const row = { display: 'flex', gap: 8, alignItems: 'baseline', marginBottom: 4, flexWrap: 'wrap' }
    const fieldBox = { display: 'flex', gap: 10, alignItems: 'baseline', padding: '6px 0', borderTop: '1px solid rgba(128,128,128,.14)' }
    const labelCol = { ...muted, width: 132, flex: '0 0 132px' }
    const inputStyle = {
      flex: 1, minWidth: 220, padding: '5px 9px', borderRadius: 7, fontSize: 13, color: 'inherit',
      background: 'transparent', border: '1px solid var(--dsw-color-border, rgba(128,128,128,.45))',
    }
    const btn = (primary, danger) => ({
      padding: '6px 12px', borderRadius: 7, cursor: 'pointer', fontSize: 13, whiteSpace: 'nowrap',
      border: '1px solid var(--dsw-color-border, rgba(128,128,128,.45))',
      background: primary ? 'var(--dsw-color-accent, #247bbf)' : 'transparent',
      color: primary ? '#fff' : (danger ? '#f85149' : 'inherit'),
    })
    const sectionTitle = { fontSize: 13, fontWeight: 600, marginBottom: 8 }

    const tr = (key, vars) => {
      const pack = String(document.documentElement.lang || '').toLowerCase().startsWith('en') ? en : zh
      let text = pack[key] ?? zh[key] ?? key
      for (const [k, v] of Object.entries(vars ?? {})) text = text.replace(`{${k}}`, String(v))
      return text
    }

    function Chip({ tone, children }) {
      const tones = {
        ok: ['rgba(46,160,67,.16)', '#3fb950'],
        warn: ['rgba(210,153,34,.16)', '#d29922'],
        bad: ['rgba(248,81,73,.16)', '#f85149'],
        idle: ['rgba(128,128,128,.16)', 'inherit'],
      }
      const [bg, fg] = tones[tone] ?? tones.idle
      return h('span', {
        style: { background: bg, color: fg, borderRadius: 999, padding: '1px 9px', fontSize: 12, whiteSpace: 'nowrap' },
      }, children)
    }

    function Card({ title, extra, children }) {
      return h('div', { style: card },
        title || extra
          ? h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 } },
              h('div', { style: sectionTitle }, title), extra ?? null)
          : null,
        children)
    }

    function Icon() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, 'aria-hidden': true,
      },
        h('path', { d: 'M4 7a3 3 0 0 1 3-3h4l2 2h4a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z' }),
        h('path', { d: 'M8 13h8M8 16h5' }))
    }

    const fmtBackup = (name) => {
      const m = /^profile-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/.exec(name)
      return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}` : name
    }

    const thCell = (text) => h('th', {
      style: { textAlign: 'left', padding: '4px 6px', color: 'var(--dsw-color-text-secondary, #8b98a5)' },
    }, text)
    const tdCell = (text) => h('td', {
      style: { padding: '4px 6px', borderTop: '1px solid rgba(128,128,128,.16)' },
    }, text)

    function Panel() {
      const [status, setStatus] = React.useState(null)
      const [cfg, setCfg] = React.useState(null)
      const [backups, setBackups] = React.useState([])
      const [busy, setBusy] = React.useState('')
      const [result, setResult] = React.useState(null)
      const [initUrl, setInitUrl] = React.useState('')

      const load = React.useCallback(async (withFetch = false) => {
        try {
          const res = await fetch(`${API}/status${withFetch ? '?fetch=1' : ''}`, { credentials: 'same-origin' })
          setStatus(await res.json())
        } catch (error) {
          setStatus({ ok: false, error: String(error) })
        }
        try {
          const res = await fetch(`${API}/backups`, { credentials: 'same-origin' })
          setBackups((await res.json()).backups ?? [])
        } catch { setBackups([]) }
        try {
          const res = await fetch(`${API}/settings`, { credentials: 'same-origin' })
          setCfg(await res.json())
        } catch { setCfg(null) }
      }, [])

      React.useEffect(() => { load() }, [load])

      const run = async (action, body) => {
        setBusy(action)
        setResult(null)
        try {
          const res = await fetch(`${API}/${action}`, {
            method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined,
          })
          const data = await res.json()
          setResult({ action, ok: Boolean(data.ok), data })
          await load()
        } catch (error) {
          setResult({ action, ok: false, data: { error: String(error) } })
        } finally { setBusy('') }
      }

      const localTone = !status || status.ok === false ? 'idle'
        : status.state !== 'ok' ? 'bad'
          : status.diverged ? 'bad'
            : (status.behind || status.ahead > 0 || status.dirty) ? 'warn' : 'ok'
      const localBadge = !status || status.ok === false ? '—'
        : status.state !== 'ok' ? (status.state === 'missing' ? tr('stateMissing') : tr('stateNorepo'))
          : status.diverged ? tr('badgeDiverged')
            : status.behind ? tr('badgeBehind')
              : status.ahead > 0 ? tr('badgeAhead', { n: status.ahead })
                : status.dirty ? tr('badgeDirty') : tr('badgeClean')
      const remoteTone = !status || status.ok === false ? 'idle'
        : !status.remote ? 'bad' : status.behind ? 'warn' : status.ahead > 0 ? 'warn' : 'ok'
      const remoteBadge = !status || status.ok === false ? '—'
        : !status.remote ? tr('remoteUnknown') : status.behind ? tr('remoteAhead') : status.ahead > 0 ? tr('remoteBehind') : tr('remoteInSync')

      const conflicts = result?.data?.conflicts ?? []
      const notes = result?.data?.notes ?? []
      const actionText = (a) => a === 'apply' ? tr('applyOnly') : tr(a)
      const kindText = (kind) => kind === 'dependency' ? tr('kindDependency') : kind === 'bundle' ? tr('kindBundle') : tr('kindPatch')
      const conflictRows = conflicts.map((c, i) => h('tr', { key: i },
        tdCell(kindText(c.kind)), tdCell(c.key ?? '—'), tdCell(c.local ?? '—'), tdCell(c.remote ?? '—')))
      const conflictHead = h('tr', null,
        thCell(tr('conflictKind')), thCell(tr('conflictKey')), thCell(tr('conflictLocal')), thCell(tr('conflictRemote')))

      return h('div', { style: { padding: 16, maxWidth: 760 } },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 } },
          h('strong', { style: { fontSize: 16 } }, tr('panel')),
          h('button', { style: btn(false), disabled: Boolean(busy), onClick: () => load(true) }, tr('refresh'))),

        h('div', { style: { ...row, marginBottom: 12 } },
          h('span', { style: muted }, tr('localState')), h(Chip, { tone: localTone }, localBadge),
          h('span', { style: { ...muted, marginLeft: 8 } }, tr('remoteState')), h(Chip, { tone: remoteTone }, remoteBadge)),

        !status || status.ok === false
          ? h(Card, null, h('div', { style: muted }, status?.error ?? '…'))
          : status.state !== 'ok'
            ? h(Card, { title: tr('initTitle') },
                h('div', { style: { ...muted, marginBottom: 8 } }, tr('initIntro')),
                h('ol', { style: { margin: '0 0 10px 18px', padding: 0, fontSize: 13, lineHeight: 1.7 } },
                  h('li', null, tr('step1')), h('li', null, tr('step2')), h('li', null, tr('step3'))),
                h('div', { style: row },
                  h('input', {
                    style: inputStyle, placeholder: 'git@host:owner/repo.git',
                    value: initUrl, onChange: (e) => setInitUrl(e.target.value),
                  }),
                  h('button', {
                    style: btn(true), disabled: Boolean(busy) || !initUrl.trim(),
                    onClick: () => run('init', { remoteUrl: initUrl }),
                  }, busy === 'init' ? tr('busy') : tr('init'))),
                !initUrl.trim() ? h('div', { style: { ...muted, marginTop: 6 } }, tr('initNeedUrl')) : null,
                status.git === false ? h('div', { style: { ...muted, marginTop: 8, color: '#d29922' } }, tr('gitMissing')) : null)
            : h('div', null,
                h(Card, { title: tr('overview') },
                  h('div', { style: fieldBox }, h('span', { style: labelCol }, tr('repo')), h('code', { style: { fontSize: 12, wordBreak: 'break-all' } }, status.repo)),
                  h('div', { style: fieldBox }, h('span', { style: labelCol }, tr('remote')), h('code', { style: { fontSize: 12, wordBreak: 'break-all' } }, status.remote || '—')),
                  h('div', { style: fieldBox },
                    h('span', { style: labelCol }, tr('branch')), h('span', null, status.branch || '—'),
                    h('span', { style: { ...muted, marginLeft: 12 } }, tr('profile')), h('span', null, status.profile ?? ''),
                    h('span', { style: { ...muted, marginLeft: 12 } }, tr('files')), h('span', null, String(status.profileFiles ?? 0))),
                  status.lastSync
                    ? h('div', { style: fieldBox }, h('span', { style: labelCol }, tr('lastSync')), h('code', { style: { fontSize: 12 } }, status.lastSync))
                    : null,
                  status.git === false ? h('div', { style: { ...muted, marginTop: 6, color: '#d29922' } }, tr('gitMissing')) : null),

                h(Card, { title: tr('sync') },
                  h('div', { style: { ...fieldBox, alignItems: 'center' } },
                    h('div', { style: { flex: 1 } },
                      h('div', null, tr('push')), h('div', { style: muted }, tr('pushDesc'))),
                    h('button', { style: btn(true), disabled: Boolean(busy), onClick: () => run('push') },
                      busy === 'push' ? tr('busy') : tr('push'))),
                  h('div', { style: { ...fieldBox, alignItems: 'center' } },
                    h('div', { style: { flex: 1 } },
                      h('div', null, tr('pull')), h('div', { style: muted }, tr('pullDesc'))),
                    h('button', { style: btn(false), disabled: Boolean(busy), onClick: () => run('pull') },
                      busy === 'pull' ? tr('busy') : tr('pull'))),
                  h('div', { style: { ...fieldBox, alignItems: 'center' } },
                    h('div', { style: { flex: 1 } },
                      h('div', null, tr('applyOnly')), h('div', { style: muted }, tr('applyDesc'))),
                    h('button', { style: btn(false), disabled: Boolean(busy), onClick: () => run('apply') },
                      busy === 'apply' ? tr('busy') : tr('applyOnly'))),
                  h('div', { style: { ...muted, marginTop: 8 } }, tr('pullWarn'))),

                conflicts.length
                  ? h(Card, { title: tr('conflicts') },
                      h('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: 12 } },
                        h('thead', null, conflictHead),
                        h('tbody', null, conflictRows)),
                      h('div', { style: { ...muted, marginTop: 8 } }, tr('keepLocal')))
                  : null,

                result && !conflicts.length
                  ? h(Card, { title: `${actionText(result.action)} · ${result.ok ? tr('done') : tr('failed')}` },
                      result.data.error ? h('div', { style: { color: '#f85149', fontSize: 13 } }, result.data.error) : null,
                      notes.length
                        ? h('ul', { style: { margin: '4px 0 0 18px', padding: 0, fontSize: 12 } }, notes.map((n, i) => h('li', { key: i }, n)))
                        : h('div', { style: muted }, '—'),
                      result.data.applied
                        ? h('div', { style: { ...muted, marginTop: 6 } }, `${(result.data.applied.written ?? []).join(', ')} · ${result.data.applied.backup}`)
                        : null)
                  : null,

                h(Card, { title: tr('backup') },
                  backups.length === 0
                    ? h('div', { style: muted }, tr('noBackups'))
                    : h('div', null, backups.slice(0, 6).map((b) => h('div', { key: b.name, style: { ...fieldBox, alignItems: 'center' } },
                        h('span', { style: { flex: 1, fontSize: 13 } }, fmtBackup(b.name)),
                        h('button', { style: btn(false), disabled: Boolean(busy), onClick: () => run('restore', { backup: b.name }) }, tr('restore'))))),
                  h('div', { style: { ...muted, marginTop: 8 } }, tr('backupHint'))),

                h('div', { style: muted }, tr('settingsGo'))))
    }

    function SettingsForm() {
      const [cfg, setCfg] = React.useState(null)
      const [editing, setEditing] = React.useState('')
      const [form, setForm] = React.useState({})
      const [busy, setBusy] = React.useState(false)
      const [msg, setMsg] = React.useState('')
      const [err, setErr] = React.useState('')

      const applySettings = (data) => {
        setCfg(data)
        const s = data?.settings ?? {}
        setForm({
          repoPath: s.repoPath ?? '', remoteUrl: s.remoteUrl ?? '', branch: s.branch ?? '', profile: s.profile ?? '',
          files: Array.isArray(s.files) ? s.files.join(', ') : (s.files ?? ''),
          includeAgents: s.includeAgents !== false,
          backupKeep: s.backupKeep ?? '',
        })
      }

      React.useEffect(() => {
        let alive = true
        fetch(`${API}/settings`, { credentials: 'same-origin' })
          .then((r) => r.json())
          .then((data) => { if (alive) applySettings(data) })
          .catch(() => {})
        return () => { alive = false }
      }, [])

      const save = async () => {
        setBusy(true); setErr(''); setMsg('')
        try {
          const res = await fetch(`${API}/settings`, {
            method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
            body: JSON.stringify(form),
          })
          const data = await res.json()
          if (!data.ok) throw new Error(data.error || 'save failed')
          applySettings(data)
          setEditing('')
          setMsg(tr('saved'))
        } catch (error) {
          setErr(String(error?.message ?? error))
        } finally { setBusy(false) }
      }

      const field = (key, label, hint) => h('div', { style: fieldBox },
        h('span', { style: labelCol }, label),
        h('div', { style: { flex: 1 } },
          h('input', {
            style: inputStyle,
            value: form[key] ?? '',
            placeholder: key === 'remoteUrl' ? 'git@host:owner/repo.git'
              : key === 'repoPath' ? '~/dsh-config'
                : key === 'files' ? 'package.json, cordis.patch.yml'
                  : key === 'backupKeep' ? '10' : key === 'profile' ? 'desktop' : 'main',
            onChange: (e) => setForm({ ...form, [key]: e.target.value }),
          }),
          hint ? h('div', { style: { ...muted, marginTop: 3 } }, hint) : null))

      const readonlyRow = (label, value) => h('div', { style: fieldBox },
        h('span', { style: labelCol }, label),
        h('span', { style: { flex: 1, fontSize: 13, wordBreak: 'break-all' } }, value || '—'))

      const cardOf = (id, title, rows, fields) => {
        const isEditing = editing === id
        return h(Card, {
          title,
          extra: isEditing
            ? h('div', { style: { display: 'flex', gap: 8 } },
                h('button', { style: btn(false), disabled: busy, onClick: () => { setEditing(''); setErr(''); setMsg('') } }, tr('cancel')),
                h('button', { style: btn(true), disabled: busy, onClick: save }, busy ? tr('busy') : tr('save')))
            : h('button', { style: btn(false), disabled: busy, onClick: () => { setEditing(id); setMsg(''); setErr('') } }, tr('edit')),
        }, isEditing ? fields() : rows())
      }

      const eff = cfg?.effective

      return h('div', { style: { padding: 16, maxWidth: 760 } },
        h('div', { style: { marginBottom: 4 } }, h('strong', { style: { fontSize: 16 } }, tr('settings'))),
        h('div', { style: { ...muted, marginBottom: 12 } }, tr('settingsIntro')),
        msg ? h('div', { style: { color: '#3fb950', fontSize: 12, marginBottom: 8 } }, msg) : null,
        err ? h('div', { style: { color: '#f85149', fontSize: 12, marginBottom: 8 } }, err) : null,

        cardOf('target', tr('target'),
          () => h('div', null,
            readonlyRow(tr('repoPath'), eff?.repo),
            readonlyRow(tr('remoteUrl'), eff?.remoteUrl),
            readonlyRow(tr('branch'), eff?.branch),
            readonlyRow(tr('profile'), eff?.profile)),
          () => h('div', null,
            field('repoPath', tr('repoPath')),
            field('remoteUrl', tr('remoteUrl'), tr('remoteHint')),
            field('branch', tr('branch')),
            field('profile', tr('profile')))),

        cardOf('content', tr('content'),
          () => h('div', null,
            readonlyRow(tr('filesLabel'), (eff?.files ?? []).join(', ')),
            readonlyRow(tr('includeAgents'), eff?.includeAgents === false ? tr('off') : tr('on')),
            readonlyRow(tr('backupKeep'), String(eff?.backupKeep ?? ''))),
          () => h('div', null,
            field('files', tr('filesLabel'), tr('filesHint')),
            h('div', { style: fieldBox },
              h('span', { style: labelCol }, tr('includeAgents')),
              h('label', { style: { display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 } },
                h('input', {
                  type: 'checkbox', checked: form.includeAgents !== false,
                  onChange: (e) => setForm({ ...form, includeAgents: e.target.checked }),
                }),
                form.includeAgents === false ? tr('off') : tr('on'))),
            field('backupKeep', tr('backupKeep')))))
    }

    const t = tr

    return {
      inject: ['slots', 'locale'],
      __test: { zh, en, PANEL_ID, NS },
      apply(ctx) {
        const dictionaries = { zh, en }
        ctx.effect(() => ctx.locale.register(NS, dictionaries), 'config-sync-lite: dictionaries')

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, Panel))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 30,
          locale: NS,
          label: () => t('panel'),
        }, Icon))

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: `${PANEL_ID}-settings`,
          order: 60,
          locale: NS,
          label: () => t('settings'),
        }, SettingsForm))
      },
    }
  },
})
