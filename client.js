// 浏览器半边：侧栏一行 + 面板。数据全走 Host 的 /api/config-sync-lite/*。
//
// 只读 + 三个动作（推送 / 拉取并应用 / 铺开），不监听全局事件、不改别人的样式，
// 关闭面板即卸载。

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
      title: '配置同步',
      repo: '仓库',
      remote: '远端',
      branch: '分支',
      state: '状态',
      stateOk: '正常',
      stateMissing: '仓库不存在',
      stateNorepo: '不是 git 仓库',
      badgeClean: '一致',
      badgeDirty: '有未提交改动',
      badgeAhead: '待推送 {n}',
      badgeBehind: '待拉取',
      badgeDiverged: '两边都有改动',
      refresh: '刷新',
      push: '推送',
      pull: '拉取并应用',
      applyOnly: '只铺到本机',
      backups: '备份',
      noBackups: '还没有备份',
      restore: '恢复',
      busy: '执行中…',
      done: '完成',
      failed: '失败',
      notes: '详情',
      conflicts: '需要你处理的冲突',
      lastSync: '最后一次提交',
      profileFiles: 'profile 文件',
      globalAgents: '全局 AGENTS.md',
      hint: '推送 = 抓本机 → 提交 → 推送；拉取 = 语义合并 → 提交 → 铺到本机（覆盖前自动备份）。',
      settings: '同步设置',
      edit: '修改',
      cancel: '取消',
      save: '保存',
      repoPath: '本机仓库目录',
      remoteUrl: '远端地址',
      branch: '分支',
      profile: 'profile',
      effectiveRepo: '生效目录',
      effectiveRemote: '生效远端',
      settingsHint: '留空则用默认值；远端支持 https://、ssh://、git@host:path、file:// 或绝对路径。',
      settingsNav: '配置同步',
      settingsTitle: '配置同步',
      settingsIntro: '这些值只存在本机（$DSH_HOME/dsh-config-sync-lite.json），不随仓库同步。改完立刻对下一次推送/拉取生效。',
      settingsSaved: '已保存',
      settingsGo: '在 设置 → 配置同步 里修改',
      initTitle: '还没有同步仓库',
      initHint: '填一个远端地址，插件会建仓库、抓取本机配置、提交并推送。也可以先保存「同步设置」再回来初始化。',
      init: '初始化仓库',
      files: '同步的文件',
      includeAgents: '同步全局 AGENTS.md',
      backupKeep: '备份保留数量',
      filesHint: '逗号分隔，限定在 profile 目录下的文件名；留空用默认四个。',
      missingRepo: '没有找到仓库。先把仓库 clone 到 ~/dsh-config，或用环境变量 DSH_CONFIG_REPO 指定路径。',
      gitMissing: '这台机器找不到 git，状态里的“待推送/待拉取”不可信；装好 git 再刷新。',
      profile: 'profile',
    }
    const en = {
      panel: 'Config sync',
      title: 'Config sync',
      repo: 'Repo',
      remote: 'Remote',
      branch: 'Branch',
      state: 'State',
      stateOk: 'ok',
      stateMissing: 'repo missing',
      stateNorepo: 'not a git repository',
      badgeClean: 'in sync',
      badgeDirty: 'uncommitted changes',
      badgeAhead: 'to push: {n}',
      badgeBehind: 'to pull',
      badgeDiverged: 'both sides changed',
      refresh: 'Refresh',
      push: 'Push',
      pull: 'Pull & apply',
      applyOnly: 'Apply only',
      backups: 'Backups',
      noBackups: 'No backups yet',
      restore: 'Restore',
      busy: 'working…',
      done: 'done',
      failed: 'failed',
      notes: 'Details',
      conflicts: 'Conflicts to resolve',
      lastSync: 'Last commit',
      profileFiles: 'profile files',
      globalAgents: 'global AGENTS.md',
      hint: 'Push = capture → commit → push. Pull = semantic merge → commit → apply (auto-backup first).',
      settings: 'Sync settings',
      edit: 'Edit',
      cancel: 'Cancel',
      save: 'Save',
      repoPath: 'Local repo directory',
      remoteUrl: 'Remote URL',
      branch: 'Branch',
      profile: 'Profile',
      effectiveRepo: 'Effective directory',
      effectiveRemote: 'Effective remote',
      settingsHint: 'Empty fields fall back to defaults. Remote accepts https://, ssh://, git@host:path, file:// or an absolute path.',
      settingsNav: 'Config sync',
      settingsTitle: 'Config sync',
      settingsIntro: 'These values live on this machine only ($DSH_HOME/dsh-config-sync-lite.json) and never sync through the repo. Changes apply to the next push or pull.',
      settingsSaved: 'Saved',
      settingsGo: 'Edit under Settings → Config sync',
      initTitle: 'No sync repository yet',
      initHint: 'Enter a remote URL and the plugin will create the repo, capture this machine, commit and push. You can also save Sync settings first.',
      init: 'Initialize repository',
      files: 'Files to sync',
      includeAgents: 'Sync global AGENTS.md',
      backupKeep: 'Backups to keep',
      filesHint: 'Comma separated file names inside the profile directory; empty means the default four.',
      missingRepo: 'No repo found. Clone it to ~/dsh-config or set DSH_CONFIG_REPO.',
      gitMissing: 'git is not on PATH, so ahead/behind numbers are unreliable. Install git and refresh.',
      profile: 'profile',
    }

    const muted = { color: 'var(--dsw-color-text-secondary, #888)', fontSize: 12 }
    const box = { border: '1px solid var(--dsw-color-border, rgba(128,128,128,.35))', borderRadius: 8, padding: 12, marginBottom: 10 }
    const row = { display: 'flex', gap: 8, alignItems: 'baseline', marginBottom: 4, flexWrap: 'wrap' }
    const btn = (primary) => ({
      padding: '6px 12px', borderRadius: 6, cursor: 'pointer', fontSize: 13,
      border: '1px solid var(--dsw-color-border, rgba(128,128,128,.45))',
      background: primary ? 'var(--dsw-color-accent, #247bbf)' : 'transparent',
      color: primary ? '#fff' : 'inherit',
    })

    function Badge({ tone, children }) {
      const tones = {
        ok: ['rgba(46,160,67,.15)', '#2ea043'],
        warn: ['rgba(210,153,34,.15)', '#d29922'],
        bad: ['rgba(248,81,73,.15)', '#f85149'],
      }
      const [bg, fg] = tones[tone] ?? tones.ok
      return h('span', { style: { background: bg, color: fg, borderRadius: 999, padding: '1px 8px', fontSize: 12 } }, children)
    }

    function Icon() {
      return h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true },
        h('path', { d: 'M4 7a3 3 0 0 1 3-3h4l2 2h4a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z' }),
        h('path', { d: 'M8 13h8M8 16h5' }))
    }

    function Panel() {
      const [status, setStatus] = React.useState(null)
      const [backups, setBackups] = React.useState([])
      const [busy, setBusy] = React.useState('')
      const [result, setResult] = React.useState(null)
      const [cfg, setCfg] = React.useState(null)
      const [initUrl, setInitUrl] = React.useState('')

      const t = (key, vars) => {
        const pack = String(document.documentElement.lang || '').toLowerCase().startsWith('en') ? en : zh
        let text = pack[key] ?? zh[key] ?? key
        for (const [k, v] of Object.entries(vars ?? {})) text = text.replace(`{${k}}`, String(v))
        return text
      }

      const load = React.useCallback(async (withFetch = false) => {
        try {
          const res = await fetch(`${API}/status${withFetch ? '?fetch=1' : ''}`, { credentials: 'same-origin' })
          setStatus(await res.json())
        } catch (error) {
          setStatus({ ok: false, error: String(error) })
        }
        try {
          const res = await fetch(`${API}/backups`, { credentials: 'same-origin' })
          const data = await res.json()
          setBackups(data.backups ?? [])
        } catch { setBackups([]) }
        try {
          const res = await fetch(`${API}/settings`, { credentials: 'same-origin' })
          setCfg(await res.json())
        } catch { setCfg(null) }
      }, [])

      React.useEffect(() => { load() }, [load])

      const run = async (action, init) => {
        setBusy(action)
        setResult(null)
        try {
          const res = await fetch(`${API}/${action}`, { method: init?.method ?? 'GET', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: init?.body })
          const data = await res.json()
          setResult({ action, ok: Boolean(data.ok), data })
          await load()
        } catch (error) {
          setResult({ action, ok: false, data: { error: String(error) } })
        } finally {
          setBusy('')
        }
      }

      const doInit = async () => {
        setBusy('init')
        setResult(null)
        try {
          const res = await fetch(`${API}/init`, {
            method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ remoteUrl: initUrl }),
          })
          const data = await res.json()
          setResult({ action: 'init', ok: Boolean(data.ok), data })
          await load()
        } catch (error) {
          setResult({ action: 'init', ok: false, data: { error: String(error) } })
        } finally { setBusy('') }
      }

      const stateText = status?.state === 'ok' ? t('stateOk') : status?.state === 'missing' ? t('stateMissing') : t('stateNorepo')
      const tone = status?.state !== 'ok' ? 'bad' : status?.diverged ? 'bad' : status?.behind || (status?.ahead > 0) || status?.dirty ? 'warn' : 'ok'
      const badge = status?.state !== 'ok' ? stateText
        : status?.diverged ? t('badgeDiverged')
        : status?.behind ? t('badgeBehind')
        : status?.ahead > 0 ? t('badgeAhead', { n: status.ahead })
        : status?.dirty ? t('badgeDirty')
        : t('badgeClean')

      return h('div', { style: { padding: 16, maxWidth: 720 } },
        h('div', { style: { ...row, justifyContent: 'space-between' } },
          h('strong', { style: { fontSize: 15 } }, t('title')),
          h('button', { style: btn(false), onClick: () => load(true), disabled: Boolean(busy) }, t('refresh'))),

        status === null
          ? h('div', { style: muted }, '…')
          : status.ok === false
            ? h('div', { style: { ...box, color: '#f85149' } }, status.error ?? t('failed'))
            : h('div', { style: box },
                h('div', { style: row }, h('span', { style: muted }, t('state')), h(Badge, { tone }, badge)),
                h('div', { style: row }, h('span', { style: muted }, t('repo')), h('code', null, status.repo)),
                status.remote ? h('div', { style: row }, h('span', { style: muted }, t('remote')), h('code', null, status.remote)) : null,
                status.branch ? h('div', { style: row }, h('span', { style: muted }, t('branch')), h('code', null, status.branch)) : null,
                h('div', { style: row },
                  h('span', { style: muted }, t('profileFiles')), h('span', null, String(status.profileFiles ?? 0)),
                  h('span', { style: { ...muted, marginLeft: 10 } }, t('globalAgents')), h(Badge, { tone: status.globalAgents ? 'ok' : 'warn' }, status.globalAgents ? '✓' : '—')),
                status.lastSync ? h('div', { style: row }, h('span', { style: muted }, t('lastSync')), h('code', { style: { fontSize: 12 } }, status.lastSync)) : null,
                h('div', { style: row }, h('span', { style: muted }, t('profile')), h('code', null, status.profile ?? '')),
                status.git === false ? h('div', { style: { ...muted, marginTop: 6, color: '#d29922' } }, t('gitMissing')) : null,
                status.state !== 'ok' ? h('div', { style: { ...muted, marginTop: 6 } }, t('missingRepo')) : null),

        h('div', { style: { ...row, marginBottom: 10 } },
          h('button', { style: btn(true), disabled: Boolean(busy) || status?.state !== 'ok', onClick: () => run('push', { method: 'POST' }) }, busy === 'push' ? t('busy') : t('push')),
          h('button', { style: btn(false), disabled: Boolean(busy) || status?.state !== 'ok', onClick: () => run('pull', { method: 'POST' }) }, busy === 'pull' ? t('busy') : t('pull')),
          h('button', { style: btn(false), disabled: Boolean(busy) || status?.state !== 'ok', onClick: () => run('apply', { method: 'POST' }) }, busy === 'apply' ? t('busy') : t('applyOnly'))),

        h('div', { style: box },
          h('div', { style: { ...row, justifyContent: 'space-between' } },
            h('strong', null, t('settings')),
            h('span', { style: muted }, t('settingsGo'))),
          cfg ? h('div', { style: row }, h('span', { style: muted }, t('effectiveRepo')), h('code', null, cfg.effective?.repo ?? '')) : null,
          cfg ? h('div', { style: row }, h('span', { style: muted }, t('effectiveRemote')), h('code', null, cfg.effective?.remoteUrl || '—')) : null,
          cfg ? h('div', { style: row },
            h('span', { style: muted }, t('branch')), h('code', null, cfg.effective?.branch ?? ''),
            h('span', { style: { ...muted, marginLeft: 10 } }, t('profile')), h('code', null, cfg.effective?.profile ?? ''),
            h('span', { style: { ...muted, marginLeft: 10 } }, t('files')), h('code', null, String((cfg.effective?.files ?? []).length)),
            h('span', { style: { ...muted, marginLeft: 10 } }, t('backupKeep')), h('code', null, String(cfg.effective?.backupKeep ?? ''))) : null),

        status && status.state !== 'ok' ? h('div', { style: box },
          h('strong', null, t('initTitle')),
          h('div', { style: muted }, t('initHint')),
          h('div', { style: { ...row, marginTop: 8 } },
            h('input', {
              style: { flex: 1, minWidth: 220, padding: '4px 8px', borderRadius: 6, fontSize: 13, color: 'inherit', background: 'transparent', border: '1px solid var(--dsw-color-border, rgba(128,128,128,.45))' },
              placeholder: 'git@host:owner/repo.git',
              value: initUrl,
              onChange: (e) => setInitUrl(e.target.value),
            }),
            h('button', { style: btn(true), disabled: Boolean(busy) || !initUrl.trim(), onClick: doInit }, busy === 'init' ? t('busy') : t('init')))) : null,

        h('div', { style: muted }, t('hint')),

        result ? h('div', { style: { ...box, marginTop: 10, borderColor: result.ok ? 'rgba(46,160,67,.5)' : 'rgba(248,81,73,.5)' } },
          h('div', { style: { ...row, justifyContent: 'space-between' } },
            h('strong', null, `${result.action} · ${result.ok ? t('done') : t('failed')}`)),
          result.data.error ? h('div', { style: { color: '#f85149', fontSize: 13 } }, result.data.error) : null,
          (result.data.notes ?? []).length ? h('div', null,
            h('div', { style: muted }, t('notes')),
            h('ul', { style: { margin: '4px 0 0 18px', padding: 0, fontSize: 13 } },
              result.data.notes.map((note, i) => h('li', { key: i }, note)))) : null,
          (result.data.conflicts ?? []).length ? h('div', { style: { marginTop: 8 } },
            h('div', { style: { color: '#f85149', fontWeight: 600, fontSize: 13 } }, t('conflicts')),
            h('ul', { style: { margin: '4px 0 0 18px', padding: 0, fontSize: 13 } },
              result.data.conflicts.map((c, i) => h('li', { key: i }, c)))) : null,
          result.data.applied ? h('div', { style: { ...muted, marginTop: 6 } }, `→ ${(result.data.applied.written ?? []).join(', ')} · ${result.data.applied.backup}`) : null) : null,

        h('div', { style: { ...box, marginTop: 10 } },
          h('div', { style: { ...row, justifyContent: 'space-between' } }, h('strong', null, t('backups'))),
          backups.length === 0
            ? h('div', { style: muted }, t('noBackups'))
            : h('div', null, backups.slice(0, 6).map((b) =>
                h('div', { key: b.name, style: { ...row, justifyContent: 'space-between', borderTop: '1px solid rgba(128,128,128,.2)', paddingTop: 6, marginTop: 6 } },
                  h('code', { style: { fontSize: 12 } }, b.name),
                  h('button', { style: btn(false), disabled: Boolean(busy), onClick: () => run('restore', { method: 'POST', body: JSON.stringify({ backup: b.name }) }) }, t('restore')))))))
    }

    const tr = (key, vars) => {
      const pack = String(document.documentElement.lang || '').toLowerCase().startsWith('en') ? en : zh
      let text = pack[key] ?? zh[key] ?? key
      for (const [k, v] of Object.entries(vars ?? {})) text = text.replace(`{${k}}`, String(v))
      return text
    }

    const inputStyle = {
      flex: 1, minWidth: 220, padding: '4px 8px', borderRadius: 6, fontSize: 13,
      color: 'inherit', background: 'transparent',
      border: '1px solid var(--dsw-color-border, rgba(128,128,128,.45))',
    }

    function SettingsForm({ standalone }) {
      const [cfg, setCfg] = React.useState(null)
      const [form, setForm] = React.useState({
        repoPath: '', remoteUrl: '', branch: '', profile: '', files: '', includeAgents: true, backupKeep: '',
      })
      const [busy, setBusy] = React.useState(false)
      const [msg, setMsg] = React.useState('')
      const [err, setErr] = React.useState('')

      React.useEffect(() => {
        let alive = true
        fetch(`${API}/settings`, { credentials: 'same-origin' })
          .then((r) => r.json())
          .then((data) => {
            if (!alive) return
            setCfg(data)
            const s = data.settings ?? {}
            setForm({
              repoPath: s.repoPath ?? '', remoteUrl: s.remoteUrl ?? '', branch: s.branch ?? '', profile: s.profile ?? '',
              files: Array.isArray(s.files) ? s.files.join(', ') : (s.files ?? ''),
              includeAgents: s.includeAgents !== false,
              backupKeep: s.backupKeep ?? '',
            })
          })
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
          setCfg(data)
          setMsg(tr('settingsSaved'))
        } catch (error) {
          setErr(String(error?.message ?? error))
        } finally {
          setBusy(false)
        }
      }

      const field = (key, label, hint) => h('div', { key, style: { marginTop: 8 } },
        h('div', { style: { ...muted, marginBottom: 2 } }, label),
        h('input', {
          style: inputStyle,
          value: form[key] ?? '',
          placeholder: key === 'remoteUrl' ? 'git@host:owner/repo.git'
            : key === 'repoPath' ? '~/dsh-config'
              : key === 'files' ? 'package.json, cordis.patch.yml'
                : key === 'backupKeep' ? '10'
                  : key === 'profile' ? 'desktop' : 'main',
          onChange: (e) => setForm({ ...form, [key]: e.target.value }),
        }),
        hint ? h('div', { style: { ...muted, marginTop: 2 } }, hint) : null)

      return h('div', { style: { padding: standalone ? 16 : 0, maxWidth: 720 } },
        standalone ? h('div', { style: { marginBottom: 4 } }, h('strong', { style: { fontSize: 15 } }, tr('settingsTitle'))) : null,
        h('div', { style: { ...muted, marginBottom: 8 } }, tr('settingsIntro')),
        cfg?.effective ? h('div', { style: { ...muted, marginBottom: 4 } },
          `${tr('effectiveRepo')}: ${cfg.effective.repo} · ${tr('effectiveRemote')}: ${cfg.effective.remoteUrl || '—'}`) : null,
        field('repoPath', tr('repoPath')),
        field('remoteUrl', tr('remoteUrl')),
        field('branch', tr('branch')),
        field('profile', tr('profile')),
        field('files', tr('files'), tr('filesHint')),
        h('div', { style: { marginTop: 10 } },
          h('label', { style: { ...muted, display: 'flex', gap: 6, alignItems: 'center' } },
            h('input', {
              type: 'checkbox', checked: form.includeAgents !== false,
              onChange: (e) => setForm({ ...form, includeAgents: e.target.checked }),
            }),
            tr('includeAgents'))),
        field('backupKeep', tr('backupKeep')),
        h('div', { style: { marginTop: 12, display: 'flex', gap: 10, alignItems: 'center' } },
          h('button', { style: btn(true), disabled: busy, onClick: save }, busy ? tr('busy') : tr('save')),
          msg ? h('span', { style: { color: '#2ea043', fontSize: 12 } }, msg) : null,
          err ? h('span', { style: { color: '#f85149', fontSize: 12 } }, err) : null),
        h('div', { style: { ...muted, marginTop: 6 } }, tr('settingsHint')))
    }

    return {
      inject: ['slots', 'locale'],
      /** 供测试核对文案键是否齐全（Loader 忽略额外字段）。 */
      __test: { zh, en, PANEL_ID, NS },
      apply(ctx) {
        const dictionaries = { zh, en }
        ctx.effect(() => ctx.locale.register(NS, dictionaries), 'config-sync-lite: dictionaries')
        const t = ctx.locale.bind(NS)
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

        // 设置项放进「设置」页，面板只留摘要与入口
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: `${PANEL_ID}-settings`,
          order: 60,
          locale: NS,
          label: () => t('settingsNav'),
        }, SettingsForm))
      },
    }
  },
})
