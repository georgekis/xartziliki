-- =====================================================================
--  Αναβάθμιση 2: «Ποιος τα έδωσε» (Μπαμπάς, Μαμά, Παππούς, Θείος Νίκος…)
--  Τρέξτε το μία φορά: Supabase → SQL Editor → New query → επικόλληση → Run.
--  Μπορεί να τρέξει ξανά χωρίς πρόβλημα.
-- =====================================================================

-- Όσοι δίνουν χρήματα. Το email είναι προαιρετικό: χρειάζεται μόνο αν
-- το άτομο έχει δικό του λογαριασμό στην εφαρμογή (π.χ. οι γονείς).
create table if not exists public.givers (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  email      text unique check (email is null or email = lower(email)),
  sort       int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.transactions
  add column if not exists giver_id uuid references public.givers(id) on delete set null;

grant select, insert, update, delete on public.givers to authenticated;
revoke all on public.givers from anon;
alter table public.givers enable row level security;

drop policy if exists givers_read  on public.givers;
drop policy if exists givers_write on public.givers;
create policy givers_read  on public.givers for select using (public.is_parent() or public.my_child_id() is not null);
create policy givers_write on public.givers for all using (public.is_parent()) with check (public.is_parent());

-- Αρχικά: ένας για κάθε γονιό (με όνομα το πρώτο μέρος του email — αλλάξτε
-- το σε «Μπαμπάς»/«Μαμά» από τις Ρυθμίσεις), και Παππούς / Γιαγιά.
insert into public.givers (name, email, sort)
select split_part(m.email, '@', 1), m.email, row_number() over (order by m.created_at)
from public.members m
where m.role = 'parent' and not exists (select 1 from public.givers g where g.email = m.email)
on conflict do nothing;

insert into public.givers (name, sort) values ('Παππούς', 10), ('Γιαγιά', 11)
on conflict (name) do nothing;

-- Οι παλιές καταχωρήσεις παίρνουν ως «Από» αυτόν που τις καταχώρησε.
update public.transactions t set giver_id = g.id
from public.givers g
where t.giver_id is null and g.email = t.given_by;
