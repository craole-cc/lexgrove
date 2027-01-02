-- Lexgrove schema + Row Level Security (Postgres/Supabase option, deferred;
-- SQLite is the canonical local store — see documentation/next/database.md)
-- Apply: paste into the Supabase SQL editor, run `psql $DATABASE_URL -f data/internal/schema.sql`,
-- or copy into supabase/migrations/ and use `supabase db push`.
create extension if not exists "pgcrypto";

create extension if not exists "pg_trgm";

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin (uid uuid) returns boolean language sql security definer
set
  search_path = public as $$
  select exists (select 1 from public.roles r where r.user_id = uid and r.role = 'admin');
$$;

create or replace function public.touch_updated_at () returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles & roles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  goal text not null default 'general' check (goal in ('exam', 'work', 'travel', 'general')),
  native_language text not null default 'es',
  level text not null default 'A2' check (level in ('A1', 'A2', 'B1', 'B2', 'C1')),
  daily_minutes int not null default 10 check (daily_minutes in (5, 10, 20)),
  timezone text not null default 'UTC',
  last_study_day date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_touch
before update on public.profiles for each row
execute function public.touch_updated_at ();

create trigger trg_roles_touch
before update on public.roles for each row
execute function public.touch_updated_at ();

-- Prevent learners escalating their own role via the profiles table.
create or replace function public.guard_profile_role () returns trigger language plpgsql security definer
set
  search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin(auth.uid()) then
    raise exception 'Only admins can change roles';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role on public.profiles;

create trigger trg_guard_profile_role
before update of role on public.profiles for each row
execute function public.guard_profile_role ();

-- New sign-ups get a profile + default role automatically.
create or replace function public.handle_new_user () returns trigger language plpgsql security definer
set
  search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, 'learner'), '@', 1))
  )
  on conflict (id) do nothing;
  insert into public.roles (user_id, role) values (new.id, 'user')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users for each row
execute function public.handle_new_user ();

-- ---------------------------------------------------------------------------
-- Content: words, examples, translations
-- ---------------------------------------------------------------------------
create table if not exists public.words (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  headword text not null,
  type text not null check (type in ('phrasal', 'vocab', 'idiom')),
  ipa text,
  pos text not null default '',
  definition text not null,
  cefr_level text not null check (cefr_level in ('A1', 'A2', 'B1', 'B2', 'C1')),
  topic text not null default 'general',
  is_phrasal boolean not null default false,
  separable boolean,
  transitive text check (
    transitive in ('transitive', 'intransitive', 'both')
  ),
  register text check (register in ('informal', 'formal', 'neutral')),
  usage_note text,
  origin text,
  published boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_words_published_cefr on public.words (published, cefr_level);

create index if not exists idx_words_type_topic on public.words (type, topic);

create index if not exists idx_words_headword_trgm on public.words using gin (headword gin_trgm_ops);

create trigger trg_words_touch
before update on public.words for each row
execute function public.touch_updated_at ();

create table if not exists public.word_examples (
  id uuid primary key default gen_random_uuid(),
  word_id uuid not null references public.words (id) on delete cascade,
  sentence text not null,
  is_primary boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_word_examples_word on public.word_examples (word_id, sort_order);

create table if not exists public.word_translations (
  id uuid primary key default gen_random_uuid(),
  word_id uuid not null references public.words (id) on delete cascade,
  language text not null,
  translation text not null,
  created_at timestamptz not null default now(),
  unique (word_id, language)
);

create index if not exists idx_word_translations_word_lang on public.word_translations (word_id, language);

-- ---------------------------------------------------------------------------
-- Collections (historical table names: decks, deck_words)
-- ---------------------------------------------------------------------------
create table if not exists public.decks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  category text not null default 'general',
  cefr_level text check (cefr_level in ('A1', 'A2', 'B1', 'B2', 'C1')),
  goal text check (goal in ('exam', 'work', 'travel', 'general')),
  published boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_decks_touch
before update on public.decks for each row
execute function public.touch_updated_at ();

create table if not exists public.deck_words (
  deck_id uuid not null references public.decks (id) on delete cascade,
  word_id uuid not null references public.words (id) on delete cascade,
  sort_order int not null default 0,
  primary key (deck_id, word_id)
);

-- ---------------------------------------------------------------------------
-- Learner-owned data
-- ---------------------------------------------------------------------------
create table if not exists public.user_word_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  word_id uuid not null references public.words (id) on delete cascade,
  stability numeric not null default 0,
  difficulty numeric not null default 5,
  due_at timestamptz not null default now(),
  state text not null default 'new' check (
    state in ('new', 'learning', 'review', 'relearning')
  ),
  reps int not null default 0,
  lapses int not null default 0,
  last_review timestamptz,
  interval_days numeric not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, word_id)
);

create index if not exists idx_uws_due on public.user_word_state (user_id, due_at);

create trigger trg_uws_touch
before update on public.user_word_state for each row
execute function public.touch_updated_at ();

create table if not exists public.review_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  word_id uuid not null references public.words (id) on delete cascade,
  rating int not null check (rating in (1, 2, 3, 4)),
  reviewed_at timestamptz not null default now(),
  duration_ms int not null default 0,
  mode text not null default 'study',
  correct boolean not null default false
);

create index if not exists idx_review_logs_user_time on public.review_logs (user_id, reviewed_at desc);

create index if not exists idx_review_logs_word_wrong on public.review_logs (word_id)
where
  correct = false;

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  cards_reviewed int not null default 0,
  correct int not null default 0,
  accuracy numeric,
  duration_ms int
);

-- ---------------------------------------------------------------------------
-- Achievements & challenges
-- ---------------------------------------------------------------------------
create table if not exists public.achievements (
  id text primary key,
  title text not null,
  description text not null,
  icon text not null default 'Trophy'
);

insert into
  public.achievements (id, title, description, icon)
values
  (
    'first-steps',
    'First Steps',
    'Review your first card',
    'Footprints'
  ),
  (
    'first-100',
    'First 100 Words',
    'Review 100 cards in total',
    'Trophy'
  ),
  (
    'century-words',
    'Word Explorer',
    'Review 50 different words',
    'Compass'
  ),
  (
    'streak-7',
    '7-Day Streak',
    'Study 7 days in a row',
    'Flame'
  ),
  (
    'streak-30',
    'Unstoppable',
    'Study 30 days in a row',
    'Rocket'
  ),
  (
    'master-25',
    'Master Builder',
    'Master 25 words',
    'Crown'
  ),
  (
    'master-100',
    'Vocabulary Giant',
    'Master 100 words',
    'Gem'
  ),
  (
    'perfect-round',
    'Perfect Round',
    'Finish a study session with 100% accuracy',
    'Target'
  ),
  (
    'speed-20',
    'Speed Demon',
    'Score 20+ in the speed round',
    'Zap'
  ),
  (
    'speed-35',
    'Lightning',
    'Score 35+ in the speed round',
    'Bolt'
  ),
  (
    'sessions-20',
    'Committed Learner',
    'Complete 20 study sessions',
    'BookOpen'
  ),
  (
    'daily-5',
    'Daily Regular',
    'Complete 5 daily challenges',
    'CalendarCheck'
  )
on conflict (id) do nothing;

create table if not exists public.user_achievements (
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_id text not null references public.achievements (id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table if not exists public.daily_challenges (
  challenge_date date primary key,
  questions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.challenge_results (
  user_id uuid not null references auth.users (id) on delete cascade,
  challenge_date date not null references public.daily_challenges (challenge_date) on delete cascade,
  score int not null,
  total int not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, challenge_date)
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

alter table public.roles enable row level security;

alter table public.words enable row level security;

alter table public.word_examples enable row level security;

alter table public.word_translations enable row level security;

alter table public.decks enable row level security;

alter table public.deck_words enable row level security;

alter table public.user_word_state enable row level security;

alter table public.review_logs enable row level security;

alter table public.study_sessions enable row level security;

alter table public.achievements enable row level security;

alter table public.user_achievements enable row level security;

alter table public.daily_challenges enable row level security;

alter table public.challenge_results enable row level security;

alter table public.contact_messages enable row level security;

-- profiles: own read/update; admins read all
drop policy if exists "profiles select own or admin" on public.profiles;

create policy "profiles select own or admin" on public.profiles for
select
  using (
    id = auth.uid ()
    or public.is_admin (auth.uid ())
  );

drop policy if exists "profiles update own" on public.profiles;

create policy "profiles update own" on public.profiles
for update
  using (id = auth.uid ())
with
  check (id = auth.uid ());

drop policy if exists "profiles insert own" on public.profiles;

create policy "profiles insert own" on public.profiles for insert
with
  check (id = auth.uid ());

-- roles: own read; only admins manage
drop policy if exists "roles select own or admin" on public.roles;

create policy "roles select own or admin" on public.roles for
select
  using (
    user_id = auth.uid ()
    or public.is_admin (auth.uid ())
  );

drop policy if exists "roles admin manage" on public.roles;

create policy "roles admin manage" on public.roles for all using (public.is_admin (auth.uid ()))
with
  check (public.is_admin (auth.uid ()));

-- words: published is public; admins full access
drop policy if exists "words select published or admin" on public.words;

create policy "words select published or admin" on public.words for
select
  using (
    published = true
    or public.is_admin (auth.uid ())
  );

drop policy if exists "words admin manage" on public.words;

create policy "words admin manage" on public.words for all using (public.is_admin (auth.uid ()))
with
  check (public.is_admin (auth.uid ()));

-- examples & translations follow their word's visibility
drop policy if exists "examples select via word" on public.word_examples;

create policy "examples select via word" on public.word_examples for
select
  using (
    exists (
      select
        1
      from
        public.words w
      where
        w.id = word_id
        and (
          w.published = true
          or public.is_admin (auth.uid ())
        )
    )
  );

drop policy if exists "examples admin manage" on public.word_examples;

create policy "examples admin manage" on public.word_examples for all using (public.is_admin (auth.uid ()))
with
  check (public.is_admin (auth.uid ()));

drop policy if exists "translations select via word" on public.word_translations;

create policy "translations select via word" on public.word_translations for
select
  using (
    exists (
      select
        1
      from
        public.words w
      where
        w.id = word_id
        and (
          w.published = true
          or public.is_admin (auth.uid ())
        )
    )
  );

drop policy if exists "translations admin manage" on public.word_translations;

create policy "translations admin manage" on public.word_translations for all using (public.is_admin (auth.uid ()))
with
  check (public.is_admin (auth.uid ()));

-- decks
drop policy if exists "decks select published or admin" on public.decks;

create policy "decks select published or admin" on public.decks for
select
  using (
    published = true
    or public.is_admin (auth.uid ())
    or created_by = auth.uid ()
  );

drop policy if exists "decks create own or admin" on public.decks;

create policy "decks create own or admin" on public.decks for insert
with
  check (
    public.is_admin (auth.uid ())
    or created_by = auth.uid ()
  );

drop policy if exists "decks update own or admin" on public.decks;

create policy "decks update own or admin" on public.decks
for update
  using (
    public.is_admin (auth.uid ())
    or created_by = auth.uid ()
  )
with
  check (
    public.is_admin (auth.uid ())
    or created_by = auth.uid ()
  );

drop policy if exists "deck_words select via deck" on public.deck_words;

create policy "deck_words select via deck" on public.deck_words for
select
  using (
    exists (
      select
        1
      from
        public.decks d
      where
        d.id = deck_id
        and (
          d.published = true
          or public.is_admin (auth.uid ())
          or d.created_by = auth.uid ()
        )
    )
  );

drop policy if exists "deck_words manage via deck" on public.deck_words;

create policy "deck_words manage via deck" on public.deck_words for all using (
  exists (
    select
      1
    from
      public.decks d
    where
      d.id = deck_id
      and (
        public.is_admin (auth.uid ())
        or d.created_by = auth.uid ()
      )
  )
)
with
  check (
    exists (
      select
        1
      from
        public.decks d
      where
        d.id = deck_id
        and (
          public.is_admin (auth.uid ())
          or d.created_by = auth.uid ()
        )
    )
  );

-- learner-owned tables: strictly own rows (admins may read aggregates via service role)
drop policy if exists "user_word_state own all" on public.user_word_state;

create policy "user_word_state own all" on public.user_word_state for all using (user_id = auth.uid ())
with
  check (user_id = auth.uid ());

drop policy if exists "review_logs own all" on public.review_logs;

create policy "review_logs own all" on public.review_logs for all using (user_id = auth.uid ())
with
  check (user_id = auth.uid ());

drop policy if exists "study_sessions own all" on public.study_sessions;

create policy "study_sessions own all" on public.study_sessions for all using (user_id = auth.uid ())
with
  check (user_id = auth.uid ());

drop policy if exists "achievements select all" on public.achievements;

create policy "achievements select all" on public.achievements for
select
  using (true);

drop policy if exists "user_achievements own all" on public.user_achievements;

create policy "user_achievements own all" on public.user_achievements for all using (user_id = auth.uid ())
with
  check (user_id = auth.uid ());

drop policy if exists "daily_challenges select all" on public.daily_challenges;

create policy "daily_challenges select all" on public.daily_challenges for
select
  using (true);

drop policy if exists "daily_challenges admin manage" on public.daily_challenges;

create policy "daily_challenges admin manage" on public.daily_challenges for all using (public.is_admin (auth.uid ()))
with
  check (public.is_admin (auth.uid ()));

drop policy if exists "challenge_results own all" on public.challenge_results;

create policy "challenge_results own all" on public.challenge_results for all using (user_id = auth.uid ())
with
  check (user_id = auth.uid ());

-- contact messages: anyone may submit (server validates + rate-limits); only admins read
drop policy if exists "contact insert anyone" on public.contact_messages;

create policy "contact insert anyone" on public.contact_messages for insert
with
  check (
    char_length(message) between 1 and 5000
    and char_length(email) <= 254
  );

drop policy if exists "contact select admin" on public.contact_messages;

create policy "contact select admin" on public.contact_messages for
select
  using (public.is_admin (auth.uid ()));
