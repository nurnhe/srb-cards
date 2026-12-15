# Serbian Cards — project context

A personal Serbian↔Russian vocabulary flashcard app. Kira is learning Serbian;
this app stores her vocabulary and quizzes her on it.

## Stack

- React, built with Vite: `src/App.jsx` is the app shell and data handling; the
  screens and shared pieces are in their own files (see "Key conventions")
- Styling: inline styles + Tailwind CSS v3 utility classes. Tailwind is a real
  build dependency (`tailwind.config.js`, `postcss.config.js`, `src/index.css`) —
  it used to be loaded from `cdn.tailwindcss.com`, which isn't meant for
  production. The release `Dockerfile` copies both config files into the build
  stage; if you add another config file the build needs, copy it there too or the
  live site comes out unstyled. Kept on v3 on purpose: v4 changes defaults
  (borders, rings) and would shift the layout.
- Phone install: the site is an installable web app (PWA). `public/` holds the
  home-screen manifest (`manifest.webmanifest`) and icons (`icon.svg` is the
  source; the PNGs were rendered from it), linked from `index.html`. No service
  worker on purpose: every screen needs the API anyway, and a cache would risk
  phones showing an old version after a deploy. The `Dockerfile` copies
  `public/` into the build stage; without it the icons go missing.
- Pronunciation font: the IPA line (`IpaText`) uses its own font, `SRB IPA`
  (`public/fonts/noto-sans-mono-ipa.woff2`, declared in `src/index.css`) — a
  cut-down Noto Sans Mono (SIL Open Font License). JetBrains Mono has none of
  the IPA symbols, and Android phones showed them as empty boxes.
- Backend: Node + Express in `backend/`, talks to Supabase with
  `@supabase/supabase-js`. The browser never touches the database directly for
  data — it calls `/api/*` through `src/api.js`. It does talk to Supabase Auth
  directly, for sign-in only (`src/supabaseClient.js`).
- Data: Supabase (Postgres), with row-level security enforcing per-user
  isolation — see "Auth and per-user data" below.
- Hosting: production is **https://srb.cloudopen.space/** — the backend
  refactor is merged into `main` and that's what's running there. Deploy is
  **manual**: pushing to `main` does not auto-deploy anything. There is no
  Netlify deploy anymore.

There is one `Dockerfile`, at the repo root, covering both ways of running the
app: `--target dev` builds the development image (what `run_dev.sh` uses), and
the plain build produces the release image — built site plus API in one
container, see "Running the release version in Docker" below.

### Auth and per-user data

Real accounts now, via Supabase Auth (email + password) — not the old single
shared household password. Each user's words/tags are their own, enforced at
the database level by row-level security (RLS), not just by app-code
filtering (see "Database schema" below for the actual policies).

- **Sign in with Google** ("Настави са Google налогом" on the login form,
  `signInWithOAuth` in `src/Auth.jsx`). A first Google sign-in creates the
  account on the spot — that's the only self-service sign-up, and it works only
  while Supabase → Authentication → Sign In / Providers → "Allow new users to
  sign up" is on (turning that on also lets anyone create an email account
  through Supabase's API, though the app has no form for it). Google sends the
  person back to `window.location.origin`, so every domain the app runs on
  (srb.cloudopen.space, learn.serbiasafe.space, localhost) must be in
  Supabase's Redirect URLs. Setup lives outside the code: a Google Cloud OAuth
  client whose redirect URI is `https://<project>.supabase.co/auth/v1/callback`,
  and its ID + secret entered under Supabase → Authentication → Providers →
  Google — in the real and the test project separately. Supabase links a Google
  sign-in to an existing email account with the same address. A failed Google
  sign-in comes back with `error_description` in the address, which the login
  form shows (`readSignInError`).
- **Email accounts are invite-only.** Kira creates every email account herself
  in the Supabase Dashboard (Authentication → Users → Add User, auto-confirm
  checked) and relays the initial password to that person directly — there's
  no sign-up UI. Locked-out users use "Заборављена лозинка?" on the login
  form: Supabase's built-in email sender mails a link (`resetPasswordForEmail`,
  `redirectTo` = the site's own address, which must be listed under Supabase →
  Authentication → URL Configuration → Redirect URLs), and following it lands
  on `NewPasswordGate` in `App.jsx` (flagged by the `PASSWORD_RECOVERY` event
  or `type=recovery` in the address) to pick a new password. Accounts can also
  be created with the dashboard's **Invite user** (Authentication → Users): the
  emailed link signs the person in with no password set, and `type=invite` in
  the address shows the same screen with a welcome line so they choose one. The
  invite email's wording can be edited under Authentication → Email Templates.
  The built-in sender only allows a few emails per hour.
- The login screens (`LoginGate`, `NewPasswordGate`) live in `src/Auth.jsx`; fonts
  and the font-loading hook are in `src/theme.js`.
- Small shared components live in `src/components/` (`IpaText`, `PronounceButton`,
  `InflectionTables`, `VariantsEditor`, `WordStats`, `Pills`). The three big
  screens are `src/AddWord.jsx`, `src/WordsList.jsx` and `src/Practice.jsx`.
  `App.jsx` now holds only the app shell (`App`, `Header`, `TabBar`) and the data
  handling for words and tags.
- **`backend/src/auth.js`**'s `requireAuth` middleware reads the
  `Authorization: Bearer <token>` header the frontend sends, and builds a
  **fresh Supabase client per request** using the `anon` key with that token
  attached (`req.supabase`). That's what makes RLS evaluate as *that specific
  user* rather than as an admin key — every route handler queries through
  `req.supabase`, not a shared client, and needs no manual `.eq('user_id', …)`
  filtering because RLS already scopes what's visible. `req.userId` is also
  set, for the few inserts that must stamp `user_id` explicitly (see schema
  section — it's not a DB default).
  - Gotcha worth knowing if this code gets touched again: verifying the token
    requires `userClient.auth.getUser(token)` with the token passed
    explicitly. Calling `getUser()` with no argument reads the client's own
    internal session state, which a freshly-built per-request client never
    has — every request would 401.
  - That `getUser()` call is a real network round trip to Supabase Auth —
    measured at ~70-160ms, occasionally much more. `backend/src/authCache.js`
    caches token → user id for 60 seconds so a burst of same-token requests
    (an import, the part-of-speech pass — one request per word) only pays that
    cost once. Accepted trade-off: a just-revoked token can still be accepted
    for up to 60s here, but that's no looser than what already happens one
    layer down — every data query still goes through PostgREST, which
    validates the same JWT's signature/expiry itself and enforces RLS from
    its own claims, independent of this cache.
- **`src/supabaseClient.js`** builds a browser Supabase client (`getSupabase()`,
  created once after fetching the URL and anon key from `/api/config`) used
  *only* for auth (`signInWithPassword`, `signOut`, `getSession`,
  `onAuthStateChange`) — not for data. The app still calls its own Express
  backend for every data operation via `src/api.js`, which reads
  `supabase.auth.getSession()` fresh on every request and sends the
  session's access token as the `Authorization` header.
- The `anon` key (`SUPABASE_ANON_KEY`, also served to the browser through
  `GET /api/config`) is the one Supabase key that's *designed* to be public —
  RLS is what actually protects the data, not secrecy of this key. There is
  no `service_role` key anywhere in this app anymore (it bypassed RLS
  entirely, which is exactly the opposite of what per-user isolation needs);
  don't reintroduce one.

Keep the ports bound to localhost in Docker regardless — which is why
`run_dev.sh` publishes them on `127.0.0.1` only — this app still has no
public-facing rate-limiting or abuse protection.

## Local dev

Everything runs in one Docker container — the Vite dev server and the API side
by side, with this folder mounted inside so edits are live:

```
cp .env.example .env.test   # fill in the TEST project's URL + anon key
./run_dev.sh                # http://localhost:5173, test database
```

`./run_dev.sh` builds the image if it is missing, then creates the container if
it does not exist or starts it if it does. Other flags:

- `--rebuild` — rebuild the image. **Needed after any change to a
  `package.json`**, because dependencies are installed into the image, not into
  the mounted folder.
- `--recreate` — throw the container away and make a fresh one. **Needed after
  editing `.env`**, since Docker only reads it when the container is created.
- `--stop` — stop it.

The backend runs under `node --watch` so it restarts itself on a file change —
usually. Docker's file-sharing on macOS occasionally drops that change
notification, most often for a **newly created file**, leaving the backend
serving old code indefinitely with nothing in the logs to say so (confirmed
once: a change sat unpicked-up for 21 hours). If a backend change doesn't
seem to be taking effect, don't assume the code is wrong — check
`docker logs srb-cards-dev` for a recent "Restarting" / "API listening" line,
and if there isn't one, `./run_dev.sh --recreate` to force a fresh start.

`.env` is gitignored. Write values **without quotes** — Docker reads the file
itself and treats quotes as part of the value.

**Local dev uses the separate TEST Supabase project by default**, so nothing
you try can touch real words:

```
./run_dev.sh           # test database (.env.test) — prints a TEST banner
./run_dev.sh --real    # the REAL production database (.env) — prints a warning
```

The two never run together. Use `--real` only to look at actual words or to
check something on real data.

`.env.test` has the same three settings as `.env` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `PORT`), pointing at the test project
(both files are gitignored). `supabase/schema.sql` builds the whole schema in a
fresh project — **keep it in step with any schema change to production**, and
run each schema change in both projects. Test accounts are created by hand in
the test project's dashboard, like real ones.

Running without Docker also works (`npm install && npm run dev` plus
`cd backend && npm install && npm start`), but the backend **requires Node 22+** —
`@supabase/supabase-js` crashes on boot under Node 20 for want of a native
`WebSocket`. The container pins `node:22-alpine`, so `./run_dev.sh` is the path
that always works.

Deploy to production (https://srb.cloudopen.space/) is a **manual step Kira
does herself** — pushing to `main` does not trigger anything automatically.
Don't tell her a merge is "live"; it's live once she's deployed it. See
"Running the release version in Docker" below for the release build itself —
that's the image that ends up running in production.

## The API

`src/api.js` (browser) → `/api/*` → `backend/src/routes/*` → Supabase. In dev
the frontend uses relative URLs and Vite proxies `/api` to port 3000
(`vite.config.js`). The production build doesn't need `VITE_API_URL` either —
the release container serves the site and the API from the same origin (see
"Running the release version in Docker" below) — it exists only for the case
of running the frontend and backend on genuinely separate hosts.

| Endpoint | Does |
| --- | --- |
| `GET /api/vocabulary` | Everything on startup: words (each with `relatedIds` + `tagIds` already attached) and tags, in one request |
| `POST /api/words` | Add a word; returns the saved row |
| `PATCH /api/words/:id` | Edit a word; returns the saved row |
| `POST /api/words/:id/answer` | Record a practice answer (`{correct}`); returns the new counts |
| `DELETE /api/words/:id` | Delete a word (links and tags go with it via DB cascade) |
| `POST /api/links` | Link two words (writes both directions) |
| `DELETE /api/links?a=&b=` | Unlink two words |
| `POST /api/words/:id/tags` | Tag by name, creating the tag if needed; returns the tag |
| `DELETE /api/words/:wordId/tags/:tagId` | Remove a tag from a word |
| `POST /api/words/:id/topics` | Put a word into a topic (`{topic}`); returns `{topic}` |
| `DELETE /api/words/:id/topics/:topic` | Take a word out of a topic |
| `GET /api/health` | Liveness check |
| `GET /api/config` | Public Supabase URL + anon key for the browser's sign-in (no login needed) |

Conventions worth keeping:
- Each `src/api.js` function resolves to `{ data, error }` — the same shape
  supabase-js used, which is why the call sites in `App.jsx` barely changed. The
  wrapper catches network failures too, so nothing throws at a call site.
- `sr`/`ru` are lowercased **on the server** (`backend/src/http.js`), so that
  rule lives in one place. Routes return the saved fields and the browser
  patches its state from that rather than re-deriving it — for most tables
  that's genuinely the row Postgres saved; `words`' create/edit routes build
  the response from what they already know instead of reading the row back
  (see the RLS + `RETURNING` gotcha in the schema notes below for why).
- Text length is capped on the server (`LIMITS` in `backend/src/http.js`): sr
  100, ru 300, example 500, tag name 50, group name 100 characters — over the
  limit is a 400 before the database is touched. Saving a second word with the
  same Serbian spelling (per person, case-insensitive) is refused by a unique
  index (migration `011`) and answered 409; the browser's own duplicate check
  still catches the normal case first.
- Supabase returns at most **1000 rows per request**, silently cutting the rest
  off. `GET /api/vocabulary` therefore reads each table page by page
  (`fetchAllRows` in `backend/src/http.js`, always with a full ordering). Any
  new query that could return a person's whole table has to do the same.
- A failed login check only signs the user out when the token itself is bad
  (`authFailureStatus` → 401); a Supabase hiccup or rate limit answers 503,
  which the browser treats as an ordinary failed request.
- Tag names are matched in code, not with `ilike` (`%`, `_` and `*` are
  wildcards there) — see `ensureTag`.
- Link and tag writes are idempotent upserts on purpose — re-importing a backup
  re-links pairs that already exist and that has to be a no-op.
- Supabase errors are logged server-side with the route name — the server log
  is still the real diagnostic (`docker logs srb-cards-dev`). The banner
  itself, though, says what actually failed rather than one generic line:
  `storageError` in `App.jsx` holds a message (or `null`), set to something
  specific by whichever call failed (add/edit/delete a word, link/unlink,
  tag/untag, load). A step that makes several requests in one go
  (`addWordWithRelated`, `importWords`, `detectPartsOfSpeech`) counts its own
  failures and sets one summary message at the end, since a later success in
  the same batch would otherwise silently clear an earlier failure's message
  before it was ever seen — `linkWords`/`tagWord` return whether they actually
  saved so a caller doing several in a row can tell.
- Import (`importWords` in `App.jsx`) still runs its three passes in the
  browser, calling the API per word. Fine because imports are rare; a bulk
  `POST /api/import` is the obvious follow-up if it ever feels slow.

## Running the release version in Docker

The root `Dockerfile`'s last stage builds one image that contains everything:
Vite builds the site, and the Express backend serves those files itself, next to
`/api`. So the site and the API answer on the same port, and the browser keeps
calling `/api` with relative addresses — `VITE_API_URL` is not needed.

Nothing is configured at build time. All settings are handed to the container
when it starts. The browser gets the public Supabase URL and anon key from the
backend's `/api/config` route at run time (`src/supabaseClient.js`), so no
`VITE_SUPABASE_*` values or build arguments are needed — an earlier version
baked them in through build args, and the hosting panel's build failed:

```
docker build -t srb-cards .
docker run --rm --name srb-cards-prod \
  --env-file .env -p 127.0.0.1:3000:3000 srb-cards
# http://localhost:3000
```

- **The port is 3000 everywhere** — that is what `.env` says and what the
  backend defaults to, so `--env-file .env` on its own is enough and there is
  nothing to override. The image deliberately does *not* set its own `PORT`: a
  `PORT` coming from the environment always wins over one set in the Dockerfile,
  so a different default there would leave the app listening on a port nothing
  talks to. That mismatch is what makes a proxy in front of the container answer
  `502 Bad Gateway`.
- A host that supplies its own `PORT` is honoured automatically — the backend
  reads it and binds `0.0.0.0`.
- The ports are published on **`127.0.0.1` only**, for the same reason as in
  development: there's no rate-limiting or abuse protection in front of
  Supabase Auth yet, so it must not be reachable from outside the machine.
  Do not publish it on a public address without adding that first.
- Logs: `docker logs srb-cards-prod`.

## Database schema (Supabase, all in `public` schema)

- **words**: `id uuid pk`, `user_id uuid` (fk → `auth.users`, cascade delete —
  the creator; **not null**), `sr text`, `ru text` (comma-separated accepted
  translation variants), `example text` (nullable, Serbian-only usage
  example), `created_at timestamptz`. No `correct_count`/`wrong_count` here
  any more — that moved to `word_progress` (below), since a word can now be
  practiced by more than one person.
- **word_links**: `word_id`, `related_word_id` (both fk → words, cascade
  delete) — symmetric relation for linking same-root words (e.g. verb ↔
  noun); both directions are inserted on link. No `user_id` column here —
  visibility is derived from the `words` rows it references (see RLS below).
- **tags** / **word_tags**: many-to-many tagging, same cascade-delete pattern.
  `tags` also has `user_id`. Its unique index is on `(user_id, lower(name))`,
  not just `lower(name))` — tags are per-user, so two users can each have
  their own "храна" tag, and this stays true even for a shared word (see
  "Study groups" below — tags deliberately do **not** become shared).
  `ensureTag` (`backend/src/tags.js`) relies on this to make its
  select-then-insert-with-retry-on-conflict race-free, scoped to the
  caller's own tags via `req.supabase`. `word_tags` has no `user_id` column
  either, same reasoning as `word_links`.
- **word_topics** (migration `012`): `word_id` (fk → words, cascade),
  `topic text` (a topic id like `hrana`, see `src/topics.js`). Unlike tags, a
  topic is part of the word: its RLS follows `word_is_visible`, same as
  `word_links`, so a word shared to a group shows under the same topic for
  every member. `GET /api/vocabulary` still answers if the table doesn't
  exist yet (`isMissingTable`), so the app can't break if it's deployed
  before the SQL is run.
- **Study groups**: `groups` (`id`, `name`, `invite_code` unique, `created_by`,
  `created_at`), `group_members` (`group_id`, `user_id`, `joined_at`),
  `word_groups` (`word_id`, `group_id` — a row's presence means that word is
  shared into that group, on top of always showing in its creator's own
  personal list), `word_progress` (`word_id`, `user_id`, `correct_count`,
  `wrong_count` — per-*user* practice stats, so two people sharing a word
  each keep their own). See `supabase/migrations/006_study_groups_tables.sql`
  and `007_expand_word_visibility.sql` for the full design writeup — the
  short version: `word_is_visible(word_id)` and `is_group_member(group_id)`
  are `security definer` helper functions that decide "owner OR shared to a
  group I'm in," used across `words`/`word_links`/`word_tags`/`word_groups`'
  policies; `create_group`/`join_group_by_code`/`group_member_emails` are
  three more narrow `security definer` functions covering the handful of
  things this app has no `service_role` key to otherwise do (resolve an
  invite code before you're a member, read a groupmate's email from
  `auth.users`, which RLS-scoped queries can't reach at all).
- **`increment_word_progress(p_word_id uuid, p_field text)`**: Postgres
  function, atomically increments a *caller's own* `correct_count` or
  `wrong_count` in `word_progress` (upserting the row if it doesn't exist
  yet) and returns the new values — used by `POST /api/words/:id/answer`
  instead of a read-then-write, which could lose an increment between two
  rapid requests for the same word. `SECURITY INVOKER` on purpose (unlike the
  group functions above) — no reason for it to bypass RLS, only to create
  the caller's own zero row on demand. Replaces the old `increment_word_answer`
  (dropped in migration `009`, once the new backend was confirmed live).
- **Row-level security is what actually enforces per-user isolation** — the
  backend has no `service_role` key to bypass it with anymore, so these
  policies are load-bearing, not just a floor:
  - `words`: split into per-command policies (not one `for all`) — inserting
    is still owner-only, but seeing/editing/deleting follows
    `word_is_visible(id)`, so any member of a group a word is shared to can
    edit or delete it too, not just its creator. This is deliberate — study
    groups are meant to be fully collaborative.
  - `tags`: `for all using (user_id = auth.uid()) with check (user_id =
    auth.uid())` — straightforward own-row-only, unaffected by sharing.
  - `word_links`: both sides use `word_is_visible`, same reasoning as words —
    a word-family relationship is part of a word's content.
  - `word_tags`: only the **word** side follows `word_is_visible`; the **tag**
    side stays `t.user_id = auth.uid()`. Tags remain a strictly personal
    namespace even on a shared word — a real, deliberate phase-1
    simplification, not a bug.
  - `groups`/`group_members`/`word_groups`/`word_progress`: see the migration
    files for the exact policies — the short version is member-only
    visibility, with group creation/joining routed through the two
    `security definer` functions above rather than an RLS insert policy.
  - The original open policies (each named `public access`, `using (true)`)
    must be **dropped** on the original four tables. Postgres ORs permissive
    policies together, so leaving one in place makes every user see
    everyone's data — this happened during the first local test.
  - Any new table needs RLS enabled with a real per-owner policy following
    one of these patterns — never the old open `using (true)` pattern, that
    only made sense back when a bypassing `service_role` key was the only
    thing touching the tables.
- **Inserts set `user_id` explicitly in application code** (`backend/src/routes/words.js`'s
  `POST /`, `backend/src/tags.js`'s `ensureTag`) — there is deliberately no
  `default auth.uid()` on the column. A default would resolve to `NULL` for
  any request not carrying a real user JWT, and during the migration to this
  auth model the still-live old app *was* such a request (it inserted via
  `service_role`, which has no `sub` claim) — a `NOT NULL` column with that
  default would have broken it instantly. Keep setting `user_id` explicitly on
  insert rather than reintroducing a default.
- **Gotcha (found 2026-09-23, cost real debugging time): `INSERT ... RETURNING`
  can fail RLS even for a row that's genuinely yours, once the table's SELECT
  policy calls a function that does its own nested `select` against that same
  table** (as `word_is_visible` does, for the group-sharing check). Postgres
  re-checks the SELECT policy for whatever `RETURNING` would hand back, and a
  row inserted earlier **in the same command** isn't visible yet to a nested
  query inside that command's own RLS check — `security definer` doesn't
  change this, since it only affects privileges, not per-command row
  visibility. The error is the generic `new row violates row-level security
  policy`, indistinguishable from a real ownership problem, which makes this
  easy to misdiagnose as a broken policy when the policy is actually fine (a
  *separate* follow-up statement sees the row without any issue — that's what
  finally proved it, while debugging this live against the test project).
  `POST /api/words` and `PATCH /api/words/:id` (`backend/src/routes/words.js`)
  both work around it by never calling `.select()` after
  insert/update — `POST` generates its own `id` with `crypto.randomUUID()`
  instead of reading back the column's default, and `PATCH` asks for
  `{ count: 'exact' }` instead of the row, since both already know every
  field they'd otherwise be reading back. Keep this in mind before adding a
  `.select()` onto any insert/update against `words` (or any future table
  whose SELECT policy has the same shape).

Schema changes ship as raw SQL Kira runs herself in Supabase's SQL Editor —
there's no migration tool/history. When adding a column or table, give her
the exact SQL, prefer `if not exists` so it's safe to re-run, add it as the
next numbered file in `supabase/migrations/` (the record of what was run — see
its README, which also tracks whether it has run in the real and test
projects), and update `supabase/schema.sql` (the from-scratch version used for
the test database) in the same change.

## Key conventions (`App.jsx` and the screen files)

- **Topics** (`Теме` tab, `src/Topics.jsx`; word lists and helpers in
  `src/topics.js`): ten built-in everyday topics, each with ~20 starter words
  (Serbian Latin + Russian). Opening one shows suggested words with a one-tap
  "+" or "Додај све"; a word already saved gets put into the topic instead of
  copied. With study groups, words are added to (and shared with) a chosen
  group — the first one by default — or to "Само моје". "Вежбај" opens
  Practice narrowed to that topic and place. A brand-new account with no words
  starts on this tab.

- **Part-of-speech tags**: the Wiktionary page's part-of-speech headings become
  ordinary tags named in Serbian (`glagol`, `imenica`, `pridev`, `prilog`,
  `zamenica`, `predlog`, `veznik`, `uzvik`, `broj`, `čestica`) — mapping and
  helpers in `logic.js` (`posTagNamesFromHeadingIds`), lookup in
  `fetchPartsOfSpeechFromWiktionary`. On the Add Word form the tag is
  pre-selected shortly after typing (removable by clicking it); related words
  created alongside get theirs after saving; the "Одреди врсте речи" button in
  the Words tab fills in words that have none. No database column — tags only.
- **Compact tag display**: once part-of-speech tagging meant almost every word
  carried one, showing it as a full-size tag pill everywhere made the Words
  list and Practice's tag bar too crowded. Both now split part-of-speech from
  a person's own tags: `partOfSpeechTagIds(tags)` (`logic.js`) picks out which
  tag ids are part-of-speech; those render as small abbreviated `PosBadge`s
  (`гл.`, `им.`, ... — `posAbbreviation`, `components/Pills.jsx`) — next to a
  word's title on its card, or on their own row above the filter bar — rather
  than as regular pills. A person's own tags stay ordinary
  `TagFilterPill`s/chips on the row below (or, per word, below the title),
  ranked by how many words carry them (`rankTagsByUsage`) and capped (6 in a
  filter bar, 2 per word card), with a `ShowMoreTagsButton` ("+N") to reveal
  the rest. `WordsList.jsx`'s filter bar and per-word chips, and Practice's
  `TagScopeBar`, all follow this same two-row pattern — keep them consistent
  if it changes again.

- **Serbian script**: `sr` is always **stored as Latin**, whichever script it
  was typed in — the server converts on save (`cleanWordFields` in
  `backend/src/http.js`, via `backend/src/serbianScript.js`; Cyrillic → Latin
  is the clean, lossless direction, unlike the reverse). The *other* script
  (Cyrillic) is still derived on the fly for display, never stored —
  `otherScript(sr)`/`cyrillicToLatin`/`latinToCyrillic` in `src/logic.js`.
  Answer-checking accepts either script for sr answers. `backend/src/serbianScript.js`
  is a deliberate small duplicate of `src/logic.js`'s conversion table, not a
  shared import — see that file's own comment for why. (Kira's existing words
  were converted once, by hand, via a one-off migration button that has since
  been removed — nothing to run again; any new Cyrillic entry just converts
  itself on save from here on.)
- **Case**: `sr` and `ru` are lowercased on save so e.g. "Blag"/"blag" collapse
  to one entry — this now happens on the server (`cleanWordFields` in
  `backend/src/http.js`), not in the browser. `example` is *not* lowercased
  (it's a full sentence) —
  known inconsistency, tracked in the Notion backlog, not yet fixed.
  Existing rows were not retroactively migrated when this was added.
- **Translation variants**: `ru` is a comma-separated list; any variant
  matching the input (normalized: trimmed, lowercased, punctuation
  stripped) counts as correct. A comma always separates translations —
  `mergeVariants` splits anything typed or picked with a comma into separate
  chips, so no translation ever contains a comma. `VariantsEditor` component manages this as
  chips in the UI.
- **Practice deck**: `Practice` draws from a "deck" (`buildWeightedDeck` in
  `logic.js`) rather than pure `Math.random()` each draw. Harder words (more
  wrong than right answers, from the person's *own* counts) and never-practiced
  words get extra copies, and each word's copies are spread evenly through the
  deck — when all words weigh the same, every word appears once before any
  repeats. A missed word is also slipped back in later (`requeueMissedWord`).
  The pool can be narrowed by tag via `TagScopeBar`. (Until 2026-09-24 copies
  were placed two cards apart, so pairs of words alternated — the "same words
  over and over" bug; the regression tests in `logic.test.js` guard this.)
- **Design tokens**: dark navy background `#12192E`, card surface `#1B2440`,
  borders `#2A3355`, accent red `#C41E3A`, gold accent `#D4A54A`. Fonts: PT
  Serif (display), Inter (body), JetBrains Mono (labels/stats), loaded via a
  Google Fonts `<link>` injected at runtime (`useGoogleFonts`).

## External APIs in use (all best-effort, still called from the browser)

The lookup code for all of them lives in `src/wiktionary.js` (moved out of
`App.jsx`; part of the ongoing file split — see the Notion tickets).

**Wiktionary is fetched once per title, not once per lookup.** Related words,
part of speech, IPA and the declension/conjugation tables all read the same
page (`fetchWiktionaryDoc`, a small in-memory `Map` cache of title → parsed
page, cleared only by `clearWiktionaryCache()`, used in tests). Adding a word
used to fire up to four separate requests for it; now it fires one, however
many of the four lookups run. A 404 ("no such page") is cached — asking again
gets the same answer — but a real failure (429/5xx/network) is not, so a retry
actually retries. The four parsers (`parseRelatedTerms`, `parsePartsOfSpeech`,
`parseIpa`, `parseInflectionTables`) are pure functions over a parsed
`Serbo-Croatian` section and are tested in `src/wiktionary.test.js` against
real saved pages in `src/__fixtures__/wiktionary/` — no network call, so they
can't flake, and they're the most likely thing to break silently if
Wiktionary changes its page markup.

These deliberately did **not** move behind the backend: they have nothing to do
with the database, and the two Wiktionary helpers parse HTML with `DOMParser`,
which needs a browser.

- **MyMemory** (`api.mymemory.translated.net`) — free, CORS-enabled,
  translation suggestions for the "Предложи" button. Machine-translated,
  quality varies; presented as suggestions to review, not auto-accepted.
- **Russian Wiktionary** (`ru.wiktionary.org`, MediaWiki API) — the second
  source for "Предложи": Serbian entries there give the meanings directly in
  Russian. `fetchRuWiktionarySuggestions` asks for both spellings of the word
  in one request (Serbian pages are titled in Cyrillic *or* Latin, e.g.
  `јести` and `jesti`); `parseRuWiktionaryMeanings` reads only the lines under
  "Значение" inside the `= {{-sr-}} =` section (not other languages, not
  synonyms), drops templates/examples, and reads `{{as ru}}` as "same word as
  in Russian". Tested against saved pages in `src/__fixtures__/ruwiktionary/`.
  Coverage is patchy (roughly 60% of common words — e.g. `кућа`, `видети`
  have no Serbian entry), so its suggestions come **after** MyMemory's, in
  their own row labelled "WIKI" (`VariantsEditor`; merged by
  `combineSuggestionSources` in `logic.js`); when MyMemory finds nothing, only
  they show. Related words on the Add Word form are pre-filled from MyMemory
  and fall back to Wiktionary (`firstTranslationSuggestion`). The "Предложи"
  behaviour is covered by `src/components/VariantsEditor.test.jsx` — the
  project's first component test, rendered in jsdom with React's own
  `createRoot` + `act` and a fake `fetch` (no testing library). Licence is CC BY-SA, which is why the "WIKI"
  label links to the article the meanings came from — keep that link, and
  only ever look up one word at a time on request (no bulk copying of the
  dictionary). No `Api-User-Agent` header on purpose: Wikimedia asks for one,
  but a custom header makes the browser send an extra preflight request before
  every lookup; add it (without contact details) only if requests start being
  refused. Croatian/Bosnian sections are ignored for now (`kuća` only has a
  Croatian one).
- **Tatoeba** (`api.tatoeba.org/unstable/sentences`) — best-effort Serbian
  example sentence lookup. Coverage for Serbian is thin; frequently finds
  nothing, and that's expected, not a bug. Manual entry is the reliable
  fallback. (The old `tatoeba.org/eng/api_v0` address and Glosbe were both
  unreachable from a browser — no CORS permission / blocked — so the lookup
  silently never worked until 2026-09-26; Glosbe was removed.)

## Where the backlog lives

Feature ideas and bugs are tracked in Notion, not GitHub Issues: **[Serbian
Cards — project](https://app.notion.com/p/3b75f960e5ab8131a87ac47707d44d87)**,
database "Tasks". Fields: Task, Status (Not started / In progress / Done),
Priority (low/medium/high), Notes.

**Only mark a task Done when Kira explicitly confirms it's deployed and
working.** Finishing the code is not enough — she tests and deploys herself.

## Workflow expectations

- Kira is not a developer. Explanations, commit messages, and any
  user-facing copy should stay plain and jargon-free.
- She deploys and runs Supabase SQL herself — don't assume either happened
  without her confirming it.
- Prefer small, reviewable changes over large rewrites; she reads diffs.
