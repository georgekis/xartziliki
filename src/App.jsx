import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { supabase, isConfigured } from './lib/supabase.js'
import * as api from './lib/api.js'
import { parseCommand } from './lib/parser.js'
import { toISO } from './lib/dates.js'
import { normalize } from './lib/text.js'
import Login from './components/Login.jsx'
import PasswordInput from './components/PasswordInput.jsx'
import VoiceEntry from './components/VoiceEntry.jsx'
import TxForm from './components/TxForm.jsx'
import TxList from './components/TxList.jsx'
import Settings from './components/Settings.jsx'
import ChildHome from './components/ChildHome.jsx'
import { ChildMonthCard } from './components/MonthSummary.jsx'

// Τα γραφήματα φορτώνονται μόνο όταν ανοίξει η καρτέλα «Αναφορές».
const Reports = lazy(() => import('./components/Reports.jsx'))

const TABS = [
  { id: 'home', label: 'Αρχική', icon: '🏠' },
  { id: 'list', label: 'Κινήσεις', icon: '📋' },
  { id: 'reports', label: 'Αναφορές', icon: '📊' },
  { id: 'settings', label: 'Ρυθμίσεις', icon: '⚙️' },
]

const EMPTY = { children: [], categories: [], transactions: [], learned: {}, members: [], givers: [] }

export default function App() {
  if (!isConfigured) return <NotConfigured />
  return <Main />
}

function Main() {
  const [session, setSession] = useState(undefined)
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return <Splash />
  if (recovery) return <NewPassword onDone={() => setRecovery(false)} />
  if (!session) return <Login />
  return <Authed key={session.user.id} email={session.user.email.toLowerCase()} />
}

function Authed({ email }) {
  const [me, setMe] = useState(undefined)
  const [data, setData] = useState(EMPTY)
  const [error, setError] = useState('')
  const [tab, setTab] = useState(() => {
    try {
      return localStorage.getItem('tab') || 'home'
    } catch {
      return 'home'
    }
  })
  const [form, setForm] = useState(null)
  const [toast, setToast] = useState('')
  const [listChild, setListChild] = useState('')
  const [search, setSearch] = useState('')

  const reload = useCallback(async () => {
    try {
      setData(await api.fetchAll())
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    api
      .fetchMember(email)
      .then((m) => {
        setMe(m ? { ...m, email } : null)
        if (m) reload()
      })
      .catch((e) => {
        setError(e.message)
        setMe(null)
      })
  }, [email, reload])

  // Ζωντανός συγχρονισμός: ό,τι καταχωρεί ο ένας γονιός εμφανίζεται αμέσως στον άλλον.
  const timer = useRef()
  useEffect(() => {
    if (!me) return
    const ch = supabase
      .channel('changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, () => {
        clearTimeout(timer.current)
        timer.current = setTimeout(reload, 300)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'children' }, () => reload())
      .subscribe()
    const onFocus = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      supabase.removeChannel(ch)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [me, reload])

  useEffect(() => {
    try {
      localStorage.setItem('tab', tab)
    } catch {
      /* ιδιωτική περιήγηση */
    }
  }, [tab])

  const logout = () => {
    // Μετά την επόμενη σύνδεση ξεκινάμε πάντα από την Αρχική.
    try {
      localStorage.removeItem('tab')
    } catch {
      /* ιδιωτική περιήγηση */
    }
    supabase.auth.signOut()
  }

  if (me === undefined) return <Splash />
  if (me === null)
    return (
      <div className="login">
        <div className="card login-card">
          <h2>Δεν έχετε ακόμα πρόσβαση</h2>
          <p>
            Ο λογαριασμός <strong>{email}</strong> δεν έχει προστεθεί. Ζητήστε από τον διαχειριστή να προσθέσει το email σας στις <em>Ρυθμίσεις → Ποιος έχει πρόσβαση</em> και μετά ανοίξτε ξανά την εφαρμογή.
          </p>
          {error && <p className="error">{error}</p>}
          <button className="btn" onClick={() => window.location.reload()}>Δοκιμή ξανά</button>{' '}
          <button className="btn ghost" onClick={logout}>Αποσύνδεση</button>
        </div>
      </div>
    )

  if (me.role === 'child')
    return (
      <div className="app">
        <Header />
        <main>
          {error && <p className="error">{error}</p>}
          <ChildHome data={data} me={me} onLogout={logout} />
        </main>
      </div>
    )

  const { children, categories, transactions, learned, givers } = data
  // Συγγενής (π.χ. παππούς): μόνο δικές του καταχωρήσεις, πάντα με το δικό του «Από».
  const isRelative = me.role === 'relative'
  // Ο «δότης» που αντιστοιχεί στον συνδεδεμένο χρήστη: προεπιλογή στο «Από ποιον».
  const myGiver = givers.find((g) => g.email === me.email)
  const myGiverId = myGiver?.id || null
  // Το giver_id στέλνεται μόνο αν έχει γίνει η αναβάθμιση της βάσης (002_givers.sql).
  const giverField = (id) => (givers.length ? { giver_id: id } : {})

  function openFromCommand(text) {
    const p = parseCommand(text, { children, categories, givers, learned })
    setForm({
      ...giverField(isRelative ? myGiverId : p.giverId || myGiverId),
      child_id: p.childId,
      amount: p.amount,
      spent_on: p.date,
      category_id: p.categoryId,
      note: p.note,
      transcript: p.transcript,
      suggestedCategoryId: p.categoryId,
    })
  }

  function openManual() {
    setForm({ ...giverField(myGiverId), child_id: children.length === 1 ? children[0].id : null, amount: null, spent_on: toISO(new Date()), category_id: null, note: '' })
  }

  async function save(tx) {
    await api.saveTransaction(tx)
    // Μάθηση: αν ο χρήστης άλλαξε (ή συμπλήρωσε) την κατηγορία, θυμόμαστε τις λέξεις της σημείωσης.
    if (tx.category_id && tx.category_id !== tx.suggestedCategoryId && tx.note) {
      api.learnCategory(tx.note, tx.category_id).catch(() => {})
    }
    setForm(null)
    setToast(tx.id ? 'Αποθηκεύτηκε η αλλαγή' : 'Καταχωρήθηκε ✔')
    setTimeout(() => setToast(''), 2500)
    reload()
  }

  async function remove(id) {
    await api.deleteTransaction(id)
    setForm(null)
    reload()
  }

  const edit = (t) =>
    setForm({
      ...t,
      ...giverField(isRelative ? myGiverId : t.giver_id || givers.find((g) => g.email && g.email === t.given_by)?.id || null),
      suggestedCategoryId: t.category_id,
    })

  async function addGiver(name) {
    const g = await api.saveGiver({ name, sort: givers.length + 10 })
    await reload()
    return g
  }

  const txForm = form && (
    <TxForm
      initial={form}
      children={children}
      categories={categories}
      givers={isRelative ? [] : givers}
      giverLabel={isRelative ? myGiver?.name : undefined}
      onAddGiver={isRelative ? undefined : addGiver}
      onSave={save}
      onDelete={form.id ? remove : undefined}
      onCancel={() => setForm(null)}
    />
  )
  const toastEl = toast && <div className="toast" role="status">{toast}</div>

  if (isRelative)
    return (
      <div className="app no-tabbar">
        <Header />
        <main>
          {error && <p className="error">{error}</p>}
          <h2 className="greeting">Γεια σας{myGiver ? `, ${myGiver.name}` : ''} 👋</h2>
          <p className="muted">Ό,τι δίνετε στα παιδιά, πείτε το στο μικρόφωνο. Βλέπετε και διορθώνετε μόνο τις δικές σας καταχωρήσεις.</p>
          <VoiceEntry onCommand={openFromCommand} onManual={openManual} />
          <h3 className="section-title">Οι καταχωρήσεις μου</h3>
          <TxList transactions={transactions} children={children} categories={categories} onEdit={edit} empty="Ακόμα τίποτα." />
          <div className="center pad">
            <button className="btn" onClick={logout}>Αποσύνδεση</button>
          </div>
        </main>
        {txForm}
        {toastEl}
      </div>
    )

  const q = normalize(search.trim())
  const listed = transactions.filter(
    (t) => (!listChild || t.child_id === listChild) && (!q || normalize(t.note || '').includes(q)),
  )

  return (
    <div className="app">
      <Header />
      <main>
        {error && <p className="error">{error}</p>}

        {tab === 'home' && (
          <>
            <VoiceEntry onCommand={openFromCommand} onManual={openManual} />
            <div className="child-grid">
              {children.map((c, i) => <ChildMonthCard key={c.id} child={c} index={i} transactions={transactions} />)}
            </div>
            <h3 className="section-title">Τελευταίες κινήσεις</h3>
            <TxList transactions={transactions.slice(0, 6)} children={children} categories={categories} givers={givers} onEdit={edit} empty="Ακόμα τίποτα. Πατήστε το μικρόφωνο για την πρώτη καταχώρηση!" />
            {transactions.length > 6 && (
              <div className="center">
                <button className="link" onClick={() => setTab('list')}>Όλες οι κινήσεις →</button>
              </div>
            )}
          </>
        )}

        {tab === 'list' && (
          <>
            <div className="filters">
              <div className="segmented">
                <button className={!listChild ? 'on' : ''} onClick={() => setListChild('')}>Όλα</button>
                {children.map((c, i) => (
                  <button key={c.id} className={listChild === c.id ? 'on' : ''} style={{ '--c': `var(--series-${(i % 8) + 1})` }} onClick={() => setListChild(c.id)}>
                    {c.name}
                  </button>
                ))}
              </div>
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Αναζήτηση στις σημειώσεις" />
            </div>
            <TxList transactions={listed} children={children} categories={categories} givers={givers} onEdit={edit} />
          </>
        )}

        {tab === 'reports' && (
          <Suspense fallback={<p className="muted center pad">Φόρτωση…</p>}>
            <Reports transactions={transactions} children={children} categories={categories} givers={givers} onEdit={edit} />
          </Suspense>
        )}

        {tab === 'settings' && <Settings data={data} me={me} reload={reload} onLogout={logout} />}
      </main>

      {tab !== 'home' && tab !== 'settings' && (
        <button className="fab" onClick={() => setTab('home')} aria-label="Νέα καταχώρηση">🎤</button>
      )}

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span aria-hidden>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {txForm}
      {toastEl}
    </div>
  )
}

function Header() {
  return (
    <header className="topbar">
      <span aria-hidden>💶</span> Χαρτζιλίκι
    </header>
  )
}

function Splash() {
  return <div className="splash">💶</div>
}

function NewPassword({ onDone }) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  return (
    <div className="login">
      <form
        className="card login-card"
        onSubmit={async (e) => {
          e.preventDefault()
          const { error } = await supabase.auth.updateUser({ password: pw })
          if (error) setError(error.message)
          else onDone()
        }}
      >
        <h2>Νέος κωδικός</h2>
        <label className="field">
          <span className="label">Κωδικός</span>
          <PasswordInput minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} required autoComplete="new-password" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary full">Αποθήκευση</button>
      </form>
    </div>
  )
}

function NotConfigured() {
  return (
    <div className="login">
      <div className="card login-card">
        <h2>Λείπουν οι ρυθμίσεις του Supabase</h2>
        <p>
          Ορίστε τις μεταβλητές <code>VITE_SUPABASE_URL</code> και <code>VITE_SUPABASE_ANON_KEY</code> (δείτε το README).
        </p>
      </div>
    </div>
  )
}
