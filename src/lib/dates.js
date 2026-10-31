// Αναγνώριση ημερομηνιών: «31/12/2025», «31 Δεκεμβρίου», «χθες», «την Παρασκευή»…
import { parseNumberAt } from './numbers.js'

const MONTHS = [
  ['ιανουαρ', 1], ['φεβρουαρ', 2], ['μαρτ', 3], ['απριλ', 4], ['μαι', 5],
  ['ιουν', 6], ['ιουλ', 7], ['αυγουστ', 8], ['σεπτεμβρ', 9], ['οκτωβρ', 10],
  ['νοεμβρ', 11], ['δεκεμβρ', 12],
]

const RELATIVE = {
  σημερα: 0,
  χθεσ: -1, εχθεσ: -1, χτεσ: -1, εχτεσ: -1,
  προχθεσ: -2, προχτεσ: -2, προχθεσινα: -2,
  αντιπροχθεσ: -3, αντιπροχτεσ: -3,
}

// getDay(): 0 = Κυριακή
const WEEKDAYS = {
  κυριακη: 0, δευτερα: 1, τριτη: 2, τεταρτη: 3, πεμπτη: 4, παρασκευη: 5, σαββατο: 6,
}

export function toISO(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function addDays(d, n) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  r.setDate(r.getDate() + n)
  return r
}

function monthOf(w) {
  if (!w) return null
  for (const [prefix, n] of MONTHS) if (w.startsWith(prefix)) return n
  return null
}

/** Φτιάχνει ημερομηνία· χωρίς έτος παίρνει το πιο πρόσφατο που δεν είναι στο μέλλον. */
function build(day, month, year, today) {
  let y = year
  if (y === undefined) {
    y = today.getFullYear()
    const candidate = new Date(y, month - 1, day)
    if (candidate > today) y -= 1
  } else if (y < 100) {
    y += 2000
  }
  const d = new Date(y, month - 1, day)
  if (d.getFullYear() !== y || d.getMonth() !== month - 1 || d.getDate() !== day) return null
  return d
}

/**
 * Ψάχνει ημερομηνία στις λέξεις.
 * Επιστρέφει { date: 'YYYY-MM-DD', indices: [...] } ή null.
 */
export function findDate(norms, today = new Date()) {
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate())

  for (let i = 0; i < norms.length; i++) {
    const t = norms[i]

    // 31/12/2025, 31/12, 31-12-2025, 31.12.2025
    let m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/) || t.match(/^(\d{1,2})[.-](\d{1,2})[.-](\d{2,4})$/)
    if (m) {
      const d = build(+m[1], +m[2], m[3] ? +m[3] : undefined, base)
      if (d) return { date: toISO(d), indices: [i] }
    }

    if (t in RELATIVE) return { date: toISO(addDays(base, RELATIVE[t])), indices: [i] }

    if (t in WEEKDAYS) {
      let diff = (base.getDay() - WEEKDAYS[t] + 7) % 7
      const indices = [i]
      const prev = norms[i - 1] === 'την' || norms[i - 1] === 'το' ? i - 2 : i - 1
      if (/^(περασμεν|προηγουμεν)/.test(norms[prev] || '')) {
        if (diff === 0) diff = 7
        for (let k = prev; k < i; k++) indices.push(k)
      }
      return { date: toISO(addDays(base, -diff)), indices }
    }

    // «πριν (από) 3 μέρες», «πριν μία εβδομάδα»
    if (t === 'πριν') {
      let j = i + 1
      if (norms[j] === 'απο') j++
      const n = parseNumberAt(norms, j)
      if (n) {
        const unit = norms[j + n.len] || ''
        const idx = Array.from({ length: j + n.len + 1 - i }, (_, k) => i + k)
        if (/^(μερ|ημερ)/.test(unit)) return { date: toISO(addDays(base, -n.value)), indices: idx }
        if (/^(εβδομαδ|βδομαδ)/.test(unit)) return { date: toISO(addDays(base, -7 * n.value)), indices: idx }
      }
    }

    // «31 Δεκεμβρίου (2025)», «πέντε Μαρτίου»
    const n = parseNumberAt(norms, i)
    if (n && Number.isInteger(n.value) && n.value >= 1 && n.value <= 31) {
      const j = i + n.len
      const month = monthOf(norms[j])
      if (month) {
        const yearTok = norms[j + 1]
        const year = /^\d{4}$/.test(yearTok || '') ? +yearTok : undefined
        const d = build(n.value, month, year, base)
        if (d) {
          const idx = Array.from({ length: n.len + 1 + (year ? 1 : 0) }, (_, k) => i + k)
          return { date: toISO(d), indices: idx }
        }
      }
      // «31 12 2025»
      if (/^\d{1,2}$/.test(t) && /^\d{1,2}$/.test(norms[i + 1] || '') && /^\d{4}$/.test(norms[i + 2] || '')) {
        const d = build(+t, +norms[i + 1], +norms[i + 2], base)
        if (d) return { date: toISO(d), indices: [i, i + 1, i + 2] }
      }
    }
  }
  return null
}
