// Όλες οι κλήσεις προς τη βάση σε ένα σημείο.
import { supabase } from './supabase.js'
import { learnableWords } from './categorize.js'

function check({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

export async function fetchMember(email) {
  return check(await supabase.from('members').select('*').eq('email', email.toLowerCase()).maybeSingle())
}

export async function fetchAll() {
  const [children, categories, transactions, learned, members, givers] = await Promise.all([
    supabase.from('children').select('*').order('sort').order('created_at'),
    supabase.from('categories').select('*').order('sort').order('name'),
    supabase.from('transactions').select('*').order('spent_on', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('learned_keywords').select('word, category_id'),
    supabase.from('members').select('*').order('role').order('email'),
    supabase.from('givers').select('*').order('sort').order('name'),
  ])
  return {
    children: check(children),
    categories: check(categories),
    transactions: check(transactions),
    // Τα παιδιά δεν έχουν πρόσβαση σε αυτούς τους πίνακες: απλώς έρχονται κενοί.
    learned: Object.fromEntries((learned.data || []).map((r) => [r.word, r.category_id])),
    members: members.data || [],
    // Κενό αν δεν έχει τρέξει ακόμα το supabase/002_givers.sql.
    givers: givers.data || [],
  }
}

export async function saveTransaction(tx) {
  const row = {
    child_id: tx.child_id,
    amount: tx.amount,
    spent_on: tx.spent_on,
    category_id: tx.category_id || null,
    note: tx.note || null,
    transcript: tx.transcript || null,
  }
  if (tx.giver_id !== undefined) row.giver_id = tx.giver_id || null
  if (tx.id) return check(await supabase.from('transactions').update(row).eq('id', tx.id).select().single())
  return check(await supabase.from('transactions').insert(row).select().single())
}

export async function deleteTransaction(id) {
  check(await supabase.from('transactions').delete().eq('id', id))
}

/** Όταν ο χρήστης διορθώνει την κατηγορία, η εφαρμογή θυμάται τις λέξεις της σημείωσης. */
export async function learnCategory(note, categoryId) {
  const words = learnableWords(note)
  if (!words.length || !categoryId) return
  const rows = words.map((word) => ({ word, category_id: categoryId, updated_at: new Date().toISOString() }))
  check(await supabase.from('learned_keywords').upsert(rows))
}

export async function saveChild(child) {
  const row = { name: child.name.trim(), monthly_limit: child.monthly_limit === '' || child.monthly_limit == null ? null : Number(child.monthly_limit), sort: child.sort ?? 0 }
  if (child.id) return check(await supabase.from('children').update(row).eq('id', child.id))
  return check(await supabase.from('children').insert(row))
}

export async function deleteChild(id) {
  check(await supabase.from('children').delete().eq('id', id))
}

export async function saveMember(m) {
  const row = { email: m.email.trim().toLowerCase(), role: m.role, child_id: m.role === 'child' ? m.child_id : null }
  check(await supabase.from('members').upsert(row))
}

export async function deleteMember(email) {
  check(await supabase.from('members').delete().eq('email', email))
}

export async function saveGiver(g) {
  const row = { name: g.name.trim(), email: g.email ? g.email.trim().toLowerCase() : null, sort: g.sort ?? 99 }
  if (g.id) return check(await supabase.from('givers').update(row).eq('id', g.id).select().single())
  return check(await supabase.from('givers').insert(row).select().single())
}

export async function deleteGiver(id) {
  check(await supabase.from('givers').delete().eq('id', id))
}

export async function saveCategory(c) {
  const row = {
    name: c.name.trim(),
    icon: c.icon || '🏷️',
    keywords: (Array.isArray(c.keywords) ? c.keywords : String(c.keywords || '').split(','))
      .map((k) => k.trim())
      .filter(Boolean),
    sort: c.sort ?? 99,
  }
  if (c.id) return check(await supabase.from('categories').update(row).eq('id', c.id))
  return check(await supabase.from('categories').insert(row))
}

export async function deleteCategory(id) {
  check(await supabase.from('categories').delete().eq('id', id))
}
