import { useState } from 'react'
import { useSpeech } from '../hooks/useSpeech.js'

/** Το μεγάλο κουμπί μικροφώνου, με εναλλακτική πληκτρολόγηση της ίδιας φράσης. */
export default function VoiceEntry({ onCommand, onManual }) {
  const { listening, interim, error, start, stop, supported } = useSpeech(onCommand)
  const [text, setText] = useState('')

  function submitText(e) {
    e.preventDefault()
    if (!text.trim()) return
    onCommand(text.trim())
    setText('')
  }

  return (
    <section className="card voice">
      {supported ? (
        <>
          <button
            type="button"
            className={`mic ${listening ? 'live' : ''}`}
            onClick={listening ? stop : start}
            aria-label={listening ? 'Τέλος ηχογράφησης' : 'Πάτα και μίλα'}
          >
            <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden>
              <path fill="currentColor" d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6.25-3.5a.75.75 0 0 0-1.5 0 4.75 4.75 0 0 1-9.5 0 .75.75 0 0 0-1.5 0 6.26 6.26 0 0 0 5.5 6.2V20H8.5a.75.75 0 0 0 0 1.5h7a.75.75 0 0 0 0-1.5h-2.75v-2.3a6.26 6.26 0 0 0 5.5-6.2Z" />
            </svg>
          </button>
          <p className="mic-caption">
            {listening ? (interim ? `«${interim}»` : 'Σε ακούω…') : 'Πάτα και πες π.χ. «Εχθές Δημήτρης δύο ευρώ για την μπάλα»'}
          </p>
          {error && <p className="error">{error}</p>}
        </>
      ) : (
        <p className="hint">
          Ο browser αυτός δεν υποστηρίζει φωνητικές εντολές. Γράψτε τη φράση παρακάτω ή χρησιμοποιήστε το 🎤 του πληκτρολογίου του κινητού.
        </p>
      )}

      <form className="type-command" onSubmit={submitText}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="…ή γράψε: «Ελπίδα 3 ευρώ για μαστίχες»" enterKeyHint="go" />
        <button className="btn" type="submit" disabled={!text.trim()}>
          OK
        </button>
      </form>
      <button type="button" className="link" onClick={onManual}>
        + Καταχώρηση με φόρμα
      </button>
    </section>
  )
}
