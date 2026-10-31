// Βοηθητικά για επεξεργασία ελληνικού κειμένου από αναγνώριση φωνής.

/** Πεζά, χωρίς τόνους/διαλυτικά, με «σ» αντί για «ς». */
export function normalize(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ς/g, 'σ')
}

/**
 * Χωρίζει τη φράση σε λέξεις. Κάθε λέξη κρατά την αρχική μορφή (για τις
 * σημειώσεις) και την κανονικοποιημένη (για την αναγνώριση).
 */
export function tokenize(text) {
  return String(text)
    .replace(/€/g, ' € ')
    .split(/\s+/)
    .filter(Boolean)
    .map((orig) => ({
      orig: orig.replace(/^[,;:!?]+|[,;:!?]+$/g, ''),
      norm: normalize(orig).replace(/^[^\p{L}\p{N}€]+|[^\p{L}\p{N}€]+$/gu, ''),
    }))
    .filter((t) => t.norm)
}

export function levenshtein(a, b) {
  if (a === b) return 0
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1))
      diag = tmp
    }
  }
  return prev[b.length]
}
