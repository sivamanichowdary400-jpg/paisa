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

function CountUp({ value }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const from = shown, start = performance.now()
    let id
    const tick = now => {
      const p = Math.min((now - start) / 700, 1)
      setShown(from + (value - from) * (1 - (1 - p) ** 3))
      if (p < 1) id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [value])
  return inr(shown)
}

function Auth({ onLogin }) {
  const [isNew, setNew] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('')
    try {
      const s = await api(isNew ? '/register' : '/login', 'POST', Object.fromEntries(new FormData(e.target)))
      localStorage.token = s.token; localStorage.name = s.name; onLogin()
    } catch (err) { setError(err.message) }
    setBusy(false)
  }
  return <main className="auth">
    <div className="coins" aria-hidden="true">{[...Array(14)].map((_, i) =>
      <i key={i} style={{ left: `${i * 7 + 2}%`, animationDelay: `${(i * 5) % 9 * -0.8}s` }}>₹</i>)}</div>
    <form className="card" onSubmit={submit}>
      <h1>Paisa</h1>
      <p>{isNew ? 'Create your passbook.' : 'Know where every rupee went.'}</p>
      {isNew && <label>Name<input name="name" required maxLength="80" /></label>}
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" required minLength={isNew ? 8 : 1} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy}>{isNew ? 'Create account' : 'Log in'}</button>
      <button type="button" className="link" onClick={() => { setNew(!isNew); setError('') }}>
        {isNew ? 'I already have an account' : 'Create a new account'}</button>
    </form>
  </main>
}

function Dashboard({ onLogout }) {
  const [month, setMonth] = useState(today().slice(0, 7))
  const [data, setData] = useState({ transactions: [], budgets: {}, categories: { expense: [], income: [] } })
  const blank = { kind: 'expense', category: 'Food', amount: '', note: '', spent_on: today() }
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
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
    <header><h1>Paisa</h1><span>{localStorage.name}</span>
      <input type="month" aria-label="Month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} />
      <button className="link" onClick={onLogout}>Log out</button></header>
    {error && <p className="error" role="alert">{error}</p>}
    <section className="totals">
      <div className="balance"><small>Balance this month</small><strong><CountUp value={income - expense} /></strong></div>
      <div><small>Income</small><strong className="in"><CountUp value={income} /></strong></div>
      <div><small>Spent</small><strong className="out"><CountUp value={expense} /></strong></div>
    </section>
    <div className="grid">
      <form className="card" onSubmit={save}>
        <h2>{form.id ? 'Edit entry' : 'Add entry'}</h2>
        <select name="kind" aria-label="Type" value={form.kind} onChange={set}><option value="expense">Expense</option><option value="income">Income</option></select>
        <select name="category" aria-label="Category" value={form.category} onChange={set}>{categories[form.kind].map(c => <option key={c}>{c}</option>)}</select>
        <input name="amount" type="number" step="0.01" min="0.01" placeholder="Amount (₹)" required value={form.amount} onChange={set} />
        <input name="spent_on" type="date" aria-label="Date" required value={form.spent_on} onChange={set} />
        <input name="note" placeholder="Note (optional)" maxLength="200" value={form.note} onChange={set} />
        <button>{form.id ? 'Save changes' : 'Add entry'}</button>
        {form.id && <button type="button" className="link" onClick={() => setForm(blank)}>Cancel</button>}
      </form>
      <section className="card">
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
      </section>
      <section className="card">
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
      </section>
    </div>
    <section className="card">
      <div className="row between"><h2>Passbook</h2><button className="link" onClick={exportCsv} disabled={!rows.length}>Export CSV</button></div>
      <div className="scroll"><table><tbody>{rows.map(r => <tr key={r.id}>
        <td>{r.spent_on}</td><td>{r.category}<small>{r.note}</small></td>
        <td className={r.kind === 'income' ? 'in' : 'out'}>{r.kind === 'income' ? '+' : '−'}{inr(r.amount)}</td>
        <td><button className="link" onClick={() => { setForm({ ...r }); scrollTo({ top: 0, behavior: 'smooth' }) }}>Edit</button>
          <button className="link" onClick={() => confirm('Delete this entry?') && run(() => api('/transactions/' + r.id, 'DELETE'))}>Delete</button></td>
      </tr>)}</tbody></table></div>
      {!rows.length && <p>Nothing recorded for this month.</p>}
    </section>
  </main>
}

export default function App() {
  const [authed, setAuthed] = useState(!!localStorage.token)
  return authed ? <Dashboard onLogout={() => { localStorage.clear(); setAuthed(false) }} /> : <Auth onLogin={() => setAuthed(true)} />
}
