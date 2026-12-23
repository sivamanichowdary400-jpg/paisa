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
  useEffect(() => { api('/profile').then(setUser).catch(e => setMsg({ error: e.message })) }, [])
  const send = (path, done) => async e => {
    e.preventDefault(); const form = e.target
    try {
      const res = await api(path, 'PUT', Object.fromEntries(new FormData(form)))
      setMsg({ ok: done })
      if (res.name) { setUser(res); onName(res.name) } else form.reset()
    } catch (err) { setMsg({ error: err.message }) }
  }
  return <>
    {msg.error && <p className="error" role="alert">{msg.error}</p>}
    {msg.ok && <p className="in" role="status">{msg.ok}</p>}
    {user && <div className="hero card"><b className="avatar big">{user.name[0].toUpperCase()}</b><div><h2>{user.name}</h2><small>{user.email}</small></div></div>}
    {user && <div className="grid">
      <form className="card" onSubmit={send('/profile', 'Name updated.')}>
        <h2>Personal information</h2>
        <label>Full name<input name="name" defaultValue={user.name} required maxLength="80" /></label>
        <label>Email<input value={user.email} readOnly /></label>
        <label>Member since<input value={user.joined} readOnly /></label>
        <button className="iconbtn"><Icon n="edit" />Save name</button>
      </form>
      <form className="card" onSubmit={send('/password', 'Password changed.')}>
        <h2>Change password</h2>
        <label>Current password<input name="current" type="password" autoComplete="current-password" required /></label>
        <label>New password<input name="new" type="password" autoComplete="new-password" required minLength="8" /></label>
        <button className="iconbtn"><Icon n="lock" />Change password</button>
      </form>
    </div>}
    <button className="card danger" onClick={onLogout}><Icon n="logout" />Log out</button>
  </>
}

const PAGES = ['overview', 'transactions', 'analytics', 'budgets', 'profile']
const currentPage = () => PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview'

const PATHS = {
  analytics: 'M5 20v-7M12 20V4M19 20V9', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
  moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  overview: 'M3 11l9-8 9 8M5 10v10h14V10', transactions: 'M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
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
  const [history, setHistory] = useState([])
  const toggle = () => { localStorage.theme = theme === 'dark' ? 'light' : 'dark'; setTheme(localStorage.theme) }
  useEffect(() => {
    let live = true
    const [y, m] = month.split('-').map(Number), n = Math.max(range, 2)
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
  const prev = history.length > 1 ? history[history.length - 2].rows : []
  const change = (now, kind) => {
    const before = kind ? sum(prev, kind) : sum(prev, 'income') - sum(prev, 'expense')
    return before ? `${now >= before ? '↑' : '↓'} ${Math.abs(Math.round((now - before) / Math.abs(before) * 100))}% vs last month` : 'No data for last month'
  }
  const budgetTotal = Object.values(budgets).reduce((a, b) => a + b, 0)
  const budgetUsed = Object.keys(budgets).reduce((a, c) => a + (spent[c] || 0), 0)
  const used = budgetTotal ? Math.round(budgetUsed / budgetTotal * 100) : 0
  const alerts = Object.keys(budgets).filter(c => (spent[c] || 0) > budgets[c])
  const running = { income: 0, expense: 0 }
  const points = range === 1
    ? [...new Set(rows.map(r => r.spent_on))].sort().map(d => {
      const day = rows.filter(r => r.spent_on === d)
      running.income += sum(day, 'income'); running.expense += sum(day, 'expense')
      return { label: d.slice(8) + '/' + d.slice(5, 7), ...running }
    })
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
      <h1><img src="/favicon.svg" alt="" />Paisa</h1>
      {PAGES.map(p => <a key={p} href={'#' + p} aria-current={page === p ? 'page' : undefined}><Icon n={p} />{p === 'overview' ? 'home' : p}</a>)}
      <button className="theme" onClick={toggle}><Icon n={theme === 'dark' ? 'sun' : 'moon'} />{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
    </nav>
    <main className={'app page-' + page}>
      <header>
        {page === 'overview' ? <div className="title"><h2>Welcome back, <em>{name.split(' ')[0]}</em>!</h2><small>Track. Plan. Achieve.</small></div> : <h2 className="title">{page}</h2>}
        <a className="bell" href="#budgets" title={alerts.length ? 'Over budget: ' + alerts.join(', ') : 'No budget alerts'}><Icon n="bell" />{alerts.length > 0 && <b>{alerts.length}</b>}</a>
        {page !== 'profile' && <input type="month" aria-label="Month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} />}
        <div className="account">
          <button className="avatar" aria-label="Account menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{name[0].toUpperCase()}</button>
          {menu && <div className="menu"><strong>{name}</strong>
            <a href="#profile" onClick={() => setMenu(false)}><Icon n="profile" />My profile</a>
            <button onClick={toggle}><Icon n={theme === 'dark' ? 'sun' : 'moon'} />{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
            <button onClick={logout}><Icon n="logout" />Log out</button></div>}
        </div>
      </header>
      {error && !form && <p className="error" role="alert">{error}</p>}
      {page === 'profile' && <Profile onLogout={logout} onName={n => { localStorage.name = n; setName(n) }} />}
      {page === 'overview' && <section className="stats">
        {[['wallet', 'green', 'Total income', inr(income), change(income, 'income')], ['up', 'red', 'Total expenses', inr(expense), change(expense, 'expense')],
          ['save', 'blue', 'Savings', inr(income - expense), change(income - expense)],
          ['target', 'purple', 'Monthly budget', inr(budgetTotal), budgetTotal ? used + '% used' : 'Set a budget']].map(([icon, color, label, value, note]) =>
          <div className={'card stat ' + color} key={label}><span className="badge"><Icon n={icon} /></span><div><small>{label}</small><strong>{value}</strong><small>{note}</small>
            {color === 'purple' && <div className="bar"><i style={{ width: Math.min(used, 100) + '%' }} /></div>}</div></div>)}
      </section>}
      {(page === 'overview' || page === 'analytics') && <>
        <section className="card chartcard">
          <div className="row between"><h3>Spending overview</h3><div className="ranges">{[1, 3, 6, 12].map(n =>
            <button key={n} aria-pressed={range === n} onClick={() => setRange(n)}>{n === 12 ? '1Y' : n + 'M'}</button>)}</div></div>
          <small className="legend"><i style={{ color: '#f5b942' }}>● Expenses</i> <i style={{ color: '#4aa8ff' }}>● Income</i>{range === 1 && ' (running total)'}</small>
          {points.length ? <Chart points={points} /> : <p>No transactions this month.</p>}
        </section>
        {page === 'overview' && <section className="card"><h3>Quick actions</h3><div className="actions">
          <button className="green" onClick={openNew}><Icon n="plus" />Add transaction</button>
          <button className="blue" onClick={() => { location.hash = 'analytics' }}><Icon n="analytics" />View analytics</button>
          <button className="purple" onClick={() => { location.hash = 'budgets' }}><Icon n="target" />Set budget</button>
          <button className="gold" onClick={() => { location.hash = 'profile' }}><Icon n="profile" />Edit profile</button>
        </div></section>}
        <section className="card donutcard"><h3>Spending by category</h3>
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
      {page === 'budgets' && <>
        <form className="card row" onSubmit={async e => { e.preventDefault(); const f = e.target; if (await run(() => api('/budgets', 'PUT', Object.fromEntries(new FormData(f))))) f.reset() }}>
          <select name="category" aria-label="Category">{categories.expense.map(c => <option key={c}>{c}</option>)}</select>
          <input name="amount" type="number" min="0" step="0.01" placeholder="Monthly limit (0 removes)" required />
          <button>Set budget</button>
        </form>
        <div className="grid">{Object.entries(budgets).map(([c, limit]) => {
          const used = spent[c] || 0, over = used > limit
          return <div key={c} className={over ? 'card over' : 'card'}>
            <div className="item"><span className="badge">{EMOJI[c]}</span><div><strong>{c}</strong><small>{inr(used)} of {inr(limit)}</small></div><b>{Math.round(used / limit * 100)}%</b></div>
            <div className="bar"><i style={{ width: Math.min(used / limit * 100, 100) + '%' }} /></div>
            <small>{over ? `${inr(used - limit)} over budget` : `${inr(limit - used)} left`}</small></div>
        })}</div>
        {!Object.keys(budgets).length && <p>No budgets yet. Set a limit to start tracking.</p>}
      </>}
      {(page === 'overview' || page === 'transactions') && <section className="card recent">
        <div className="row between"><h3>{page === 'overview' ? 'Recent transactions' : 'All transactions'}</h3>
          {page === 'overview' ? <a href="#transactions">View all</a> : <button className="link" onClick={exportCsv} disabled={!rows.length}>Export CSV</button>}</div>
        {page === 'transactions' && <div className="row">
          <input type="search" placeholder="Search category or note" aria-label="Search" value={search} onChange={e => setSearch(e.target.value)} />
          <select aria-label="Filter by type" value={type} onChange={e => setType(e.target.value)}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expense</option></select></div>}
        {list.map(r => <div className="item line" key={r.id}>
          <span className="badge">{EMOJI[r.category]}</span>
          <div><strong>{r.category}</strong><small>{r.spent_on}{r.note && ' · ' + r.note}</small></div>
          <b className={r.kind === 'income' ? 'in' : 'out'}>{r.kind === 'income' ? '+' : '−'}{inr(r.amount)}</b>
          {page === 'transactions' && <span><button className="link" title="Edit" aria-label="Edit" onClick={() => { setError(''); setForm({ ...r }) }}><Icon n="edit" /></button>
            <button className="link" title="Delete" aria-label="Delete" onClick={() => confirm('Delete this entry?') && run(() => api('/transactions/' + r.id, 'DELETE'))}><Icon n="trash" /></button></span>}
        </div>)}
        {!list.length && <p>No transactions to show.</p>}
      </section>}
      {page === 'transactions' && <button className="fab" onClick={openNew}><Icon n="plus" />Add</button>}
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
