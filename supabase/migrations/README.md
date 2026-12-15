# SQL that has been run against the databases

There is no migration tool. Changes to the database are pasted into
Supabase -> SQL Editor by hand, in **both** projects (real and test). This folder is
the record of that SQL, in order, so the two projects can be compared and a new
one rebuilt. `../schema.sql` is the finished result, for a brand-new project.

Every file is safe to run twice. Whenever the database changes, add the next
numbered file here **and** update `../schema.sql` in the same change.

Anything before 001 (the original tables and the `increment_word_answer`
function) predates this record; it is described in `../schema.sql`.

| File | What it does | Real project | Test project |
| --- | --- | --- | --- |
| 001_add_owner_columns.sql | owner column on words and tags | run | built from schema.sql |
| 002_assign_owner_and_secure.sql | assign owner, per-person tags, security rules | run | built from schema.sql |
| 003_drop_open_policies.sql | remove the old open policies | run | not needed (never had them) |
| 004_require_owner.sql | owner column mandatory | reported done — verify (query below) | built from schema.sql |
| 005_indexes.sql | three indexes | run | run |
| 006_study_groups_tables.sql | groups, group_members, word_groups, word_progress tables + helper functions | run (confirmed 2026-09-26) | run |
| 007_expand_word_visibility.sql | broadens words/word_links/word_tags RLS to include shared-group access | run (confirmed 2026-09-26: separate insert/select/update/delete policies) | run |
| 008_migrate_word_progress_data.sql | backfills word_progress from words' existing counters | run (confirmed 2026-09-26: strict check below returned 0 missing) | run |
| 009_drop_word_count_columns.sql | drops words.correct_count/wrong_count + increment_word_answer — **run only after confirming the new backend is deployed and working** | not run | not run |
| 010_group_member_emails.sql | adds group_member_emails() so a member can see who else is in a group | run (confirmed 2026-09-26) | run |
| 011_unique_word_per_person.sql | one person can't save the same Serbian word twice (check for existing duplicates first — query in the file) | run (2026-09-26, no duplicates found first) | run |
| 012_word_topics.sql | topics on words (food, transport...), shared with the group like links — **run in the test project first** | not run | not run |

Update the two right-hand columns when a file is run.

**006 → 007 → 008 should run together, right before deploying the matching
backend** — see 007's own header comment for why (it changes behavior for the
*old* backend too, not just new code). 009 is separate on purpose: run it only
once the new backend is confirmed live, same as 004 deferring `NOT NULL`.

## Checks

Owner column mandatory (004) — `is_nullable` should be `NO` for both rows:

```sql
select table_name, is_nullable from information_schema.columns
where table_schema = 'public' and column_name = 'user_id' and table_name in ('words', 'tags');
```

Only the four per-person policies should exist (003):

```sql
select tablename, policyname from pg_policies where schemaname = 'public' order by 1, 2;
```

Indexes present (005):

```sql
select indexname from pg_indexes where schemaname = 'public' order by 1;
```

Study-group policies present (007) — `words` should show separate
insert / select / update / delete policies (not one `for all`):

```sql
select policyname, cmd from pg_policies
where schemaname = 'public' and tablename = 'words' order by 1;
```

Practice stats copied over (008) — should return 0 (words that have old
practice counts but no matching per-person stats row for their owner):

```sql
select count(*) as missing
from words w
where coalesce(w.correct_count, 0) + coalesce(w.wrong_count, 0) > 0
  and not exists (
    select 1 from word_progress p where p.word_id = w.id and p.user_id = w.user_id
  );
```
