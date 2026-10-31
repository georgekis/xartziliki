const money = new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' })

export const fmtMoney = (n) => money.format(Number(n) || 0)

export function fmtDate(iso) {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

const MONTHS = ['Ιαν', 'Φεβ', 'Μάρ', 'Απρ', 'Μάι', 'Ιούν', 'Ιούλ', 'Αύγ', 'Σεπ', 'Οκτ', 'Νοέ', 'Δεκ']
const MONTHS_LONG = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος']

/** '2026-10' → 'Οκτ 26' */
export function fmtMonthKey(key, long = false) {
  const [y, m] = key.split('-')
  return long ? `${MONTHS_LONG[+m - 1]} ${y}` : `${MONTHS[+m - 1]} ${y.slice(2)}`
}

export const monthKey = (iso) => iso.slice(0, 7)

export function currentMonthKey(today = new Date()) {
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
}
