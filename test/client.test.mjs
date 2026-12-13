// 浏览器半边：模块能加载、两个 slot 注册正确、文案键齐全。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

function loadModule() {
  let def = null
  const window = { __ModuleLoader__: { load(d) { def = d } } }
  const sandbox = { window, document: { documentElement: { lang: 'zh' } }, console }
  vm.createContext(sandbox)
  vm.runInContext(source, sandbox)
  assert.ok(def, '模块应注册到 __ModuleLoader__')
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
    useEffect: () => {},
    useCallback: (fn) => fn,
  }
  return def.factory((name) => {
    if (name === 'react') return React
    throw new Error(`unexpected require: ${name}`)
  })
}

test('注册 main、sidebar.panellist 与 settings.section，label 走文案表', () => {
  const module = loadModule()
  const registered = []
  let label = ''
  const ctx = {
    effect: (fn) => fn(),
    locale: {
      register: () => {},
      bind: () => (key) => module.__test.zh[key] ?? key,
    },
    slots: {
      inject: (_name, fn) => fn(),
      register: (opts, component) => {
        registered.push({ opts, type: typeof component })
        if (opts.name === 'sidebar.panellist') label = opts.label()
        return () => {}
      },
    },
  }
  module.apply(ctx)
  assert.equal(registered.length, 3)
  assert.ok(registered.some((r) => r.opts.name === 'main' && r.opts.key === module.__test.PANEL_ID))
  assert.ok(registered.some((r) => r.opts.name === 'sidebar.panellist' && r.opts.id === module.__test.PANEL_ID))
  assert.ok(registered.some((r) => r.opts.name === 'settings.section' && r.opts.id === `${module.__test.PANEL_ID}-settings`), '设置页应有配置同步一节')
  assert.equal(label, '配置同步', '侧栏标签应显示中文文案而不是 key')
})

test('client 用到的每个文案键在 zh/en 里都存在', () => {
  const { zh, en } = loadModule().__test
  const keys = [...source.matchAll(/\b(?:t|tr)\('([A-Za-z][A-Za-z0-9]*)'/g)].map((m) => m[1])
  assert.ok(keys.length > 40, `应提取到足够多的文案键，实际 ${keys.length}`)
  for (const key of new Set(keys)) {
    assert.ok(key in zh, `zh 缺少 ${key}`)
    assert.ok(key in en, `en 缺少 ${key}`)
  }
})
