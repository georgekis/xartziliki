-- =====================================================================
--  Αναβάθμιση 3: ρόλοι
--    admin    = διαχειριστής: τα πάντα + ορίζει ποιος έχει πρόσβαση
--    parent   = γονιός: τα πάντα, εκτός από την πρόσβαση
--    relative = συγγενής (π.χ. παππούς): ΜΟΝΟ τις δικές του καταχωρήσεις
--    child    = παιδί: μόνο ανάγνωση των δικών του
--
--  ΠΡΙΝ το τρέξετε: στη γραμμή με το «ΒΑΛΤΕ_ΕΔΩ_ΤΟ_EMAIL_ΣΑΣ» γράψτε το
--  email του διαχειριστή (με πεζά). Χρειάζεται να έχει τρέξει το 002_givers.sql.
-- =====================================================================

-- Επιτρεπτοί ρόλοι
alter table public.members drop constraint if exists members_role_check;
alter table public.members add constraint members_role_check
  check (role in ('admin', 'parent', 'relative', 'child'));

-- Βοηθητικές συναρτήσεις ----------------------------------------------
create or replace function public.my_role() returns text
  language sql stable security definer set search_path = public as $$
  select role from public.members where email = public.my_email()
$$;

-- «Γονιός» για όλα τα δικαιώματα σημαίνει admin ή parent.
create or replace function public.is_parent() returns boolean
  language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('admin', 'parent'), false)
$$;

create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'admin', false)
$$;

create or replace function public.is_relative() returns boolean
  language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'relative', false)
$$;

-- Το «Από» του συνδεδεμένου χρήστη (από τον πίνακα givers, μέσω email).
create or replace function public.my_giver_id() returns uuid
  language sql stable security definer set search_path = public as $$
  select id from public.givers where email = public.my_email()
$$;

-- Πρόσβαση: μόνο ο διαχειριστής την αλλάζει ----------------------------
drop policy if exists members_write on public.members;
create policy members_write on public.members for all using (public.is_admin()) with check (public.is_admin());

-- Ο συγγενής βλέπει παιδιά, κατηγορίες, ονόματα και λέξεις (για τη φόρμα και τη φωνή)
drop policy if exists children_read on public.children;
create policy children_read on public.children for select
  using (public.is_parent() or public.is_relative() or id = public.my_child_id());

drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select
  using (public.is_parent() or public.is_relative() or public.my_child_id() is not null);

drop policy if exists givers_read on public.givers;
create policy givers_read on public.givers for select
  using (public.is_parent() or public.is_relative() or public.my_child_id() is not null);

drop policy if exists learned_read_relative on public.learned_keywords;
create policy learned_read_relative on public.learned_keywords for select using (public.is_relative());

-- Καταχωρήσεις του συγγενή: μόνο δικές του, πάντα με το δικό του «Από»
drop policy if exists transactions_read on public.transactions;
create policy transactions_read on public.transactions for select using (
  public.is_parent()
  or child_id = public.my_child_id()
  or (public.is_relative() and given_by = public.my_email())
);

drop policy if exists transactions_relative_insert on public.transactions;
drop policy if exists transactions_relative_update on public.transactions;
drop policy if exists transactions_relative_delete on public.transactions;
create policy transactions_relative_insert on public.transactions for insert with check (
  public.is_relative() and given_by = public.my_email() and giver_id is not distinct from public.my_giver_id()
);
create policy transactions_relative_update on public.transactions for update
  using (public.is_relative() and given_by = public.my_email())
  with check (public.is_relative() and given_by = public.my_email() and giver_id is not distinct from public.my_giver_id());
create policy transactions_relative_delete on public.transactions for delete
  using (public.is_relative() and given_by = public.my_email());

-- Ο διαχειριστής --------------------------------------------------------
do $$
declare
  admin_email text := lower(trim('ΒΑΛΤΕ_ΕΔΩ_ΤΟ_EMAIL_ΣΑΣ'));
begin
  if exists (select 1 from public.members where role = 'admin') then
    return; -- υπάρχει ήδη διαχειριστής
  end if;
  if admin_email like '%βαλτε%' or admin_email not like '%@%' then
    raise exception 'Γράψτε το email του διαχειριστή στη θέση του «ΒΑΛΤΕ_ΕΔΩ_ΤΟ_EMAIL_ΣΑΣ» και τρέξτε ξανά.';
  end if;
  update public.members set role = 'admin', child_id = null where email = admin_email;
  if not found then
    raise exception 'Το email % δεν υπάρχει στον πίνακα members.', admin_email;
  end if;
end $$;
