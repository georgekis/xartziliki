// Υπολογισμοί για τις αναφορές.
import { toISO } from './dates.js'
import { monthKey, currentMonthKey } from './format.js'

export const PERIODS = [
  { id: 'month', label: 'Αυτός ο μήνας' },
  { id: 'prev', label: 'Προηγούμενος μήνας' },
  { id: '3m', label: 'Τελευταίοι 3 μήνες' },
  { id: '12m', label: 'Τελευταίοι 12 μήνες' },
  { id: 'year', label: 'Φέτος' },
  { id: 'all', label: 'Όλα' },
  { id: 'custom', label: 'Από – έως…' },
]

/** Επιστρέφει { from, to } (ISO, συμπεριλαμβάνονται) για μια προκαθορισμένη περίοδο. */
export function periodRange(id, today = new Date(), custom = {}) {
  const y = today.getFullYear()
  const m = today.getMonth()
  const end = toISO(today)
  switch (id) {
    case 'month':
      return { from: toISO(new Date(y, m, 1)), to: end }
    case 'prev':
      return { from: toISO(new Date(y, m - 1, 1)), to: toISO(new Date(y, m, 0)) }
    case '3m':
      return { from: toISO(new Date(y, m - 2, 1)), to: end }
    case '12m':
      return { from: toISO(new Date(y, m - 11, 1)), to: end }
    case 'year':
      return { from: `${y}-01-01`, to: end }
    case 'custom':
      return { from: custom.from || '0000-01-01', to: custom.to || '9999-12-31' }
    default:
      return { from: '0000-01-01', to: '9999-12-31' }
  }
}

export function filterTx(txs, { from, to, childId, categoryId } = {}) {
  return txs.filter(
    (t) =>
      (!from || t.spent_on >= from) &&
      (!to || t.spent_on <= to) &&
      (!childId || t.child_id === childId) &&
      (!categoryId || (categoryId === 'none' ? !t.category_id : t.category_id === categoryId)),
  )
}

export const sum = (txs) => Math.round(txs.reduce((s, t) => s + Number(t.amount), 0) * 100) / 100

export function spentThisMonth(txs, childId, today = new Date()) {
  const key = currentMonthKey(today)
  return sum(txs.filter((t) => t.child_id === childId && monthKey(t.spent_on) === key))
}

/** Σύνολα ανά κατηγορία, ταξινομημένα από το μεγαλύτερο. */
export function byCategory(txs, categories) {
  const map = new Map()
  for (const t of txs) {
    const k = t.category_id || 'none'
    map.set(k, (map.get(k) || 0) + Number(t.amount))
  }
  return [...map.entries()]
    .map(([id, total]) => {
      const c = categories.find((x) => x.id === id)
      return { id, name: c ? `${c.icon} ${c.name}` : '❔ Χωρίς κατηγορία', total: Math.round(total * 100) / 100 }
    })
    .sort((a, b) => b.total - a.total)
}

/** Μήνες από → έως (συνεχόμενοι, και όσοι δεν έχουν κινήσεις), με σύνολο ανά παιδί. */
export function byMonth(txs, children, from, to) {
  if (!txs.length) return []
  const dates = txs.map((t) => t.spent_on).sort()
  const start = from && from > '0001' ? from : dates[0]
  const end = to && to < '9999' ? to : dates[dates.length - 1]
  const keys = []
  let [y, m] = start.slice(0, 7).split('-').map(Number)
  const endKey = end.slice(0, 7)
  for (let guard = 0; guard < 240; guard++) {
    const k = `${y}-${String(m).padStart(2, '0')}`
    keys.push(k)
    if (k >= endKey) break
    m++
    if (m > 12) { m = 1; y++ }
  }
  return keys.map((k) => {
    const row = { month: k }
    for (const c of children) {
      row[c.id] = sum(txs.filter((t) => t.child_id === c.id && monthKey(t.spent_on) === k))
    }
    return row
  })
}

/** Το όνομα αυτού που έδωσε τα χρήματα (ή, για παλιές καταχωρήσεις, αυτού που τις έγραψε). */
export function giverName(t, givers = []) {
  const g = givers.find((x) => x.id === t.giver_id) || givers.find((x) => x.email && x.email === t.given_by)
  if (g) return g.name
  return t.given_by ? t.given_by.split('@')[0] : '—'
}

export function byGiver(txs, givers = []) {
  const map = new Map()
  for (const t of txs) {
    const g = giverName(t, givers)
    const cur = map.get(g) || { giver: g, total: 0, count: 0 }
    cur.total += Number(t.amount)
    cur.count++
    map.set(g, cur)
  }
  return [...map.values()].map((r) => ({ ...r, total: Math.round(r.total * 100) / 100 })).sort((a, b) => b.total - a.total)
}

export function toCSV(txs, children, categories, givers = []) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['Ημερομηνία', 'Παιδί', 'Ποσό', 'Κατηγορία', 'Σημείωση', 'Από']
  const rows = txs.map((t) => [
    t.spent_on,
    children.find((c) => c.id === t.child_id)?.name,
    String(t.amount).replace('.', ','),
    categories.find((c) => c.id === t.category_id)?.name || '',
    t.note,
    giverName(t, givers),
  ])
  // BOM ώστε το Excel να διαβάζει σωστά τα ελληνικά. «;» για ελληνικές ρυθμίσεις Excel.
  return '﻿' + [head, ...rows].map((r) => r.map(esc).join(';')).join('\r\n')
}
