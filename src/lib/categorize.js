// Αυτόματη κατηγοριοποίηση από λέξεις-κλειδιά.
import { normalize } from './text.js'

// Λέξεις που δεν βοηθούν στην κατηγοριοποίηση ούτε στη «μάθηση».
export const STOPWORDS = new Set([
  'ο', 'η', 'το', 'οι', 'τα', 'τον', 'την', 'του', 'τησ', 'των', 'τουσ', 'τισ',
  'στον', 'στην', 'στο', 'στουσ', 'στισ', 'στα', 'σε', 'σ', 'με', 'για', 'να', 'θα',
  'και', 'κι', 'που', 'πωσ', 'οτι', 'μου', 'σου', 'του', 'μασ', 'σασ', 'τουσ',
  'ενα', 'μια', 'ενασ', 'εναν', 'μιαν', 'απο', 'πιο', 'πολυ', 'λιγο', 'αλλο', 'αλλα',
  'ειπε', 'θελει', 'ηθελε', 'ζητησε', 'εδωσα', 'εδωσε', 'δωσαμε', 'πηρε', 'παρει',
  'ευρω', 'ευρα', '€', 'λεπτα', 'πηραν', 'εδωσαν', 'τησ', 'τα', 'γιατι', 'επειδη', 'σημειωση', 'σημειωσεισ', 'σημειωσ',
  'ειναι', 'ηταν', 'εχει', 'ειχε', 'αυτο', 'αυτα', 'εκει', 'εδω', 'παει', 'πανε', 'παμε',
])

/** Λέξεις μιας φράσης που αξίζει να «μάθει» η εφαρμογή. */
export function learnableWords(text) {
  return normalize(text || '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w) && !/^\d/.test(w))
}

/**
 * @param {string[]} words κανονικοποιημένες λέξεις
 * @param {{id:string, keywords:string[]}[]} categories
 * @param {Record<string,string>} learned λέξη → id κατηγορίας (από διορθώσεις χρήστη)
 * @returns {string|null} id κατηγορίας
 */
export function categorize(words, categories, learned = {}) {
  const useful = words.filter((w) => w.length >= 3 && !STOPWORDS.has(w))
  for (const w of useful) {
    if (learned[w] && categories.some((c) => c.id === learned[w])) return learned[w]
  }
  for (const w of useful) {
    for (const c of categories) {
      for (const k of c.keywords || []) {
        const kn = normalize(k)
        if (kn && w.startsWith(kn)) return c.id
      }
    }
  }
  return null
}
