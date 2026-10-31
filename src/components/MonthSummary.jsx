import { fmtMoney, fmtMonthKey, currentMonthKey } from '../lib/format.js'
import { spentThisMonth } from '../lib/stats.js'

/** Κάρτα «αυτόν τον μήνα» για ένα παιδί, με το μηνιαίο όριο. */
export function ChildMonthCard({ child, index, transactions, big = false }) {
  const spent = spentThisMonth(transactions, child.id)
  const limit = child.monthly_limit == null ? null : Number(child.monthly_limit)
  const remaining = limit == null ? null : Math.round((limit - spent) * 100) / 100
  const pct = limit ? Math.min(100, (spent / limit) * 100) : 0
  const state = limit == null ? '' : remaining < 0 ? 'over' : pct >= 80 ? 'near' : 'ok'

  return (
    <div className={`card child-card ${big ? 'big' : ''}`} style={{ '--c': `var(--series-${(index % 8) + 1})` }}>
      <div className="child-head">
        <span className="dot" aria-hidden />
        <strong>{child.name}</strong>
        <span className="muted">{fmtMonthKey(currentMonthKey(), true)}</span>
      </div>
      <div className="child-figure">{fmtMoney(spent)}</div>
      {limit == null ? (
        <p className="muted small">Χωρίς μηνιαίο όριο</p>
      ) : (
        <>
          <div className={`meter ${state}`} role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={spent} aria-label={`${child.name}: ${fmtMoney(spent)} από ${fmtMoney(limit)}`}>
            <span style={{ width: `${pct}%` }} />
          </div>
          <p className="small">
            {remaining >= 0 ? (
              <>
                {state === 'near' && <span aria-hidden>⚠️ </span>}
                Μένουν <strong>{fmtMoney(remaining)}</strong> από {fmtMoney(limit)}
              </>
            ) : (
              <span className="over-text">
                <span aria-hidden>⛔ </span>Ξεπέρασε το όριο κατά <strong>{fmtMoney(-remaining)}</strong> (όριο {fmtMoney(limit)})
              </span>
            )}
          </p>
        </>
      )}
    </div>
  )
}
