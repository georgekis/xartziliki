import { ChildMonthCard } from './MonthSummary.jsx'
import TxList from './TxList.jsx'
import { byCategory, filterTx, periodRange } from '../lib/stats.js'
import { fmtMoney } from '../lib/format.js'

/** Η οθόνη του παιδιού: μόνο ανάγνωση, μόνο τα δικά του. */
export default function ChildHome({ data, me, onLogout }) {
  const { children, categories, transactions, givers } = data
  const child = children.find((c) => c.id === me.child_id)
  if (!child) return <p className="card pad">Δεν βρέθηκαν στοιχεία.</p>
  const index = children.findIndex((c) => c.id === child.id)
  const mine = transactions.filter((t) => t.child_id === child.id)
  const month = filterTx(mine, periodRange('month'))
  const cats = byCategory(month, categories)

  return (
    <div className="child-home">
      <h2 className="greeting">Γεια σου {child.name} 👋</h2>
      <ChildMonthCard child={child} index={index} transactions={mine} big />

      {cats.length > 0 && (
        <section className="card">
          <h3>Αυτόν τον μήνα</h3>
          <table>
            <tbody>
              {cats.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td className="num">{fmtMoney(c.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <h3 className="section-title">Όλες οι κινήσεις</h3>
      <TxList transactions={mine} children={children} categories={categories} givers={givers} showChild={false} />

      <div className="center pad">
        <button className="btn" onClick={onLogout}>Αποσύνδεση</button>
      </div>
    </div>
  )
}
