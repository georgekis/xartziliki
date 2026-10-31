// Μετατρέπει μια φωνητική φράση σε καταχώρηση.
//   «31/12/2025 Ελπίδα 3 ευρώ σημειώσεις μου είπε ότι τα θέλει για μαστίχες»
//   «εχθές Δημήτρης δύο ευρώ γιατί μπάλα»
import { normalize, tokenize, levenshtein } from './text.js'
import { parseNumberAt, billValue } from './numbers.js'
import { findDate, toISO } from './dates.js'
import { categorize, STOPWORDS } from './categorize.js'

const STRONG_MARKERS = new Set(['σημειωσεισ', 'σημειωση', 'σημειωσ', 'σχολιο', 'σχολια', 'γιατι', 'επειδη', 'αιτια', 'λογοσ'])
const WEAK_MARKERS = new Set(['για'])
const CURRENCY = new Set(['ευρω', 'ευρα', '€', 'ευρο', 'eur', 'euro', 'euros'])
const CENTS = new Set(['λεπτα', 'λεπτο', 'σεντσ'])

const stem = (w) => w.replace(/[σν]$/, '')

/** Βρίσκει το παιδί του οποίου το όνομα (σε οποιαδήποτε πτώση) αναφέρεται. */
export function findChild(norms, children, used = new Set()) {
  for (let i = 0; i < norms.length; i++) {
    if (used.has(i)) continue
    const t = stem(norms[i])
    for (const c of children) {
      const n = stem(normalize(c.name).split(/\s+/)[0])
      if (!n) continue
      if (t === n || (n.length >= 5 && t.length >= 4 && levenshtein(t, n) <= 1)) {
        return { childId: c.id, index: i }
      }
    }
  }
  return null
}

// «Πυρήνας» λέξης για να ταιριάζουν οι πτώσεις: Νίκος/Νίκου/Νίκο, γιαγιά/γιαγιάς.
const core = (w) => w.replace(/[σν]$/, '').replace(/(ου|[αεηιουω])$/, '')

/**
 * Βρίσκει ποιος έδωσε τα χρήματα («ο παππούς», «από τη γιαγιά», «ο θείος Νίκος»).
 * Προτιμά το μεγαλύτερο ταίριασμα (π.χ. «θείος Νίκος» αντί για «θείος»).
 */
export function findGiver(norms, givers, used = new Set()) {
  let best = null
  for (const g of givers) {
    const words = normalize(g.name).split(/\s+/).filter(Boolean).map(core)
    if (!words.length || words.some((w) => w.length < 2)) continue
    for (let i = 0; i + words.length <= norms.length; i++) {
      if (words.every((w, k) => !used.has(i + k) && core(norms[i + k]) === w)) {
        if (!best || words.length > best.indices.length) {
          best = { giverId: g.id, indices: words.map((_, k) => i + k) }
        }
      }
    }
  }
  return best
}

function findAmount(norms, used) {
  const candidates = []
  for (let i = 0; i < norms.length; i++) {
    if (used.has(i)) continue
    let start = i
    let pre = false
    if (CURRENCY.has(norms[i]) && norms[i + 1] !== undefined) {
      start = i + 1
      pre = true
    }
    const num = parseNumberAt(norms, start)
    let value
    let end
    if (num) {
      value = num.value
      end = start + num.len
    } else if (billValue(norms[start] || '') !== undefined) {
      value = billValue(norms[start])
      end = start + 1
      candidates.push({ value, indices: range(i, end), score: 2 })
      continue
    } else {
      continue
    }
    if (range(start, end).some((k) => used.has(k))) continue

    let score = pre ? 2 : 0
    const next = norms[end]
    if (billValue(next || '') !== undefined) {
      value *= billValue(next)
      end += 1
      score = 2
    } else if (CURRENCY.has(next)) {
      end += 1
      score = 2
      // «δύο ευρώ και πενήντα (λεπτά)»
      if (norms[end] === 'και') {
        const c = parseNumberAt(norms, end + 1)
        if (c && c.value < 100 && Number.isInteger(c.value)) {
          value += c.value / 100
          end += 1 + c.len
          if (CENTS.has(norms[end])) end += 1
        }
      }
    } else if (CENTS.has(next)) {
      value = value / 100
      end += 1
      score = 2
    } else if (next === 'και') {
      // «ένα και πενήντα»
      const c = parseNumberAt(norms, end + 1)
      if (c && Number.isInteger(c.value) && c.value >= 10 && c.value < 100) {
        value += c.value / 100
        end += 1 + c.len
        if (CENTS.has(norms[end])) end += 1
        score = 1
      }
    }
    if (value > 0) candidates.push({ value, indices: range(i, end), score })
    i = end - 1
  }
  if (!candidates.length) return null
  candidates.sort((a, b) => b.score - a.score)
  const best = candidates[0]
  return { amount: Math.round(best.value * 100) / 100, indices: best.indices }
}

function range(a, b) {
  return Array.from({ length: Math.max(0, b - a) }, (_, k) => a + k)
}

function capitalize(s) {
  return s ? s.charAt(0).toLocaleUpperCase('el') + s.slice(1) : s
}

/**
 * @param {string} text η φράση όπως την έδωσε η αναγνώριση φωνής
 * @param {{children, categories, givers?, learned?, today?}} ctx
 * @returns {{date, childId, giverId, amount, categoryId, note, transcript}}
 */
export function parseCommand(text, { children = [], categories = [], givers = [], learned = {}, today = new Date() } = {}) {
  const tokens = tokenize(text)
  const norms = tokens.map((t) => t.norm)

  // 1. Σημείωση: ό,τι ακολουθεί μετά από «σημειώσεις», «γιατί», «για»…
  let noteStart = norms.length
  let markerIdx = -1
  for (let i = 0; i < norms.length; i++) {
    if (STRONG_MARKERS.has(norms[i])) {
      markerIdx = i
      break
    }
    if (WEAK_MARKERS.has(norms[i])) {
      // Το «για» μετράει μόνο αν μετά δεν ακολουθεί παιδί ή ποσό.
      const rest = norms.slice(i + 1)
      const hasCurrency = rest.some((w) => CURRENCY.has(w) || CENTS.has(w))
      if (!hasCurrency && !findChild(rest, children)) {
        markerIdx = i
        break
      }
    }
  }
  if (markerIdx >= 0) noteStart = markerIdx + 1
  const head = norms.slice(0, markerIdx >= 0 ? markerIdx : norms.length)
  const used = new Set()

  // 2. Ημερομηνία
  const d = findDate(head, today)
  if (d) d.indices.forEach((i) => used.add(i))

  // 3. Παιδί
  const ch = findChild(head, children, used)
  if (ch) used.add(ch.index)

  // 4. Ποιος τα έδωσε (πριν τη σημείωση· αλλιώς και μέσα σε αυτήν, χωρίς να την πειράξουμε)
  let gv = findGiver(head, givers, used)
  if (gv) gv.indices.forEach((i) => used.add(i))
  else if (markerIdx >= 0) gv = findGiver(norms.slice(noteStart), givers)

  // 5. Ποσό
  const am = findAmount(head, used)
  if (am) am.indices.forEach((i) => used.add(i))

  // 6. Σημείωση: μετά τον δείκτη, αλλιώς ό,τι περίσσεψε.
  let noteTokens
  if (markerIdx >= 0) {
    noteTokens = tokens.slice(noteStart)
  } else {
    noteTokens = tokens.filter((t, i) => !used.has(i) && !STOPWORDS.has(t.norm))
  }
  const note = capitalize(noteTokens.map((t) => t.orig).join(' ').trim())

  // 7. Κατηγορία από τη σημείωση και τις λέξεις που περίσσεψαν.
  const words = [
    ...noteTokens.map((t) => t.norm),
    ...head.filter((_, i) => !used.has(i)),
  ]
  const categoryId = categorize(words, categories, learned)

  return {
    date: d ? d.date : toISO(today),
    dateFound: !!d,
    childId: ch ? ch.childId : null,
    giverId: gv ? gv.giverId : null,
    amount: am ? am.amount : null,
    categoryId,
    note,
    transcript: text,
  }
}
