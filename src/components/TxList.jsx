import { fmtDate, fmtMoney, fmtMonthKey, monthKey } from '../lib/format.js'
import { sum, giverName } from '../lib/stats.js'

/** Λίστα κινήσεων ομαδοποιημένη ανά μήνα. */
export default function TxList({ transactions, children, categories, givers = [], onEdit, showChild = true, empty = 'Δεν υπάρχουν καταχωρήσεις.' }) {
  if (!transactions.length) return <p className="muted center pad">{empty}</p>

  const groups = []
  for (const t of transactions) {
    const k = monthKey(t.spent_on)
    if (!groups.length || groups[groups.length - 1].key !== k) groups.push({ key: k, items: [] })
    groups[groups.length - 1].items.push(t)
  }

  return (
    <div className="tx-list">
      {groups.map((g) => (
        <section key={g.key}>
          <h3 className="month-head">
            <span>{fmtMonthKey(g.key, true)}</span>
            <span>{fmtMoney(sum(g.items))}</span>
          </h3>
          <ul>
            {g.items.map((t) => {
              const ci = children.findIndex((c) => c.id === t.child_id)
              const child = children[ci]
              const cat = categories.find((c) => c.id === t.category_id)
              const Tag = onEdit ? 'button' : 'div'
              return (
                <li key={t.id}>
                  <Tag className="tx" onClick={onEdit ? () => onEdit(t) : undefined} type={onEdit ? 'button' : undefined}>
                    <span className="tx-icon" aria-hidden>{cat?.icon || '❔'}</span>
                    <span className="tx-main">
                      <span className="tx-title">
                        {showChild && child && (
                          <span className="chip" style={{ '--c': `var(--series-${(ci % 8) + 1})` }}>
                            {child.name}
                          </span>
                        )}
                        {t.note || cat?.name || 'Χωρίς σημείωση'}
                      </span>
                      <span className="tx-sub">
                        {fmtDate(t.spent_on)}
                        {cat ? ` · ${cat.name}` : ''}
                        {givers.length > 0 && ` · από ${giverName(t, givers)}`}
                      </span>
                    </span>
                    <span className="tx-amount">{fmtMoney(t.amount)}</span>
                  </Tag>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
