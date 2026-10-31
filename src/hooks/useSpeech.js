import { useCallback, useEffect, useRef, useState } from 'react'

const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)

export const speechSupported = Boolean(Recognition)

const ERRORS = {
  'not-allowed': 'Δεν δόθηκε άδεια για το μικρόφωνο. Επιτρέψτε το από τις ρυθμίσεις του browser.',
  'service-not-allowed': 'Η αναγνώριση φωνής δεν επιτρέπεται σε αυτόν τον browser.',
  'no-speech': 'Δεν ακούστηκε τίποτα. Δοκιμάστε ξανά.',
  'audio-capture': 'Δεν βρέθηκε μικρόφωνο.',
  network: 'Η αναγνώριση φωνής χρειάζεται σύνδεση στο internet.',
}

/**
 * Αναγνώριση φωνής στα ελληνικά.
 * onFinal(text) καλείται όταν ο χρήστης σταματήσει να μιλάει.
 */
export function useSpeech(onFinal) {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const recRef = useRef(null)
  const finalRef = useRef('')
  const onFinalRef = useRef(onFinal)
  onFinalRef.current = onFinal

  useEffect(() => () => recRef.current?.abort(), [])

  const start = useCallback(() => {
    if (!Recognition) return
    setError('')
    setInterim('')
    finalRef.current = ''
    const rec = new Recognition()
    rec.lang = 'el-GR'
    rec.interimResults = true
    rec.continuous = false
    rec.maxAlternatives = 1
    rec.onresult = (e) => {
      let fin = ''
      let tmp = ''
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) fin += r[0].transcript
        else tmp += r[0].transcript
      }
      finalRef.current = fin
      setInterim((fin + ' ' + tmp).trim())
    }
    rec.onerror = (e) => {
      if (e.error !== 'aborted') setError(ERRORS[e.error] || `Σφάλμα αναγνώρισης φωνής (${e.error}).`)
    }
    rec.onend = () => {
      setListening(false)
      recRef.current = null
      const text = finalRef.current.trim()
      if (text) onFinalRef.current?.(text)
    }
    recRef.current = rec
    rec.start()
    setListening(true)
  }, [])

  const stop = useCallback(() => recRef.current?.stop(), [])

  return { listening, interim, error, start, stop, supported: speechSupported }
}
