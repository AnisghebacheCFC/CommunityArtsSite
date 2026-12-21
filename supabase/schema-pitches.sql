-- Optional. Run in the Supabase SQL editor before pitches can be stored directly.
-- Until this table exists, /pitch/ falls back to a pre-filled email.

create table if not exists public.journal_pitches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.journal_pitches enable row level security;

drop policy if exists "public can submit journal pitches" on public.journal_pitches;
create policy "public can submit journal pitches"
on public.journal_pitches
for insert
to anon, authenticated
with check (
  char_length(name) between 1 and 120
  and char_length(email) between 3 and 180
  and char_length(body) between 1 and 20000
);
