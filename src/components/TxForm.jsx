import { useState } from 'react'
import { fmtMoney } from '../lib/format.js'

/**
 * Κάρτα επιβεβαίωσης/επεξεργασίας μιας καταχώρησης.
 * initial: { id?, child_id, amount, spent_on, category_id, note, transcript, suggestedCategoryId? }
 */
export default function TxForm({ initial, children, categories, givers = [], giverLabel, onAddGiver, onSave, onDelete, onCancel }) {
  const [tx, setTx] = useState({
    ...initial,
    amount: initial.amount == null ? '' : String(initial.amount).replace('.', ','),
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [newGiver, setNewGiver] = useState(null) // null = κλειστό, '' = ανοιχτό πεδίο

  async function addGiver() {
    const name = (newGiver || '').trim()
    if (!name) return
    try {
      const g = await onAddGiver(name)
      setTx({ ...tx, giver_id: g.id })
      setNewGiver(null)
    } catch (err) {
      setError(err.message)
    }
  }
  const set = (k) => (e) => setTx({ ...tx, [k]: e.target ? e.target.value : e })

  const amount = Number(String(tx.amount).replace(',', '.'))
  const missing = []
  if (!tx.child_id) missing.push('παιδί')
  if (!(amount > 0)) missing.push('ποσό')
  if (!tx.spent_on) missing.push('ημερομηνία')

  async function submit(e) {
    e.preventDefault()
    if (missing.length) return
    setBusy(true)
    setError('')
    try {
      await onSave({ ...tx, amount })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  async function remove() {
    if (!confirm('Να διαγραφεί αυτή η καταχώρηση;')) return
    setBusy(true)
    try {
      await onDelete(tx.id)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{tx.id ? 'Επεξεργασία' : 'Επιβεβαίωση καταχώρησης'}</h2>

        {tx.transcript && (
          <p className="transcript">
            <span aria-hidden>🎤</span> «{tx.transcript}»
          </p>
        )}

        <div className="field">
          <span className="label">Παιδί</span>
          <div className="segmented">
            {children.map((c, i) => (
              <button
                type="button"
                key={c.id}
                className={tx.child_id === c.id ? 'on' : ''}
                style={{ '--c': `var(--series-${(i % 8) + 1})` }}
                onClick={() => setTx({ ...tx, child_id: c.id })}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {giverLabel && (
          <p className="hint">
            Από: <strong>{giverLabel}</strong>
          </p>
        )}

        {givers.length > 0 && (
          <div className="field">
            <span className="label">Από ποιον</span>
            <div className="segmented givers">
              {givers.map((g) => (
                <button type="button" key={g.id} className={tx.giver_id === g.id ? 'on' : ''} onClick={() => setTx({ ...tx, giver_id: g.id })}>
                  {g.name}
                </button>
              ))}
              {onAddGiver && newGiver === null && (
                <button type="button" className="add" onClick={() => setNewGiver('')}>
                  + Άλλος
                </button>
              )}
            </div>
            {newGiver !== null && (
              <div className="type-command">
                <input
                  autoFocus
                  value={newGiver}
                  onChange={(e) => setNewGiver(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addGiver())}
                  placeholder="π.χ. Θείος Νίκος"
                />
                <button type="button" className="btn" onClick={addGiver} disabled={!newGiver.trim()}>
                  Προσθήκη
                </button>
              </div>
            )}
          </div>
        )}

        <div className="row2">
          <label className="field">
            <span className="label">Ποσό (€)</span>
            <input inputMode="decimal" value={tx.amount} onChange={set('amount')} placeholder="0,00" className={!(amount > 0) ? 'warn' : ''} />
          </label>
          <label className="field">
            <span className="label">Ημερομηνία</span>
            <input type="date" value={tx.spent_on} onChange={set('spent_on')} />
          </label>
        </div>

        <label className="field">
          <span className="label">Κατηγορία</span>
          <select value={tx.category_id || ''} onChange={set('category_id')} className={tx.category_id ? '' : 'warn'}>
            <option value="">— Διαλέξτε κατηγορία —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
          {!tx.category_id && tx.note && (
            <span className="hint small">Δεν βρέθηκε κατηγορία. Διαλέξτε μία και την επόμενη φορά η εφαρμογή θα τη θυμάται.</span>
          )}
        </label>

        <label className="field">
          <span className="label">Σημείωση</span>
          <textarea rows={2} value={tx.note || ''} onChange={set('note')} placeholder="Για τι τα ζήτησε;" />
        </label>

        {missing.length > 0 && <p className="hint warn-text">Λείπει: {missing.join(', ')}</p>}
        {error && <p className="error">{error}</p>}

        <div className="actions">
          {tx.id && onDelete && (
            <button type="button" className="btn danger ghost" onClick={remove} disabled={busy}>
              Διαγραφή
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onCancel} disabled={busy}>
            Άκυρο
          </button>
          <button type="submit" className="btn primary" disabled={busy || missing.length > 0}>
            ✔ Αποθήκευση{amount > 0 ? ` ${fmtMoney(amount)}` : ''}
          </button>
        </div>
      </form>
    </div>
  )
}
