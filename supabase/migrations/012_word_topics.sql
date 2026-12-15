-- 012: topics on words, shared with the group
--
-- A topic ("hrana", "prevoz", "kod lekara"...) is part of the word itself,
-- like a link between two words: everyone who can see the word sees its
-- topics, so a word shared to a study group shows under the same topic for
-- every member. That's the difference from tags, which stay personal.
--
-- `topic` is the topic's short name (the built-in ones are listed in
-- src/topics.js). A word can be in more than one topic.
--
-- Safe to run twice. Run it in the TEST project first, try the app there
-- (./run_dev.sh), and only then in the real project — before deploying the
-- version of the app that has the Topics tab. (An older app ignores this
-- table, and the new app still starts without it, so the order is forgiving,
-- but topics only save once this has run.)

create table if not exists public.word_topics (
  word_id    uuid not null references public.words(id) on delete cascade,
  topic      text not null check (length(topic) between 1 and 50),
  created_at timestamptz not null default now(),
  primary key (word_id, topic)
);

-- Same rule as word_links: whoever can see the word (its owner, or anyone in
-- a group it is shared to) can see and change its topics.
alter table public.word_topics enable row level security;
drop policy if exists "topics follow the word" on public.word_topics;
create policy "topics follow the word" on public.word_topics
  for all
  using (public.word_is_visible(word_id))
  with check (public.word_is_visible(word_id));

-- Check: should return one row, "topics follow the word".
--   select policyname from pg_policies where tablename = 'word_topics';
