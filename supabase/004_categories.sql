-- =====================================================================
--  Αναβάθμιση 4: κατηγορίες «Κινητό» και «Δραστηριότητες»
--  Τρέξτε το μία φορά: Supabase → SQL Editor → New query → επικόλληση → Run.
--  Μπορεί να τρέξει ξανά χωρίς πρόβλημα.
-- =====================================================================

insert into public.categories (name, icon, keywords, sort) values
  ('Δραστηριότητες', '🏕️',
   array['προσκοπ', 'κατασκην', 'χορ', 'μπαλετ', 'ωδει', 'μουσικ', 'κιθαρ', 'πιαν', 'βιολι', 'ζωγραφ', 'θεατρικ', 'ρομποτικ', 'σκακ', 'συλλογ', 'σωματει', 'ομιλ']::text[], 5),
  ('Κινητό', '📱',
   array['κινητ', 'καρτοκινητ', 'μοναδ', 'ανανεωσ', 'data', 'ιντερνετ', 'internet', 'θηκ', 'φορτιστ', 'ακουστικ', 'sim', 'σιμ']::text[], 7)
on conflict (name) do nothing;

-- Αυτές οι λέξεις πάνε πλέον στο «Κινητό» (και το «συνδρομή» είναι διφορούμενο).
update public.categories
set keywords = array_remove(array_remove(array_remove(keywords, 'καρτοκινητ'), 'ανανεωσ'), 'συνδρομ')
where name = 'Gaming & ψηφιακά';

-- Οι καταχωρήσεις που έχουν ήδη γίνει:
-- ό,τι αναφέρει κινητό/μονάδες και δεν έχει κατηγορία → Κινητό
update public.transactions t set category_id = c.id
from public.categories c
where c.name = 'Κινητό'
  and t.category_id is null
  and lower(coalesce(t.note, '') || ' ' || coalesce(t.transcript, '')) ~ '(κιν[ηή]τ|μον[αά]δ)';

-- πρόσκοποι/κατασκήνωση χωρίς κατηγορία ή στα «Σχολικά» → Δραστηριότητες
update public.transactions t set category_id = c.id
from public.categories c
where c.name = 'Δραστηριότητες'
  and (t.category_id is null or t.category_id = (select id from public.categories where name = 'Σχολικά'))
  and lower(coalesce(t.note, '') || ' ' || coalesce(t.transcript, '')) ~ '(πρ[οό]σκ[οό]π|κατασκ[ηή]ν)';
