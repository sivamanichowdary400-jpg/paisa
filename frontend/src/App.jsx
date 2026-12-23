import { useEffect, useState } from 'react'

const inr = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n)
const today = () => new Date().toLocaleDateString('en-CA')
const COLORS = ['#0f5c4a', '#f2a900', '#d1495b', '#3d6fb6', '#7a5ba8', '#2a9d8f', '#e76f51', '#8a8f3a', '#6c757d']

async function api(path, method = 'GET', data) {
  const res = await fetch('/api' + path, {
    method, body: data && JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (localStorage.token || '') }
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && localStorage.token) { localStorage.clear(); location.reload() }
    throw new Error(json.error || 'Server is unreachable. Try again.')
  }
  return json
}

function Auth({ onLogin }) {
  const [isNew, setNew] = useState(false)
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('')
    try {
      const s = await api(isNew ? '/register' : '/login', 'POST', Object.fromEntries(new FormData(e.target)))
      localStorage.token = s.token; localStorage.name = s.name; location.hash = 'overview'; onLogin()
    } catch (err) { setError(err.message); setBusy(false) }
  }
  const tab = (value, label) => <button type="button" aria-pressed={isNew === value} onClick={() => { setNew(value); setError('') }}>{label}</button>
  return <main className="auth">
    <aside><h1>Paisa</h1><h2>Know where every rupee goes.</h2><p>Track income and expenses, set monthly limits and export your records.</p></aside>
    <div className="panel">
      <form className="card" onSubmit={submit}>
        <div className="tabs">{tab(false, 'Log in')}{tab(true, 'Create account')}</div>
        {isNew && <label>Full name<input name="name" autoComplete="name" required maxLength="80" /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type={show ? 'text' : 'password'} autoComplete={isNew ? 'new-password' : 'current-password'} required minLength={isNew ? 8 : 1} /></label>
        <label className="check"><input type="checkbox" checked={show} onChange={() => setShow(!show)} />Show password</label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Please wait…' : isNew ? 'Create account' : 'Log in'}</button>
        {busy && <small>The first request can take about a minute while the server wakes.</small>}
      </form>
    </div>
  </main>
}

function Profile({ onName, onLogout }) {
  const [user, setUser] = useState(null)
  const [msg, setMsg] = useState({})
  const [editing, setEditing] = useState(false)
  useEffect(() => { api('/profile').then(setUser).catch(e => setMsg({ error: e.message })) }, [])
  const send = (path, done) => async e => {
    e.preventDefault(); const form = e.target
    try {
      const res = await api(path, 'PUT', Object.fromEntries(new FormData(form)))
      setMsg({ ok: done }); setEditing(false)
      if (res.name) { setUser(res); onName(res.name) } else form.reset()
    } catch (err) { setMsg({ error: err.message }) }
  }
  return <>
    {msg.error && <p className="error" role="alert">{msg.error}</p>}
    {msg.ok && <p className="in" role="status">{msg.ok}</p>}
    {user && <div className="hero card"><b className="avatar big">{user.name[0].toUpperCase()}</b><div><h2>{user.name}</h2><small>{user.email}</small></div></div>}
    {user && <div className="grid">
      <form className="card" onSubmit={send('/profile', 'Name updated.')}>
        <div className="row between"><h3>Personal information</h3>{!editing && <button type="button" className="link" title="Edit" aria-label="Edit personal information" onClick={() => { setEditing(true); setMsg({}) }}><Icon n="edit" /></button>}</div>
        <label>Full name<input name="name" key={user.name} disabled={!editing} defaultValue={user.name} required maxLength="80" /></label>
        <label>Email<input value={user.email} disabled /></label>
        <label>Member since<input value={user.joined} disabled /></label>
        {editing && <div className="row"><button className="iconbtn grow"><Icon n="save" />Save name</button><button type="button" className="link" onClick={e => { e.target.form.reset(); setEditing(false) }}>Cancel</button></div>}
      </form>
      <Password />
    </div>}
    <button className="card danger" onClick={onLogout}><Icon n="logout" />Log out</button>
  </>
}

function Password() {
  const [msg, setMsg] = useState('')
  const [editing, setEditing] = useState(false)
  const save = async e => {
    e.preventDefault(); const form = e.target
    try { await api('/password', 'PUT', Object.fromEntries(new FormData(form))); form.reset(); setEditing(false); setMsg('Password changed.') } catch (err) { setMsg(err.message) }
  }
  return <form className="card" onSubmit={save}>
    <div className="row between"><h3>Change password</h3>{!editing && <button type="button" className="link" title="Edit" aria-label="Edit change password" onClick={() => { setEditing(true); setMsg('') }}><Icon n="edit" /></button>}</div>
    <fieldset disabled={!editing}>
    <label>Current password<input name="current" type="password" autoComplete="current-password" required /></label>
    <label>New password<input name="new" type="password" autoComplete="new-password" required minLength="8" /></label>
    </fieldset>
    {msg && <p role="status">{msg}</p>}
    {editing && <div className="row"><button className="iconbtn grow"><Icon n="save" />Update password</button><button type="button" className="link" onClick={e => { e.target.form.reset(); setEditing(false); setMsg('') }}>Cancel</button></div>}
  </form>
}

function Goals({ kind, monthly }) {
  const [all, setAll] = useState(null)
  const [error, setError] = useState('')
  const run = async (...args) => { try { setError(''); setAll(await api(...args)); return true } catch (e) { setError(e.message) } }
  useEffect(() => { run('/goals') }, [])
  const items = (all || []).filter(g => g.kind === kind), fund = kind === 'emergency'
  const submit = (path, method, extra) => async e => {
    e.preventDefault(); const form = e.target
    if (await run(path, method, { ...extra, ...Object.fromEntries(new FormData(form)) })) form.reset()
  }
  return <>
    {error && <p className="error" role="alert">{error}</p>}
    {fund && <p>Aim to keep 3 to 6 months of expenses aside.{monthly > 0 && ` Based on the selected month, that is ${inr(monthly * 3)} to ${inr(monthly * 6)}.`}</p>}
    {all && !(fund && items.length) && <form className="card row" onSubmit={submit('/goals', 'POST', { kind, name: 'Emergency fund' })}>
      {!fund && <input name="name" placeholder="Goal name" required maxLength="80" />}
      <input name="target" type="number" min="1" step="0.01" placeholder="Target (₹)" required />
      <input name="saved" type="number" min="0" step="0.01" placeholder="Already saved (₹)" />
      <input name="due" type="date" aria-label="Target date" title="Target date" />
      <button className="iconbtn"><Icon n="plus" />{fund ? 'Start fund' : 'Add goal'}</button>
    </form>}
    <div className="grid">{items.map(g => {
      const pct = Math.round(g.saved / g.target * 100)
      return <div className="card" key={g.id}>
        <div className="banner">{fund ? '🛟' : /trip|travel|tour/i.test(g.name) ? '🏝️' : /laptop|phone|computer/i.test(g.name) ? '💻' : /bike|car/i.test(g.name) ? '🚗' : /home|house/i.test(g.name) ? '🏠' : '🎯'}</div>
        <div className="item"><span className="badge"><Icon n={kind === 'goal' ? 'goals' : 'emergency'} /></span><div><strong>{g.name}</strong><small>{inr(g.saved)} of {inr(g.target)}</small>{g.due && <small>Target date: {g.due}</small>}</div><b>{pct}%</b></div>
        <div className="bar"><i style={{ width: Math.min(pct, 100) + '%' }} /></div>
        <form className="row" onSubmit={e => { e.preventDefault(); const f = e.target; run('/goals/' + g.id, 'PUT', { ...g, saved: (g.saved + Number(f.amount.value)).toFixed(2) }).then(ok => ok && f.reset()) }}>
          <input name="amount" type="number" min="0.01" step="0.01" placeholder="Add money (₹)" required /><button>Add</button>
          <button type="button" className="link" title="Delete" aria-label="Delete" onClick={() => confirm('Delete this goal?') && run('/goals/' + g.id, 'DELETE')}><Icon n="trash" /></button>
        </form>
      </div>
    })}</div>
  </>
}

const PAGES = ['overview', 'transactions', 'analytics', 'budgets', 'goals', 'emergency', 'settings', 'profile']
const LABEL = { overview: 'Home', emergency: 'Emergency fund' }
const SUB = { transactions: 'View and manage your transactions', analytics: 'Visualize your financial journey', budgets: 'Set limits. Stay on track.', goals: 'Turn your plans into reality', emergency: 'Be ready for the unexpected', settings: 'Manage your account and preferences', profile: 'Your personal information' }
const label = p => LABEL[p] || p[0].toUpperCase() + p.slice(1)
const currentPage = () => PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview'

const PATHS = {
  goals: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4M12 14v4M8 20h8', emergency: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 8v7M8.5 11.5h7',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10 3h4l.5 2.5 2 1 2.3-1 2 3.5-2 1.7v2.600l2 1.700-2 3.500-2.300-1-2 1L14 21h-4l-.5-2.500-2-1-2.300 1-2-3.500 2-1.700v-2.600l-2-1.700 2-3.500 2.300 1 2-1z',
  card: 'M3 6h18v12H3zM3 10h18M7 14h4', piggy: 'M5 11c0-3 3-5 7-5 2 0 3 .5 4 1l3-1v4l2 1v4h-3l-2 2v2h-3v-2h-3v2H7v-3c-1-1-2-3-2-5zM15 11h.1M5 11H3',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z', pie: 'M11 4a8 8 0 1 0 9 9h-9zM14 2v8h8a8 8 0 0 0-8-8z', list: 'M9 6h12M9 12h12M9 18h12M4 6h.1M4 12h.1M4 18h.1',
  logo: 'M4 21v-4M10 21v-7M16 21v-9M22 21V9M3 12l6-5 4 3 8-7M16 3h5v5',
  analytics: 'M5 20v-7M12 20V4M19 20V9', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
  moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  overview: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', transactions: 'M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  budgets: 'M12 3a9 9 0 1 0 9 9h-9zM15 3.5A9 9 0 0 1 20.5 9H15z', profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  logout: 'M10 4H4v16h6M15 8l4 4-4 4M19 12H9', wallet: 'M3 7h18v13H3zM3 7l13-4v4M16 13h2', up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6', plus: 'M12 5v14M5 12h14', save: 'M5 12l5 5 9-10'
}
const Icon = ({ n }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[n]} /></svg>
const EMOJI = { Food: '🍽️', Rent: '🏠', Transport: '🚌', Bills: '🧾', Shopping: '🛍️', Health: '💊', Education: '📚', Fun: '🎬', Salary: '💼', Freelance: '💻', Interest: '🏦', Gift: '🎁', Other: '📦' }

function Chart({ points }) {
  const max = Math.max(1, ...points.flatMap(p => [p.income, p.expense]))
  const x = i => 55 + i * 530 / Math.max(points.length - 1, 1), y = v => 190 - v / max * 170
  const short = v => new Intl.NumberFormat('en-IN', { notation: 'compact' }).format(v)
  return <svg viewBox="0 0 600 220" className="chart" role="img" aria-label="Income and expenses over time">
    {[0, .25, .5, .75, 1].map(f => <g key={f}><line x1="55" x2="585" y1={y(max * f)} y2={y(max * f)} /><text x="45" y={y(max * f) + 4} textAnchor="end">{short(max * f)}</text></g>)}
    {points.map((p, i) => i % Math.ceil(points.length / 6) === 0 && <text key={p.label} x={x(i)} y="212" textAnchor="middle">{p.label}</text>)}
    {[['income', '#4aa8ff'], ['expense', '#f5b942']].map(([k, color]) => <g key={k} stroke={color} fill={color}>
      <polygon stroke="none" opacity=".12" points={`55,190 ${points.map((p, i) => `${x(i)},${y(p[k])}`).join(' ')} ${x(points.length - 1)},190`} />
      <polyline points={points.map((p, i) => `${x(i)},${y(p[k])}`).join(' ')} />
      {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p[k])} r="3"><title>{p.label}: {inr(p[k])}</title></circle>)}</g>)}
  </svg>
}
const sum = (list, kind) => list.filter(r => r.kind === kind).reduce((s, r) => s + r.amount, 0)

function Dashboard({ onLogout }) {
  const [month, setMonth] = useState(today().slice(0, 7))
  const [data, setData] = useState({ transactions: [], budgets: {}, categories: { expense: [], income: [] } })
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [page, setPage] = useState(currentPage)
  const [name, setName] = useState(localStorage.name || '?')
  const [menu, setMenu] = useState(false)
  const [search, setSearch] = useState('')
  const [type, setType] = useState('all')
  const [theme, setTheme] = useState(localStorage.theme || 'dark')
  const [range, setRange] = useState(1)
  const [pageNo, setPageNo] = useState(1)
  const [notify, setNotify] = useState(localStorage.alerts !== 'off')
  const [history, setHistory] = useState([])
  const toggle = () => { localStorage.theme = theme === 'dark' ? 'light' : 'dark'; setTheme(localStorage.theme) }
  useEffect(() => {
    let live = true
    const [y, m] = month.split('-').map(Number), n = Math.max(range, 3)
    const months = Array.from({ length: n }, (_, i) => new Date(y, m - n + i, 1).toLocaleDateString('en-CA').slice(0, 7))
    Promise.all(months.map(k => api('/summary?month=' + k).then(d => ({ key: k, rows: d.transactions }))))
      .then(h => live && setHistory(h)).catch(e => live && setError(e.message))
    return () => { live = false }
  }, [month, range, data])
  const load = () => api('/summary?month=' + month).then(setData).catch(e => setError(e.message))
  useEffect(() => { load() }, [month])
  useEffect(() => {
    const go = () => { setPage(currentPage()); setError(''); setMenu(false) }
    addEventListener('hashchange', go)
    return () => removeEventListener('hashchange', go)
  }, [])
  const run = async fn => { try { setError(''); await fn(); await load(); return true } catch (e) { setError(e.message) } }
  const logout = () => confirm('Log out of Paisa?') && onLogout()

  const { transactions: rows, budgets, categories } = data
  const total = kind => rows.filter(r => r.kind === kind).reduce((s, r) => s + r.amount, 0)
  const income = total('income'), expense = total('expense')
  const spent = {}
  rows.forEach(r => r.kind === 'expense' && (spent[r.category] = (spent[r.category] || 0) + r.amount))
  const split = Object.entries(spent).sort((a, b) => b[1] - a[1])
  let offset = 0
  const pages = Math.max(1, Math.ceil(list.length / 8)), current = Math.min(pageNo, pages)
  const tiles = [['wallet', 'green', 'Total income', income], ['card', 'red', 'Total expenses', expense], ['piggy', 'purple', 'Net balance', income - expense]]
  const top = split[0]
  const insights = [income ? `You saved ${Math.round((income - expense) / income * 100)}% of your income this month.` : 'Add your income to see your savings rate.',
    top ? `${top[0]} is ${Math.round(top[1] / expense * 100)}% of your spending.` : 'No spending recorded this month.',
    top ? `Cutting ${top[0]} by 10% would save ${inr(top[1] / 10)}.` : 'Set budgets to stay on track.']
  const months = history.slice(-Math.max(range, 3)), peak = Math.max(1, ...months.flatMap(h => [sum(h.rows, 'income'), sum(h.rows, 'expense')]))
  let arc = 0
  const prev = history.length > 1 ? history[history.length - 2].rows : []
  const change = (now, kind) => {
    const before = kind ? sum(prev, kind) : sum(prev, 'income') - sum(prev, 'expense')
    return before ? `${now >= before ? '↑' : '↓'} ${Math.abs(Math.round((now - before) / Math.abs(before) * 100))}% vs last month` : 'No data for last month'
  }
  const budgetTotal = Object.values(budgets).reduce((a, b) => a + b, 0)
  const budgetUsed = Object.keys(budgets).reduce((a, c) => a + (spent[c] || 0), 0)
  const used = budgetTotal ? Math.round(budgetUsed / budgetTotal * 100) : 0
  const alerts = !notify ? [] : Object.keys(budgets).filter(c => (spent[c] || 0) > budgets[c])
  const running = { income: 0, expense: 0 }
  const [yy, mm] = month.split('-').map(Number)
  const lastDay = Math.max(month === today().slice(0, 7) ? +today().slice(8) : new Date(yy, mm, 0).getDate(), ...rows.map(r => +r.spent_on.slice(8)))
  const points = range === 1
    ? (rows.length ? Array.from({ length: lastDay }, (_, i) => {
      const day = rows.filter(r => +r.spent_on.slice(8) === i + 1)
      running.income += sum(day, 'income'); running.expense += sum(day, 'expense')
      return { label: `${i + 1}/${mm}`, ...running }
    }) : [])
    : history.slice(-range).map(h => ({ label: new Date(h.key + '-01T00:00').toLocaleDateString('en-IN', { month: 'short' }), income: sum(h.rows, 'income'), expense: sum(h.rows, 'expense') }))

  const openNew = () => { setError(''); setForm({ kind: 'expense', category: 'Food', amount: '', note: '', spent_on: today() }) }
  const set = e => setForm({ ...form, [e.target.name]: e.target.value,
    ...(e.target.name === 'kind' && { category: categories[e.target.value][0] }) })
  const save = async e => {
    e.preventDefault()
    const ok = await run(() => api('/transactions' + (form.id ? '/' + form.id : ''), form.id ? 'PUT' : 'POST', form))
    if (ok) { setMonth(form.spent_on.slice(0, 7)); setForm(null) }
  }
  const exportCsv = () => {
    const cell = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
    const csv = [['date', 'type', 'category', 'amount', 'note'],
      ...rows.map(r => [r.spent_on, r.kind, r.category, r.amount, r.note])].map(l => l.map(cell).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `paisa-${month}.csv`; a.click()
  }
  const list = page === 'overview' ? rows.slice(0, 5) : rows.filter(r =>
    (type === 'all' || r.kind === type) && (r.category + ' ' + r.note).toLowerCase().includes(search.toLowerCase()))

  return <div className={'shell ' + theme}>
    <nav>
      <h1><span className="logo"><Icon n="logo" /></span><span>Paisa<small>Finance Tracker</small></span></h1>
      {PAGES.filter(p => p !== 'profile').map(p => <a key={p} href={'#' + p} aria-current={page === p ? 'page' : undefined}><Icon n={p} />{label(p)}</a>)}
      <button className="theme" onClick={toggle}><Icon n={theme === 'dark' ? 'sun' : 'moon'} />{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
      <button className="theme exit" onClick={logout}><Icon n="logout" />Logout</button>
    </nav>
    <main className={'app page-' + page}>
      <header>
        {page === 'overview' ? <div className="title"><h2>Welcome back, <em>{name.split(' ')[0]}</em>!</h2><small>Track. Plan. Achieve.</small></div> : <div className="title"><h2><Icon n={page} />{label(page)}</h2><small>{SUB[page]}</small></div>}
        <a className="bell" href="#budgets" title={alerts.length ? 'Over budget: ' + alerts.join(', ') : 'No budget alerts'}><Icon n="bell" />{alerts.length > 0 && <b>{alerts.length}</b>}</a>
        {!['profile', 'goals', 'emergency'].includes(page) && <input type="month" aria-label="Month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} />}
        <div className="account">
          <button className="avatar" aria-label="Account menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{name[0].toUpperCase()}</button>
          {menu && <div className="menu"><strong>{name}</strong>
            <a href="#profile" onClick={() => setMenu(false)}><Icon n="profile" />My profile</a>
            <button onClick={toggle}><Icon n={theme === 'dark' ? 'sun' : 'moon'} />{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
            <button onClick={logout}><Icon n="logout" />Log out</button></div>}
        </div>
      </header>
      {error && !form && <p className="error" role="alert">{error}</p>}
      {(page === 'goals' || page === 'emergency') && <Goals key={page} kind={page === 'goals' ? 'goal' : 'emergency'} monthly={expense} />}
      {page === 'settings' && <div className="grid">
        {[['profile', 'Profile settings', 'Update your name', 'Edit', () => { location.hash = 'profile' }],
          [theme === 'dark' ? 'moon' : 'sun', 'Preferences', 'Theme: ' + theme, 'Switch', toggle],
          ['bell', 'Notifications', 'Budget alerts are ' + (notify ? 'on' : 'off'), notify ? 'Turn off' : 'Turn on', () => { localStorage.alerts = notify ? 'off' : 'on'; setNotify(!notify) }],
          ['lock', 'Security', 'Change your password', 'Manage', () => { location.hash = 'profile' }],
          ['list', 'Data and backup', 'CSV for the selected month', 'Export', exportCsv]].map(([icon, title, text, action, go]) =>
          <section className="card item" key={title}><span className="badge"><Icon n={icon} /></span><div><strong>{title}</strong><small>{text}</small></div><button onClick={go}>{action}</button></section>)}
        <details className="card"><summary>Help and support</summary><p>Add income and expenses under Transactions. Set limits under Budgets. A limit of 0 removes a budget. Money added to a goal is tracked separately from transactions.</p></details>
      </div>}
      {page === 'profile' && <Profile onLogout={logout} onName={n => { localStorage.name = n; setName(n) }} />}
      {page === 'overview' && <section className="stats">
        {[['wallet', 'green', 'Total income', inr(income), change(income, 'income')], ['card', 'red', 'Total expenses', inr(expense), change(expense, 'expense')],
          ['piggy', 'blue', 'Savings', inr(income - expense), change(income - expense)],
          ['target', 'purple', 'Monthly budget', inr(budgetTotal), budgetTotal ? used + '% used' : 'Set a budget']].map(([icon, color, label, value, note]) =>
          <div className={'card stat ' + color} key={label}><span className="badge"><Icon n={icon} /></span><div><small>{label}</small><strong>{value}</strong><small>{note}</small>
            {color === 'purple' && <div className="bar"><i style={{ width: Math.min(used, 100) + '%' }} /></div>}</div></div>)}
      </section>}
      {(page === 'overview' || page === 'analytics') && <>
        <section className="card chartcard">
          <div className="row between"><h3><Icon n="analytics" />Spending overview</h3><div className="ranges">{[1, 3, 6, 12].map(n =>
            <button key={n} aria-pressed={range === n} onClick={() => setRange(n)}>{n === 12 ? '1Y' : n + 'M'}</button>)}</div></div>
          <small className="legend"><i style={{ color: '#f5b942' }}>● Expenses</i> <i style={{ color: '#4aa8ff' }}>● Income</i>{range === 1 && ' (running total)'}</small>
          {points.length ? <Chart points={points} /> : <p>No transactions this month.</p>}
        </section>
        {page === 'overview' && <section className="card"><h3><Icon n="bolt" />Quick actions</h3><div className="actions">
          <button className="green" onClick={openNew}><Icon n="plus" />Add transaction</button>
          <button className="blue" onClick={() => { location.hash = 'analytics' }}><Icon n="analytics" />View analytics</button>
          <button className="purple" onClick={() => { location.hash = 'budgets' }}><Icon n="target" />Set budget</button>
          <button className="gold" onClick={() => { location.hash = 'goals' }}><Icon n="goals" />Set goal</button>
        </div></section>}
        <section className="card donutcard"><h3><Icon n="pie" />Spending by category</h3>
          {!expense ? <p>No spending this month.</p> : <div className="split">
            <svg viewBox="0 0 42 42" className="donut" role="img" aria-label="Spending by category">
              {split.map(([c, v], i) => {
                const pct = v / expense * 100, at = offset; offset += pct
                return <circle key={c} cx="21" cy="21" r="15.915" stroke={COLORS[i % 9]} strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={25 - at} />
              })}
              <text x="21" y="21">{'₹' + new Intl.NumberFormat('en-IN', { notation: 'compact' }).format(expense)}</text><text x="21" y="25" className="sub">Spent</text>
            </svg>
            <ul>{split.map(([c, v], i) => <li key={c}><b style={{ background: COLORS[i % 9] }} />{c}<span>{Math.round(v / expense * 100)}%</span></li>)}</ul>
          </div>}
        </section>
      </>}
      {page === 'analytics' && <div className="grid">
        <section className="card"><h3><Icon n="analytics" />Monthly summary</h3><div className="bars">{months.map(h => <div key={h.key}>
          <span>{['income', 'expense'].map(k => <i key={k} className={k} style={{ height: sum(h.rows, k) / peak * 100 + '%' }} title={`${k}: ${inr(sum(h.rows, k))}`} />)}</span>
          <small>{new Date(h.key + '-01T00:00').toLocaleDateString('en-IN', { month: 'short' })}</small></div>)}</div></section>
        <section className="card"><h3><Icon n="bolt" />Insights</h3>{insights.map(t => <p key={t}>✅ {t}</p>)}</section>
      </div>}
      {page === 'budgets' && <>
        <form className="card row" onSubmit={async e => { e.preventDefault(); const f = e.target; if (await run(() => api('/budgets', 'PUT', Object.fromEntries(new FormData(f))))) f.reset() }}>
          <select name="category" aria-label="Category">{categories.expense.map(c => <option key={c}>{c}</option>)}</select>
          <input name="amount" type="number" min="0" step="0.01" placeholder="Monthly limit (0 removes)" required />
          <button className="iconbtn"><Icon n="plus" />New budget</button>
        </form>
        <h3>Active budgets</h3>
        <div className="grid">{Object.entries(budgets).map(([c, limit], n) => {
          const amount = spent[c] || 0, tone = amount > limit ? 'red' : ['gold', 'blue', 'purple', 'green'][n % 4]
          return <div key={c} className={'card stat ' + tone}><span className="badge">{EMOJI[c]}</span><div><strong>{c}</strong><small>{inr(amount)} / {inr(limit)}</small>
            <div className="bar"><i style={{ width: Math.min(amount / limit * 100, 100) + '%' }} /></div><small>{Math.round(amount / limit * 100)}% used{amount > limit && ', over budget'}</small></div></div>
        })}</div>
        <div className="grid">
          <section className="card"><h3><Icon n="pie" />Budget overview</h3>{!budgetTotal ? <p>No budgets yet.</p> : <div className="split">
            <svg viewBox="0 0 42 42" className="donut" role="img" aria-label="Budget limits by category">{Object.entries(budgets).map(([c, v], i) => {
              const pct = v / budgetTotal * 100, at = arc; arc += pct
              return <circle key={c} cx="21" cy="21" r="15.915" stroke={COLORS[i % 9]} strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={25 - at} />
            })}<text x="21" y="23">{inr(budgetTotal).replace('.00', '')}</text></svg>
            <ul>{Object.entries(budgets).map(([c, v], i) => <li key={c}><b style={{ background: COLORS[i % 9] }} />{c}<span>{Math.round(v / budgetTotal * 100)}%</span></li>)}</ul></div>}</section>
          <section className="card"><h3><Icon n="piggy" />Tips</h3><p>{!budgetTotal ? 'Set your first budget to get started.' : used <= 100 ? 'You are within your total budget this month.' : 'You have crossed your total budget. Review your biggest category.'}</p></section>
        </div>
      </>}
      {page === 'transactions' && <>
        <div className="row"><button className="push" onClick={openNew}><Icon n="plus" />Add transaction</button></div>
        <section className="stats">{tiles.map(([i, c, l, v]) => <div className={'card stat ' + c} key={l}><span className="badge"><Icon n={i} /></span><div><small>{l}</small><strong>{inr(v)}</strong></div></div>)}</section>
      </>}
      {(page === 'overview' || page === 'transactions') && <section className="card recent">
        <div className="row between"><h3><Icon n="list" />{page === 'overview' ? 'Recent transactions' : 'All transactions'}</h3>
          {page === 'overview' ? <a href="#transactions">View all</a> : <button className="link" onClick={exportCsv} disabled={!rows.length}>Export CSV</button>}</div>
        {page === 'transactions' && <div className="row">
          <input type="search" placeholder="Search category or note" aria-label="Search" value={search} onChange={e => setSearch(e.target.value)} />
          <select aria-label="Filter by type" value={type} onChange={e => setType(e.target.value)}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expense</option></select></div>}
        {page === 'overview' ? list.map(r => <div className="item line" key={r.id}>
          <span className="badge">{EMOJI[r.category]}</span><div><strong>{r.category}</strong><small>{r.spent_on}</small></div>
          <b className={r.kind === 'income' ? 'in' : 'out'}>{r.kind === 'income' ? '+' : '−'}{inr(r.amount)}</b></div>)
          : <div className="scroll"><table><thead><tr>{['Date', 'Type', 'Category', 'Description', 'Amount', 'Actions'].map(h => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{list.slice((current - 1) * 8, current * 8).map(r => <tr key={r.id}>
              <td>{r.spent_on}</td><td><span className={'pill ' + r.kind}>{r.kind}</span></td><td>{r.category}</td><td>{r.note || '-'}</td>
              <td className={r.kind === 'income' ? 'in' : 'out'}>{r.kind === 'income' ? '+' : '−'}{inr(r.amount)}</td>
              <td><button className="link" title="Edit" aria-label="Edit" onClick={() => { setError(''); setForm({ ...r }) }}><Icon n="edit" /></button>
                <button className="link" title="Delete" aria-label="Delete" onClick={() => confirm('Delete this entry?') && run(() => api('/transactions/' + r.id, 'DELETE'))}><Icon n="trash" /></button></td>
            </tr>)}</tbody></table></div>}
        {!list.length && <p>No transactions to show.</p>}
        {page === 'transactions' && pages > 1 && <div className="ranges">{Array.from({ length: pages }, (_, i) => <button key={i} aria-pressed={current === i + 1} onClick={() => setPageNo(i + 1)}>{i + 1}</button>)}</div>}
      </section>}
            {form && <div className="overlay" onKeyDown={e => e.key === 'Escape' && setForm(null)}>
        <form className="card" onSubmit={save} role="dialog" aria-modal="true" aria-label="Transaction">
          <h3>{form.id ? 'Edit transaction' : 'New transaction'}</h3>
          {error && <p className="error" role="alert">{error}</p>}
          <input name="amount" type="number" step="0.01" min="0.01" placeholder="Amount (₹)" required autoFocus value={form.amount} onChange={set} />
          <select name="kind" aria-label="Type" value={form.kind} onChange={set}><option value="expense">Expense</option><option value="income">Income</option></select>
          <select name="category" aria-label="Category" value={form.category} onChange={set}>{categories[form.kind].map(c => <option key={c}>{c}</option>)}</select>
          <input name="spent_on" type="date" aria-label="Date" required value={form.spent_on} onChange={set} />
          <input name="note" placeholder="Note (optional)" maxLength="200" value={form.note} onChange={set} />
          <button>Save</button><button type="button" className="link" onClick={() => setForm(null)}>Cancel</button>
        </form></div>}
    </main>
  </div>
}

export default function App() {
  const [authed, setAuthed] = useState(!!localStorage.token)
  return authed ? <Dashboard onLogout={() => { localStorage.clear(); location.hash = ''; setAuthed(false) }} /> : <Auth onLogin={() => setAuthed(true)} />
}
