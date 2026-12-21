-- Run in the Supabase SQL editor. Does not change existing reaction rows.
-- Displayed count = visitor rows in journal_reactions + the stored offset.
-- Empty {} keeps historical posts on visitor counts only.

alter table public.journal_entries
  add column if not exists reaction_counts jsonb not null default '{}'::jsonb;
