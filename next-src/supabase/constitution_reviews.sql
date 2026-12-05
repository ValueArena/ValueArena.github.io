-- Reviews submitted from valuearena.github.io/contribute/.
-- Run once in the Supabase SQL editor of the project ValueArena signs in with.
-- Anyone can submit; nobody can read reviews through the public key. Read and
-- export them from the Supabase dashboard (Table editor -> constitution_reviews -> Export).

create table if not exists public.constitution_reviews (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  constitution_id text not null check (char_length(constitution_id) <= 80),
  constitution_version text not null check (char_length(constitution_version) <= 20),
  source_commit text not null check (char_length(source_commit) <= 64),
  ratings jsonb not null,
  criteria jsonb not null,
  guidelines_comment text check (char_length(guidelines_comment) <= 5000),
  missing text check (char_length(missing) <= 5000),
  comments text check (char_length(comments) <= 10000),
  reviewer_name text check (char_length(reviewer_name) <= 200),
  reviewer_email text check (char_length(reviewer_email) <= 200),
  background text[] not null default '{}',
  familiarity smallint check (familiarity between 1 and 5),
  acknowledge boolean not null default false,
  check (pg_column_size(criteria) < 100000 and pg_column_size(ratings) < 2000)
);

alter table public.constitution_reviews enable row level security;

drop policy if exists "Anyone can submit a review" on public.constitution_reviews;
create policy "Anyone can submit a review"
  on public.constitution_reviews for insert
  to anon, authenticated
  with check (true);

-- No select, update or delete policies: submissions are write-only from the site.
