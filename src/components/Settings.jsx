import { useState } from 'react'
import * as api from '../lib/api.js'
import { normalize } from '../lib/text.js'

const ROLE_LABELS = { admin: 'Διαχειριστής', parent: 'Γονιός', relative: 'Συγγενής' }
const EMPTY_MEMBER = { email: '', role: 'relative', child_id: '', giverName: '' }

function useAction(reload) {
  const [error, setError] = useState('')
  const run = async (fn) => {
    setError('')
    try {
      await fn()
      await reload()
      return true
    } catch (e) {
      setError(e.message)
      return false
    }
  }
  return [error, run]
}

function ChildRow({ child, run }) {
  const [c, setC] = useState({ ...child, monthly_limit: child.monthly_limit ?? '' })
  const dirty = c.name !== child.name || String(c.monthly_limit) !== String(child.monthly_limit ?? '')
  return (
    <form className="settings-row" onSubmit={(e) => { e.preventDefault(); run(() => api.saveChild(c)) }}>
      <input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} aria-label="Όνομα" required />
      <label className="inline">
        Όριο/μήνα €
        <input className="narrow" inputMode="decimal" value={c.monthly_limit} onChange={(e) => setC({ ...c, monthly_limit: e.target.value.replace(',', '.') })} placeholder="—" />
      </label>
      <button className="btn primary" disabled={!dirty}>Αποθήκευση</button>
      <button
        type="button"
        className="btn danger ghost"
        onClick={() => confirm(`Να διαγραφεί το παιδί «${child.name}» ΚΑΙ όλες οι καταχωρήσεις του;`) && run(() => api.deleteChild(child.id))}
      >
        ✕
      </button>
    </form>
  )
}

function GiverRow({ giver, run }) {
  const [g, setG] = useState({ ...giver, email: giver.email || '' })
  const dirty = g.name !== giver.name || g.email !== (giver.email || '')
  return (
    <form className="settings-row" onSubmit={(e) => { e.preventDefault(); run(() => api.saveGiver(g)) }}>
      <input value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} aria-label="Όνομα" required />
      <input type="email" className="grow" value={g.email} onChange={(e) => setG({ ...g, email: e.target.value })} placeholder="email λογαριασμού (προαιρετικό)" aria-label="Email" />
      <button className="btn primary" disabled={!dirty}>Αποθήκευση</button>
      <button
        type="button"
        className="btn danger ghost"
        onClick={() => confirm(`Να αφαιρεθεί ο/η «${giver.name}»; Οι καταχωρήσεις μένουν, χωρίς «Από».`) && run(() => api.deleteGiver(giver.id))}
      >
        ✕
      </button>
    </form>
  )
}

function CategoryRow({ cat, run }) {
  const [c, setC] = useState({ ...cat, keywords: (cat.keywords || []).join(', ') })
  const dirty = c.name !== cat.name || c.icon !== cat.icon || c.keywords !== (cat.keywords || []).join(', ')
  return (
    <form className="settings-row cat" onSubmit={(e) => { e.preventDefault(); run(() => api.saveCategory(c)) }}>
      <input className="icon-input" value={c.icon} onChange={(e) => setC({ ...c, icon: e.target.value })} aria-label="Εικονίδιο" />
      <input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} aria-label="Όνομα" required />
      <input className="grow" value={c.keywords} onChange={(e) => setC({ ...c, keywords: e.target.value })} aria-label="Λέξεις-κλειδιά" placeholder="λέξεις-κλειδιά, χωρισμένες με κόμμα" />
      <button className="btn primary" disabled={!dirty}>Αποθήκευση</button>
      <button type="button" className="btn danger ghost" onClick={() => confirm(`Διαγραφή κατηγορίας «${cat.name}»;`) && run(() => api.deleteCategory(cat.id))}>✕</button>
    </form>
  )
}

export default function Settings({ data, me, reload, onLogout }) {
  const { children, categories, members, givers } = data
  const [error, run] = useAction(reload)
  const [newChild, setNewChild] = useState('')
  const [newMember, setNewMember] = useState(EMPTY_MEMBER)
  // Πριν την αναβάθμιση 003 δεν υπάρχει διαχειριστής: τότε τη διαχείριση την κάνουν οι γονείς.
  const isAdmin = me.role === 'admin' || (me.role === 'parent' && !members.some((m) => m.role === 'admin'))
  const roleLabel = (m) =>
    m.role === 'child' ? `Παιδί: ${children.find((c) => c.id === m.child_id)?.name || '?'}` : ROLE_LABELS[m.role] || m.role
  const [newCat, setNewCat] = useState({ icon: '🏷️', name: '', keywords: '' })
  const [newGiver, setNewGiver] = useState('')

  return (
    <div className="settings">
      {error && <p className="error">{error}</p>}

      <section className="card">
        <h3>Παιδιά και μηνιαίο όριο</h3>
        <p className="muted small">Το όριο είναι το ποσό που μπορεί να πάρει κάθε παιδί τον μήνα. Το παιδί βλέπει πόσα του μένουν.</p>
        {children.map((c) => <ChildRow key={c.id + c.name + c.monthly_limit} child={c} run={run} />)}
        <form className="settings-row" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.saveChild({ name: newChild, sort: children.length }))) setNewChild('') }}>
          <input value={newChild} onChange={(e) => setNewChild(e.target.value)} placeholder="Όνομα νέου παιδιού" required />
          <button className="btn">+ Προσθήκη</button>
        </form>
      </section>

      <section className="card">
        <h3>Ποιος δίνει χρήματα</h3>
        <p className="muted small">
          Γονείς, παππούδες, θείοι… Επιλέγονται στο «Από ποιον» κάθε καταχώρησης ή αναγνωρίζονται από τη φωνή (π.χ. «από τον παππού»). Το email συμπληρώνεται μόνο
          για όποιον έχει λογαριασμό: έτσι οι δικές του καταχωρήσεις παίρνουν αυτόματα το όνομά του.
        </p>
        {givers.map((g) => <GiverRow key={g.id + g.name + g.email} giver={g} run={run} />)}
        <form className="settings-row" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.saveGiver({ name: newGiver, sort: givers.length + 10 }))) setNewGiver('') }}>
          <input value={newGiver} onChange={(e) => setNewGiver(e.target.value)} placeholder="π.χ. Θεία Μαρία" required />
          <button className="btn">+ Προσθήκη</button>
        </form>
      </section>

      <section className="card">
        <h3>Ποιος έχει πρόσβαση</h3>
        {isAdmin ? (
          <p className="muted small">
            Προσθέστε εδώ το email όποιου θα χρησιμοποιεί την εφαρμογή. Μετά ανοίγει την εφαρμογή και πατά «Νέος λογαριασμός» με αυτό το email.
            Ο <strong>συγγενής</strong> κάνει μόνο καταχωρήσεις και βλέπει μόνο τις δικές του· το <strong>παιδί</strong> βλέπει μόνο τα δικά του.
          </p>
        ) : (
          <p className="muted small">Μόνο ο διαχειριστής μπορεί να αλλάξει ποιος έχει πρόσβαση.</p>
        )}
        <table>
          <tbody>
            {members.map((m) => (
              <tr key={m.email}>
                <td className="break">{m.email}</td>
                <td>{roleLabel(m)}</td>
                <td className="num">
                  {isAdmin && m.email !== me.email && (
                    <button className="btn danger ghost small" onClick={() => confirm(`Αφαίρεση πρόσβασης για ${m.email};`) && run(() => api.deleteMember(m.email))}>✕</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {isAdmin && (
          <form
            className="settings-row"
            onSubmit={async (e) => {
              e.preventDefault()
              const ok = await run(async () => {
                await api.saveMember(newMember)
                // Ο συγγενής «δένεται» με ένα όνομα του «Από» (π.χ. Παππούς), υπάρχον ή νέο.
                if (newMember.role === 'relative' && newMember.giverName.trim()) {
                  const email = newMember.email.trim().toLowerCase()
                  const existing = givers.find((g) => normalize(g.name) === normalize(newMember.giverName.trim()))
                  await api.saveGiver(existing ? { ...existing, email } : { name: newMember.giverName, email, sort: givers.length + 10 })
                }
              })
              if (ok) setNewMember(EMPTY_MEMBER)
            }}
          >
            <input type="email" className="grow" value={newMember.email} onChange={(e) => setNewMember({ ...newMember, email: e.target.value })} placeholder="email" required />
            <select
              value={newMember.role === 'child' ? newMember.child_id : newMember.role}
              onChange={(e) => {
                const v = e.target.value
                setNewMember(['admin', 'parent', 'relative'].includes(v) ? { ...newMember, role: v, child_id: '' } : { ...newMember, role: 'child', child_id: v })
              }}
              required
            >
              <option value="" disabled>Ρόλος…</option>
              <option value="relative">Συγγενής (μόνο καταχωρήσεις)</option>
              {children.map((c) => <option key={c.id} value={c.id}>Παιδί: {c.name}</option>)}
              <option value="parent">Γονιός</option>
              <option value="admin">Διαχειριστής</option>
            </select>
            {newMember.role === 'relative' && (
              <input
                list="giver-names"
                value={newMember.giverName}
                onChange={(e) => setNewMember({ ...newMember, giverName: e.target.value })}
                placeholder="Όνομα στο «Από», π.χ. Παππούς"
                required
              />
            )}
            <datalist id="giver-names">
              {givers.filter((g) => !g.email).map((g) => <option key={g.id} value={g.name} />)}
            </datalist>
            <button className="btn">+ Προσθήκη</button>
          </form>
        )}
      </section>

      <section className="card">
        <h3>Κατηγορίες</h3>
        <p className="muted small">
          Οι λέξεις-κλειδιά βοηθούν την αυτόματη κατηγοριοποίηση (π.χ. «μπαλ» πιάνει «μπάλα», «μπάλες»). Η εφαρμογή μαθαίνει και μόνη της όταν διορθώνετε μια κατηγορία.
        </p>
        {categories.map((c) => <CategoryRow key={c.id + c.name + c.icon + c.keywords} cat={c} run={run} />)}
        <form className="settings-row cat" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.saveCategory({ ...newCat, sort: categories.length }))) setNewCat({ icon: '🏷️', name: '', keywords: '' }) }}>
          <input className="icon-input" value={newCat.icon} onChange={(e) => setNewCat({ ...newCat, icon: e.target.value })} aria-label="Εικονίδιο" />
          <input value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} placeholder="Νέα κατηγορία" required />
          <input className="grow" value={newCat.keywords} onChange={(e) => setNewCat({ ...newCat, keywords: e.target.value })} placeholder="λέξεις-κλειδιά" />
          <button className="btn">+ Προσθήκη</button>
        </form>
      </section>

      <section className="card">
        <p className="muted small">Συνδεδεμένος/η ως {me.email}</p>
        <button className="btn" onClick={onLogout}>Αποσύνδεση</button>
      </section>
    </div>
  )
}
