-- =====================================================================
--  Χαρτζιλίκι — σχήμα βάσης για το Supabase
--  Τρέξτε ΟΛΟ το αρχείο μία φορά: Supabase → SQL Editor → New query → Run.
--  ΠΡΙΝ το τρέξετε, αλλάξτε τα δύο email των γονιών στο τέλος (ΒΗΜΑ 2).
-- =====================================================================

create extension if not exists pgcrypto;

-- Παιδιά -------------------------------------------------------------
create table if not exists public.children (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  monthly_limit numeric(10,2) check (monthly_limit is null or monthly_limit >= 0),
  sort          int not null default 0,
  created_at    timestamptz not null default now()
);

-- Ποιος έχει πρόσβαση: γονείς (πλήρης) ή παιδιά (μόνο τα δικά τους)
create table if not exists public.members (
  email      text primary key check (email = lower(email)),
  role       text not null check (role in ('parent', 'child')),
  child_id   uuid references public.children(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((role = 'child') = (child_id is not null))
);

-- Κατηγορίες ---------------------------------------------------------
create table if not exists public.categories (
  id       uuid primary key default gen_random_uuid(),
  name     text not null unique,
  icon     text not null default '🏷️',
  keywords text[] not null default '{}',
  sort     int not null default 0
);

-- Λέξεις που «έμαθε» η εφαρμογή από τις διορθώσεις σας
create table if not exists public.learned_keywords (
  word        text primary key,
  category_id uuid not null references public.categories(id) on delete cascade,
  updated_at  timestamptz not null default now()
);

-- Καταχωρήσεις -------------------------------------------------------
create table if not exists public.transactions (
  id          uuid primary key default gen_random_uuid(),
  child_id    uuid not null references public.children(id) on delete cascade,
  amount      numeric(10,2) not null check (amount > 0),
  spent_on    date not null default current_date,
  category_id uuid references public.categories(id) on delete set null,
  note        text,
  transcript  text,
  given_by    text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  created_at  timestamptz not null default now()
);
create index if not exists transactions_child_date on public.transactions (child_id, spent_on desc);

-- Πρόσβαση μόνο για συνδεδεμένους χρήστες (οι ανώνυμοι δεν βλέπουν τίποτα).
-- Το τι βλέπει ο καθένας το ορίζουν οι κανόνες RLS πιο κάτω.
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.children, public.members, public.categories, public.learned_keywords, public.transactions
  to authenticated;
revoke all on
  public.children, public.members, public.categories, public.learned_keywords, public.transactions
  from anon;

-- Βοηθητικές συναρτήσεις για τα δικαιώματα ---------------------------
create or replace function public.my_email() returns text
  language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function public.is_parent() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where email = public.my_email() and role = 'parent')
$$;

create or replace function public.my_child_id() returns uuid
  language sql stable security definer set search_path = public as $$
  select child_id from public.members where email = public.my_email() and role = 'child'
$$;

-- Δικαιώματα (Row Level Security) -----------------------------------
alter table public.children         enable row level security;
alter table public.members          enable row level security;
alter table public.categories       enable row level security;
alter table public.learned_keywords enable row level security;
alter table public.transactions     enable row level security;

drop policy if exists children_read  on public.children;
drop policy if exists children_write on public.children;
create policy children_read  on public.children for select using (public.is_parent() or id = public.my_child_id());
create policy children_write on public.children for all using (public.is_parent()) with check (public.is_parent());

drop policy if exists members_read  on public.members;
drop policy if exists members_write on public.members;
create policy members_read  on public.members for select using (public.is_parent() or email = public.my_email());
create policy members_write on public.members for all using (public.is_parent()) with check (public.is_parent());

drop policy if exists categories_read  on public.categories;
drop policy if exists categories_write on public.categories;
create policy categories_read  on public.categories for select using (public.is_parent() or public.my_child_id() is not null);
create policy categories_write on public.categories for all using (public.is_parent()) with check (public.is_parent());

drop policy if exists learned_all on public.learned_keywords;
create policy learned_all on public.learned_keywords for all using (public.is_parent()) with check (public.is_parent());

drop policy if exists transactions_read  on public.transactions;
drop policy if exists transactions_write on public.transactions;
create policy transactions_read  on public.transactions for select using (public.is_parent() or child_id = public.my_child_id());
create policy transactions_write on public.transactions for all using (public.is_parent()) with check (public.is_parent());

-- Ζωντανός συγχρονισμός ανάμεσα στις συσκευές ------------------------
do $$
begin
  alter publication supabase_realtime add table public.transactions, public.children;
exception when duplicate_object then null;
end $$;

-- Αρχικά δεδομένα ----------------------------------------------------
insert into public.categories (name, icon, keywords, sort) values
  ('Φαγητό & σνακ', '🍔', array['σουβλακ', 'πιτσ', 'φαγητ', 'κρεπ', 'μαστιχ', 'τσιχλ', 'γλυκ', 'σοκολατ', 'παγωτ', 'πατατ', 'κουλουρ', 'τοστ', 'μπεργκερ', 'burger', 'καφε', 'χυμ', 'αναψυκτ', 'σνακ', 'μπισκοτ', 'γυρο', 'γυρα', 'κρουασαν', 'τυροπιτ', 'καραμελ', 'νερο', 'κολατσ', 'ντονατ', 'βαφλ', 'φρεντο', 'σαντουιτσ']::text[], 0),
  ('Έξοδος με φίλους', '🧑‍🤝‍🧑', array['εξοδ', 'εβγαιν', 'βγει', 'βγουν', 'φιλ', 'βολτ', 'παρτ', 'παρεα', 'καφετερ', 'πλατει']::text[], 1),
  ('Διασκέδαση', '🎬', array['σινεμ', 'κινηματογραφ', 'ταινι', 'θεατρ', 'συναυλ', 'λουνα', 'μπουλινγκ', 'bowling', 'escape', 'μουσει', 'πεϊντμπολ', 'παιντμπολ']::text[], 2),
  ('Αθλήματα', '⚽', array['μπαλ', 'γηπεδ', 'ποδοσφαιρ', 'μπασκετ', 'γυμναστηρ', 'κολυμβ', 'πισιν', 'τενισ', 'βολει', 'αθλητ', 'προπονησ', 'ποδηλατ', 'σκέιτ', 'σκειτ']::text[], 3),
  ('Ρούχα & αξεσουάρ', '👕', array['ρουχ', 'μπλουζ', 'παντελον', 'παπουτσ', 'καλτσ', 'τσαντ', 'κοσμημ', 'καπελ', 'φουστ', 'φορεμ', 'ζακετ', 'μπουφαν', 'σκουλαρικ', 'βραχιολ']::text[], 4),
  ('Σχολικά', '📚', array['σχολ', 'τετραδ', 'βιβλι', 'στυλ', 'μολυβ', 'φροντιστηρ', 'εκδρομ', 'φωτοτυπ', 'εργασι', 'χαρτικ', 'γομ']::text[], 5),
  ('Gaming & ψηφιακά', '🎮', array['gaming', 'game', 'παιχνιδ', 'fortnite', 'φορτναιτ', 'vbucks', 'playstation', 'πλεισταισιον', 'steam', 'εφαρμογ', 'συνδρομ', 'καρτοκινητ', 'ανανεωσ', 'robux', 'ρομπαξ', 'roblox', 'ρομπλοξ', 'minecraft', 'μαινκραφτ']::text[], 6),
  ('Μεταφορικά', '🚌', array['εισιτηρ', 'λεωφορει', 'μετρο', 'ταξι', 'τραμ', 'τρεν', 'βενζιν', 'πατιν']::text[], 7),
  ('Δώρα', '🎁', array['δωρ', 'γενεθλ', 'γιορτ', 'λουλουδ']::text[], 8),
  ('Περιποίηση', '💇', array['κομμωτ', 'κουρε', 'μαλλι', 'μακιγιαζ', 'νυχ', 'καλλυντ', 'αρωμ', 'κρεμ']::text[], 9),
  ('Άλλο', '🏷️', array[]::text[], 10)
on conflict (name) do nothing;

insert into public.children (name, sort)
select v.name, v.sort from (values ('Ελπίδα', 0), ('Δημήτρης', 1)) as v(name, sort)
where not exists (select 1 from public.children);

-- ΒΗΜΑ 2: τα email των δύο γονιών (με πεζά γράμματα) ------------------
insert into public.members (email, role) values
  ('kkaragianna@gmail.com', 'parent'),
  ('nena.lp@gmail.com',    'parent')
on conflict (email) do nothing;
