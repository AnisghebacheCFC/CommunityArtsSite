-- Optional. Run in the Supabase SQL editor before pitches can be stored directly.
-- Until this table exists, /pitch/ falls back to a pre-filled email.

create table if not exists public.journal_pitches (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('pitch', 'draft')),
  name text not null,
  email text not null,
  background text,
  subject text not null,
  byline_role text not null check (byline_role in ('Community Reporter', 'Contributing Writer', 'Photographer')),
  pitch text,
  headline text,
  story text,
  consent boolean not null check (consent = true),
  created_at timestamptz not null default now()
);

alter table public.journal_pitches enable row level security;

drop policy if exists "public can submit journal pitches" on public.journal_pitches;
create policy "public can submit journal pitches"
on public.journal_pitches
for insert
to anon, authenticated
with check (
  consent = true
  and char_length(name) between 1 and 120
  and char_length(email) between 3 and 180
  and char_length(subject) between 1 and 180
);
