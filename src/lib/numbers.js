// Αναγνώριση αριθμών γραμμένων με ψηφία ή με ελληνικές λέξεις.

const WORDS = {
  μηδεν: 0,
  ενα: 1, ενασ: 1, μια: 1, μιαν: 1, πρωτη: 1,
  δυο: 2, δυα: 2, δευτερη: 2,
  τρια: 3, τρεισ: 3, τριτη: 3,
  τεσσερα: 4, τεσσερισ: 4,
  πεντε: 5,
  εξι: 6,
  επτα: 7, εφτα: 7,
  οκτω: 8, οχτω: 8,
  εννια: 9, εννεα: 9,
  δεκα: 10,
  εντεκα: 11,
  δωδεκα: 12,
  δεκατρια: 13, δεκατρεισ: 13,
  δεκατεσσερα: 14, δεκατεσσερισ: 14,
  δεκαπεντε: 15,
  δεκαεξι: 16, δεκαξι: 16,
  δεκαεπτα: 17, δεκαεφτα: 17,
  δεκαοκτω: 18, δεκαοχτω: 18,
  δεκαεννεα: 19, δεκαεννια: 19,
  εικοσι: 20,
  τριαντα: 30,
  σαραντα: 40,
  πενηντα: 50,
  εξηντα: 60,
  εβδομηντα: 70,
  ογδοντα: 80,
  ενενηντα: 90,
  εκατο: 100, εκατον: 100,
  διακοσια: 200,
  τριακοσια: 300,
  τετρακοσια: 400,
  πεντακοσια: 500,
}

// Χαρτονομίσματα: «ένα πεντάευρο», «δύο δεκάευρα», «ένα κατοστάρικο».
const BILLS = [
  [/^(πενταευρ|πενταρικ)/, 5],
  [/^(δεκαευρ|δεκαρικ)/, 10],
  [/^(εικοσαευρ|εικοσαρικ|εικοσευρ)/, 20],
  [/^(πενηνταευρ|πενηνταρικ)/, 50],
  [/^(κατοσταρικ|εκατοευρ)/, 100],
]

export function billValue(w) {
  for (const [re, v] of BILLS) if (re.test(w)) return v
  return undefined
}

/** Τιμή μίας λέξης: «τρία» → 3, «δυόμισι» → 2.5, «μισό» → 0.5. */
export function wordValue(w) {
  if (w in WORDS) return WORDS[w]
  if (w === 'μισο' || w === 'μιση') return 0.5
  const m = w.match(/^(.+?)(μισι|μιση|μισο)$/)
  if (m) {
    let p = m[1]
    if (p in WORDS) return WORDS[p] + 0.5
    if (p.endsWith('η')) {
      p = p.slice(0, -1)
      if (p in WORDS) return WORDS[p] + 0.5
      if (p + 'ι' in WORDS) return WORDS[p + 'ι'] + 0.5
    }
  }
  return undefined
}

function magnitude(v) {
  if (v >= 100) return 3
  if (v >= 20 && v % 10 === 0) return 2
  return 1
}

/**
 * Διαβάζει αριθμό ξεκινώντας από τη θέση i.
 * Επιστρέφει { value, len } ή null.
 */
export function parseNumberAt(norms, i) {
  const t = norms[i]
  if (t === undefined) return null
  if (/^\d+([.,]\d{1,2})?$/.test(t)) {
    let value = parseFloat(t.replace(',', '.'))
    let len = 1
    if (norms[i + 1] === 'και' && (norms[i + 2] === 'μισο' || norms[i + 2] === 'μιση')) {
      value += 0.5
      len = 3
    }
    return { value, len }
  }
  let total = 0
  let len = 0
  let lastMag = 4
  while (i + len < norms.length) {
    const v = wordValue(norms[i + len])
    if (v === undefined) break
    const mag = magnitude(v)
    if (len > 0 && (mag >= lastMag || total % 1 !== 0)) break
    total += v
    lastMag = mag
    len++
    if (v % 1 !== 0) break
  }
  if (len === 0) return null
  if (total % 1 === 0 && norms[i + len] === 'και' && (norms[i + len + 1] === 'μισο' || norms[i + len + 1] === 'μιση')) {
    total += 0.5
    len += 2
  }
  return { value: total, len }
}
