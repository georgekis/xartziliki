import { useState } from 'react'
import * as api from '../lib/api.js'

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
  const [newMember, setNewMember] = useState({ email: '', role: 'child', child_id: '' })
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
        <p className="muted small">
          Προσθέστε εδώ το email κάθε παιδιού. Μετά το παιδί ανοίγει την εφαρμογή, πατά «Νέος λογαριασμός» με αυτό το email και βλέπει μόνο τα δικά του.
        </p>
        <table>
          <tbody>
            {members.map((m) => (
              <tr key={m.email}>
                <td className="break">{m.email}</td>
                <td>{m.role === 'parent' ? 'Γονιός' : `Παιδί: ${children.find((c) => c.id === m.child_id)?.name || '?'}`}</td>
                <td className="num">
                  {m.email !== me.email && (
                    <button className="btn danger ghost small" onClick={() => confirm(`Αφαίρεση πρόσβασης για ${m.email};`) && run(() => api.deleteMember(m.email))}>✕</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <form
          className="settings-row"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await run(() => api.saveMember(newMember))) setNewMember({ email: '', role: 'child', child_id: '' })
          }}
        >
          <input type="email" className="grow" value={newMember.email} onChange={(e) => setNewMember({ ...newMember, email: e.target.value })} placeholder="email" required />
          <select value={newMember.role === 'parent' ? 'parent' : newMember.child_id} onChange={(e) => setNewMember(e.target.value === 'parent' ? { ...newMember, role: 'parent', child_id: '' } : { ...newMember, role: 'child', child_id: e.target.value })} required>
            <option value="" disabled>Ρόλος…</option>
            {children.map((c) => <option key={c.id} value={c.id}>Παιδί: {c.name}</option>)}
            <option value="parent">Γονιός</option>
          </select>
          <button className="btn">+ Προσθήκη</button>
        </form>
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
