import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PERIODS, periodRange, filterTx, sum, byCategory, byMonth, byGiver, toCSV } from '../lib/stats.js'
import { fmtMoney, fmtMonthKey, fmtDate } from '../lib/format.js'
import TxList from './TxList.jsx'

const seriesVar = (i) => `var(--series-${(i % 8) + 1})`

const tooltipProps = {
  contentStyle: { background: 'var(--surface-raised)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' },
  labelStyle: { color: 'var(--text-secondary)' },
  itemStyle: { color: 'var(--text-primary)' },
  cursor: { fill: 'var(--hover-wash)' },
}

export default function Reports({ transactions, children, categories, onEdit }) {
  const [period, setPeriod] = useState('month')
  const [custom, setCustom] = useState({ from: '', to: '' })
  const [childId, setChildId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [showList, setShowList] = useState(false)

  const range = periodRange(period, new Date(), custom)
  const txs = useMemo(
    () => filterTx(transactions, { ...range, childId, categoryId }),
    [transactions, range.from, range.to, childId, categoryId],
  )
  const total = sum(txs)
  const cats = byCategory(txs, categories)
  const shownChildren = childId ? children.filter((c) => c.id === childId) : children
  const months = byMonth(txs, shownChildren, period === 'all' ? null : range.from, period === 'all' ? null : range.to)
  const givers = byGiver(txs)
  const childIdx = children.findIndex((c) => c.id === childId)
  const catColor = childId ? seriesVar(childIdx) : 'var(--bar-neutral)'

  function exportCSV() {
    const blob = new Blob([toCSV(txs, children, categories)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `xartziliki_${range.from > '0001' ? range.from : 'arxi'}_${range.to < '9999' ? range.to : 'simera'}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const memberName = (email) => email?.split('@')[0] || '—'

  return (
    <div className="reports">
      <div className="filters">
        <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Περίοδος">
          {PERIODS.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>
        <select value={childId} onChange={(e) => setChildId(e.target.value)} aria-label="Παιδί">
          <option value="">Όλα τα παιδιά</option>
          {children.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Κατηγορία">
          <option value="">Όλες οι κατηγορίες</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
          ))}
          <option value="none">❔ Χωρίς κατηγορία</option>
        </select>
        {period === 'custom' && (
          <div className="custom-range">
            <input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} aria-label="Από" />
            <span>–</span>
            <input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} aria-label="Έως" />
          </div>
        )}
      </div>

      <p className="muted small range-label">
        {range.from > '0001' ? fmtDate(range.from) : 'Από την αρχή'} – {range.to < '9999' ? fmtDate(range.to) : 'σήμερα'}
      </p>

      <div className="kpis">
        <div className="card kpi">
          <span className="muted small">Σύνολο</span>
          <strong className="hero">{fmtMoney(total)}</strong>
        </div>
        <div className="card kpi">
          <span className="muted small">Καταχωρήσεις</span>
          <strong>{txs.length}</strong>
        </div>
        <div className="card kpi">
          <span className="muted small">Μέσο ποσό</span>
          <strong>{fmtMoney(txs.length ? total / txs.length : 0)}</strong>
        </div>
        {!childId &&
          children.map((c, i) => (
            <div className="card kpi" key={c.id}>
              <span className="muted small">
                <span className="dot" style={{ '--c': seriesVar(i) }} aria-hidden /> {c.name}
              </span>
              <strong>{fmtMoney(sum(txs.filter((t) => t.child_id === c.id)))}</strong>
            </div>
          ))}
      </div>

      {txs.length === 0 ? (
        <p className="card muted center pad">Δεν υπάρχουν καταχωρήσεις για αυτά τα φίλτρα.</p>
      ) : (
        <>
          <section className="card chart-card">
            <h3>Πού πάνε τα χρήματα</h3>
            <ResponsiveContainer width="100%" height={Math.max(120, cats.length * 38 + 20)}>
              <BarChart data={cats} layout="vertical" margin={{ top: 4, right: 64, bottom: 4, left: 4 }} barCategoryGap={6}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={150} tickLine={false} axisLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 13 }} />
                <Tooltip {...tooltipProps} formatter={(v) => [fmtMoney(v), 'Σύνολο']} />
                <Bar dataKey="total" fill={catColor} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                  <LabelList dataKey="total" position="right" formatter={(v) => fmtMoney(v)} style={{ fill: 'var(--text-primary)', fontSize: 12 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <details>
              <summary>Πίνακας</summary>
              <table>
                <tbody>
                  {cats.map((c) => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td className="num">{fmtMoney(c.total)}</td>
                      <td className="num muted">{Math.round((c.total / total) * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>

          {months.length > 1 && (
            <section className="card chart-card">
              <h3>Ανά μήνα</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={months} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--grid)" />
                  <XAxis dataKey="month" tickFormatter={(k) => fmtMonthKey(k)} tickLine={false} axisLine={{ stroke: 'var(--axis)' }} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                  <YAxis width={48} tickLine={false} axisLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} tickFormatter={(v) => `${v}€`} />
                  <Tooltip {...tooltipProps} labelFormatter={(k) => fmtMonthKey(k, true)} formatter={(v, name) => [fmtMoney(v), name]} />
                  {shownChildren.length > 1 && <Legend wrapperStyle={{ color: 'var(--text-secondary)', fontSize: 13 }} />}
                  {shownChildren.map((c, i) => {
                    const idx = children.findIndex((x) => x.id === c.id)
                    return (
                      <Bar
                        key={c.id}
                        dataKey={c.id}
                        name={c.name}
                        stackId="kids"
                        fill={seriesVar(idx)}
                        stroke="var(--surface-1)"
                        strokeWidth={2}
                        radius={i === shownChildren.length - 1 ? [4, 4, 0, 0] : 0}
                        maxBarSize={36}
                        isAnimationActive={false}
                      />
                    )
                  })}
                </BarChart>
              </ResponsiveContainer>
              <details>
                <summary>Πίνακας</summary>
                <table>
                  <thead>
                    <tr>
                      <th>Μήνας</th>
                      {shownChildren.map((c) => <th key={c.id} className="num">{c.name}</th>)}
                      <th className="num">Σύνολο</th>
                    </tr>
                  </thead>
                  <tbody>
                    {months.map((m) => (
                      <tr key={m.month}>
                        <td>{fmtMonthKey(m.month, true)}</td>
                        {shownChildren.map((c) => <td key={c.id} className="num">{fmtMoney(m[c.id])}</td>)}
                        <td className="num">{fmtMoney(shownChildren.reduce((s, c) => s + m[c.id], 0))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </section>
          )}

          {givers.length > 0 && (
            <section className="card">
              <h3>Ποιος τα έδωσε</h3>
              <table>
                <tbody>
                  {givers.map((g) => (
                    <tr key={g.giver}>
                      <td>{memberName(g.giver)}</td>
                      <td className="num muted">{g.count} φορές</td>
                      <td className="num">{fmtMoney(g.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <div className="actions wrap">
            <button className="btn" onClick={() => setShowList(!showList)}>
              {showList ? 'Απόκρυψη κινήσεων' : `Δείξε τις ${txs.length} κινήσεις`}
            </button>
            <button className="btn" onClick={exportCSV}>⬇ Εξαγωγή για Excel</button>
            <button className="btn" onClick={() => window.print()}>🖨 Εκτύπωση / PDF</button>
          </div>
          {showList && <TxList transactions={txs} children={children} categories={categories} onEdit={onEdit} />}
        </>
      )}
    </div>
  )
}
