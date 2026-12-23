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
    {user && <div className="grid">
      <form className="card" onSubmit={send('/profile', 'Name updated.')}>
        <h2>Personal information</h2>
        <label>Full name<input name="name" defaultValue={user.name} required maxLength="80" /></label>
        <label>Email<input value={user.email} readOnly /></label>
        <label>Member since<input value={user.joined} readOnly /></label>
        <button>Save name</button>
      </form>
      <form className="card" onSubmit={send('/password', 'Password changed.')}>
        <h2>Change password</h2>
        <label>Current password<input name="current" type="password" autoComplete="current-password" required /></label>
        <label>New password<input name="new" type="password" autoComplete="new-password" required minLength="8" /></label>
        <button>Change password</button>
      </form>
    </div>}
    <button className="outline" onClick={onLogout}>Log out</button>
  </>
}

const PAGES = ['overview', 'transactions', 'budgets', 'profile']
const currentPage = () => PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview'

function Dashboard({ onLogout }) {
  const [month, setMonth] = useState(today().slice(0, 7))
  const [data, setData] = useState({ transactions: [], budgets: {}, categories: { expense: [], income: [] } })
  const blank = { kind: 'expense', category: 'Food', amount: '', note: '', spent_on: today() }
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [page, setPage] = useState(currentPage)
  const [name, setName] = useState(localStorage.name)
  useEffect(() => {
    const go = () => { setPage(currentPage()); setError('') }
    addEventListener('hashchange', go)
    return () => removeEventListener('hashchange', go)
  }, [])
  const logout = () => confirm('Log out of Paisa?') && onLogout()
  const load = () => api('/summary?month=' + month).then(setData).catch(e => setError(e.message))
  useEffect(() => { load() }, [month])
  const run = async (fn) => { try { setError(''); await fn(); await load() } catch (e) { setError(e.message) } }

  const { transactions: rows, budgets, categories } = data
  const total = kind => rows.filter(r => r.kind === kind).reduce((s, r) => s + r.amount, 0)
  const income = total('income'), expense = total('expense')
  const spent = {}
  rows.forEach(r => r.kind === 'expense' && (spent[r.category] = (spent[r.category] || 0) + r.amount))
  let offset = 0
  const set = e => setForm({ ...form, [e.target.name]: e.target.value,
    ...(e.target.name === 'kind' && { category: categories[e.target.value][0] }) })
  const save = e => {
    e.preventDefault()
    run(async () => {
      await api('/transactions' + (form.id ? '/' + form.id : ''), form.id ? 'PUT' : 'POST', form)
      setMonth(form.spent_on.slice(0, 7)); setForm(blank)
    })
  }
  const exportCsv = () => {
    const cell = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
    const csv = [['date', 'type', 'category', 'amount', 'note'],
      ...rows.map(r => [r.spent_on, r.kind, r.category, r.amount, r.note])].map(l => l.map(cell).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `paisa-${month}.csv`; a.click()
  }

  return <main className="app">
    <header><h1>Paisa</h1>
      <nav>{PAGES.map(p => <a key={p} href={'#' + p} aria-current={page === p ? 'page' : undefined}>{p}</a>)}</nav>
      <span>{name}</span><button className="outline" onClick={logout}>Log out</button></header>
    <div className="row between"><h2 className="title">{page}</h2>{page !== 'profile' &&
      <input type="month" aria-label="Month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} />}</div>
    {page === 'profile' && <Profile onLogout={logout} onName={n => { localStorage.name = n; setName(n) }} />}
    {error && <p className="error" role="alert">{error}</p>}
    {page === 'overview' && <section className="totals">
      <div className="balance"><small>Balance this month</small><strong>{inr(income - expense)}</strong></div>
      <div><small>Income</small><strong className="in">{inr(income)}</strong></div>
      <div><small>Spent</small><strong className="out">{inr(expense)}</strong></div>
    </section>}
    <div>
      {page === 'transactions' && <form className="card" onSubmit={save}>
        <h2>{form.id ? 'Edit entry' : 'Add entry'}</h2>
        <select name="kind" aria-label="Type" value={form.kind} onChange={set}><option value="expense">Expense</option><option value="income">Income</option></select>
        <select name="category" aria-label="Category" value={form.category} onChange={set}>{categories[form.kind].map(c => <option key={c}>{c}</option>)}</select>
        <input name="amount" type="number" step="0.01" min="0.01" placeholder="Amount (₹)" required value={form.amount} onChange={set} />
        <input name="spent_on" type="date" aria-label="Date" required value={form.spent_on} onChange={set} />
        <input name="note" placeholder="Note (optional)" maxLength="200" value={form.note} onChange={set} />
        <button>{form.id ? 'Save changes' : 'Add entry'}</button>
        {form.id && <button type="button" className="link" onClick={() => setForm(blank)}>Cancel</button>}
      </form>}
      {page === 'overview' && <section className="card">
        <h2>Where it went</h2>
        <svg viewBox="0 0 42 42" className="donut" role="img" aria-label="Spending by category">
          <circle cx="21" cy="21" r="15.915" stroke="#dde7e3" />
          {Object.entries(spent).map(([c, v], i) => {
            const pct = v / expense * 100, at = offset; offset += pct
            return <circle key={c} cx="21" cy="21" r="15.915" stroke={COLORS[i % 9]} strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={25 - at}><title>{c}: {inr(v)}</title></circle>
          })}
        </svg>
        <ul>{Object.entries(spent).map(([c, v], i) => <li key={c}><b style={{ background: COLORS[i % 9] }} />{c}<span>{inr(v)}</span></li>)}</ul>
        {!expense && <p>No spending yet. Add an expense to see the split.</p>}
      </section>}
      {page === 'budgets' && <section className="card">
        <h2>Monthly budgets</h2>
        <form className="row" onSubmit={e => { e.preventDefault(); const f = e.target; run(async () => { await api('/budgets', 'PUT', Object.fromEntries(new FormData(f))); f.reset() }) }}>
          <select name="category" aria-label="Budget category">{categories.expense.map(c => <option key={c}>{c}</option>)}</select>
          <input name="amount" type="number" min="0" step="0.01" placeholder="Limit, 0 removes" required />
          <button>Set</button>
        </form>
        {Object.entries(budgets).map(([c, limit]) => {
          const used = spent[c] || 0, over = used > limit
          return <div key={c} className={over ? 'budget over' : 'budget'}>
            <span>{c}</span><span>{inr(used)} of {inr(limit)}{over && ' (over)'}</span>
            <div className="bar"><i style={{ width: Math.min(used / limit * 100, 100) + '%' }} /></div></div>
        })}
      </section>}
    </div>
    {(page === 'overview' || page === 'transactions') && <section className="card">
      <div className="row between"><h2>{page === 'overview' ? 'Recent entries' : 'Passbook'}</h2><button className="link" onClick={exportCsv} disabled={!rows.length}>Export CSV</button></div>
      <div className="scroll"><table><tbody>{(page === 'overview' ? rows.slice(0, 5) : rows).map(r => <tr key={r.id}>
        <td>{r.spent_on}</td><td>{r.category}<small>{r.note}</small></td>
        <td className={r.kind === 'income' ? 'in' : 'out'}>{r.kind === 'income' ? '+' : '−'}{inr(r.amount)}</td>
        <td><button className="link" onClick={() => { setForm({ ...r }); location.hash = 'transactions'; scrollTo({ top: 0, behavior: 'smooth' }) }}>Edit</button>
          <button className="link" onClick={() => confirm('Delete this entry?') && run(() => api('/transactions/' + r.id, 'DELETE'))}>Delete</button></td>
      </tr>)}</tbody></table></div>
      {!rows.length && <p>Nothing recorded for this month.</p>}
    </section>}
  </main>
}

export default function App() {
  const [authed, setAuthed] = useState(!!localStorage.token)
  return authed ? <Dashboard onLogout={() => { localStorage.clear(); location.hash = ''; setAuthed(false) }} /> : <Auth onLogin={() => setAuthed(true)} />
}
