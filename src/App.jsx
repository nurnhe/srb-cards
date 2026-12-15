import React, { useState, useEffect, useCallback, useRef } from 'react';
import { BookMarked, LogOut, Users } from 'lucide-react';
import * as api from './api';
import {
  fetchPartsOfSpeechFromWiktionary,
} from './wiktionary';
import { getSupabase } from './supabaseClient';
import { FONT_DISPLAY, FONT_BODY, useGoogleFonts } from './theme';
import { LoginGate, NewPasswordGate } from './Auth';
import { Practice } from './Practice';
import { WordsList } from './WordsList';
import { AddWord } from './AddWord';
import { Groups } from './Groups';
import { Topics } from './Topics';
import {
  otherScript,
  normalize,
  findDuplicateWord,
  parseImportData,
  wordsNeedingPartOfSpeech,
  describeSaveError,
} from './logic';

export default function App() {
  useGoogleFonts();

  const [words, setWords] = useState([]);
  const [tags, setTags] = useState([]);
  const [groups, setGroups] = useState([]);
  const [ready, setReady] = useState(false);
  // null when there's nothing to show; otherwise the specific message to
  // display — replaces a plain true/false flag so a failure says what
  // actually went wrong instead of one generic line every time.
  const [storageError, setStorageError] = useState(null);
  const [tab, setTab] = useState('practice');
  // What Practice should start narrowed to — set by a topic's "Вежбај"
  // button. `key` bumps on every press so Practice restarts with it.
  const [practiceFocus, setPracticeFocus] = useState({ topic: null, scope: 'all', key: 0 });
  // Derived from Supabase's own session state rather than a synchronous
  // localStorage check — a session can't be confirmed valid without asking
  // Supabase, so this starts null ("still checking") until getSession()
  // resolves, then tracks onAuthStateChange from then on. authed itself
  // stays a plain boolean (not the session object) so effects keyed on it
  // don't refire on every silent token refresh (~every 55 min).
  const [authed, setAuthed] = useState(null);
  // Set while someone who followed an emailed link — a password reset, or an
  // invitation to a brand-new account — picks their password. Supabase signs
  // them in with a temporary session first. Read from the address as well as
  // from the auth event, because Supabase may announce the event before the
  // listener below exists (an invitation has no dedicated event at all).
  const [passwordFlow, setPasswordFlow] = useState(() => {
    const m = window.location.hash.match(/type=(recovery|invite)/);
    return m ? m[1] : null;
  });

  useEffect(() => {
    let cancelled = false;
    let subscription;
    getSupabase()
      .then(async (supabase) => {
        const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
          if (event === 'PASSWORD_RECOVERY') setPasswordFlow('recovery');
          setAuthed(!!session);
        });
        subscription = listener.subscription;
        if (cancelled) return subscription.unsubscribe();
        const { data } = await supabase.auth.getSession();
        if (!cancelled) setAuthed(!!data.session);
      })
      // Couldn't reach the server for the sign-in settings: show the login
      // form, which retries the same lookup when submitted.
      .catch(() => {
        if (!cancelled) setAuthed(false);
      });
    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, []);

  // Logging out (or a session going invalid) should drop back to the login
  // gate cleanly rather than showing stale data on the next sign-in.
  useEffect(() => {
    if (authed === false) {
      setReady(false);
      setWords([]);
      setTags([]);
      setGroups([]);
    }
  }, [authed]);

  const reloadAll = useCallback(async () => {
    // One request: the backend runs the four queries and stitches relatedIds
    // and tagIds onto each word.
    const { data, error } = await api.getVocabulary();
    if (error || !data) {
      setStorageError('Не могу да учитам речи. Покушајте поново.');
      // api.js already called supabase.auth.signOut() for a 401 before
      // resolving with this same "Unauthorized" error, which will flip
      // `authed` to false via the onAuthStateChange listener — tell the
      // caller so it doesn't flip the app to "ready" while that's pending.
      return { unauthorized: error?.message === 'Unauthorized' };
    }
    setStorageError(null);
    setTags(data.tags || []);
    setWords(data.words || []);
    setGroups(data.groups || []);
    return { unauthorized: false, wordCount: (data.words || []).length };
  }, []);

  // load words + links + tags from the backend on mount, once authed
  useEffect(() => {
    if (!authed) return;
    (async () => {
      const { unauthorized, wordCount } = await reloadAll();
      // Someone with no words yet (a brand-new account) starts on Topics,
      // where they can pick ready-made words, instead of an empty Practice.
      if (wordCount === 0) setTab('topics');
      // Rendering the normal app shell here would flash it for one frame
      // right before the pending reload above actually navigates away.
      if (!unauthorized) setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  const addWord = useCallback(async (sr, ru, example) => {
    const { data, error } = await api.createWord(sr, ru, example);
    if (error || !data) {
      setStorageError(describeSaveError(error, 'Не могу да сачувам реч.'));
      return null;
    }
    setStorageError(null);
    setWords((prev) => [...prev, data]);
    return data;
  }, []);

  const updateWord = useCallback(async (id, sr, ru, example) => {
    const { data, error } = await api.updateWord(id, sr, ru, example);
    if (error || !data) {
      setStorageError(describeSaveError(error, 'Не могу да сачувам измене.'));
      return null;
    }
    setStorageError(null);
    // Patch from the row the server saved — it is what lowercases sr/ru.
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, ...data } : w)));
    return data;
  }, []);

  // Records a practice attempt for a word — increments correct_count or
  // wrong_count. These are the signed-in person's own counts (word_progress),
  // even on a word shared with a group; the server bumps them in one step.
  const recordAnswer = useCallback(async (id, isCorrect) => {
    const field = isCorrect ? 'correct_count' : 'wrong_count';
    // Bump the count locally first so the card reacts instantly, then settle on
    // whatever the server actually saved.
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, [field]: (w[field] || 0) + 1 } : w)));
    const { data, error } = await api.recordAnswer(id, isCorrect);
    if (error || !data) {
      console.error('Failed to save answer stats:', error);
      setStorageError('Не могу да сачувам одговор.');
      // Nothing was actually saved — undo the optimistic bump so the local
      // count doesn't permanently overstate what's in the database.
      setWords((prev) =>
        prev.map((w) => (w.id === id ? { ...w, [field]: Math.max((w[field] || 0) - 1, 0) } : w))
      );
      return;
    }
    setStorageError(null);
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, ...data } : w)));
  }, []);

  const deleteWord = useCallback(async (id) => {
    const { error } = await api.deleteWord(id);
    if (error) {
      setStorageError('Не могу да обришем реч.');
      return;
    }
    setStorageError(null);
    setWords((prev) =>
      prev
        .filter((w) => w.id !== id)
        .map((w) => ({ ...w, relatedIds: w.relatedIds.filter((rid) => rid !== id) }))
    );
  }, []);

  // Returns whether the link was actually saved, so a caller doing several
  // of these in a row (addWordWithRelated, importWords) can tell if any one
  // of them failed — the shared storageError message alone can't, since a
  // later success in the same batch would otherwise clear an earlier
  // failure's message before the user ever saw it.
  const linkWords = useCallback(async (idA, idB) => {
    if (idA === idB) return true;
    const { error } = await api.linkWords(idA, idB);
    if (error) {
      setStorageError('Не могу да повежем речи.');
      return false;
    }
    setStorageError(null);
    setWords((prev) =>
      prev.map((w) => {
        if (w.id === idA && !w.relatedIds.includes(idB)) return { ...w, relatedIds: [...w.relatedIds, idB] };
        if (w.id === idB && !w.relatedIds.includes(idA)) return { ...w, relatedIds: [...w.relatedIds, idA] };
        return w;
      })
    );
    return true;
  }, []);

  const unlinkWords = useCallback(async (idA, idB) => {
    const { error } = await api.unlinkWords(idA, idB);
    if (error) {
      setStorageError('Не могу да уклоним везу.');
      return;
    }
    setStorageError(null);
    setWords((prev) =>
      prev.map((w) => {
        if (w.id === idA) return { ...w, relatedIds: w.relatedIds.filter((rid) => rid !== idB) };
        if (w.id === idB) return { ...w, relatedIds: w.relatedIds.filter((rid) => rid !== idA) };
        return w;
      })
    );
  }, []);

  // Tags a word by name. The backend creates the tag if it does not exist yet
  // and tells us which tag it used, so we never guess an id here. Returns
  // whether it actually saved — see linkWords' comment for why callers
  // doing several of these in a row need to know.
  // The most recent failed tag save's error, so a batch summary (see
  // addWordWithRelated) can name a too-long tag instead of just counting it.
  const lastTagError = useRef(null);
  const tagWord = useCallback(async (wordId, tagName) => {
    const { data, error } = await api.tagWord(wordId, tagName);
    if (error || !data?.tag) {
      lastTagError.current = error;
      setStorageError(describeSaveError(error, 'Не могу да додам таг.'));
      return false;
    }
    setStorageError(null);
    const { tag } = data;
    setTags((prev) =>
      prev.some((t) => t.id === tag.id)
        ? prev
        : [...prev, tag].sort((a, b) => a.name.localeCompare(b.name))
    );
    setWords((prev) =>
      prev.map((w) =>
        w.id === wordId && !w.tagIds.includes(tag.id) ? { ...w, tagIds: [...w.tagIds, tag.id] } : w
      )
    );
    return true;
  }, []);

  // Returns whether it actually saved — see linkWords' comment for why
  // callers doing several of these in a row (addWordWithRelated) need to
  // know, to fold failures into one summary message instead of several.
  // Declared before addWordWithRelated (below), which references it in its
  // own dependency array — a useCallback's deps are evaluated at render
  // time, so referencing a sibling const declared later in this same
  // function body throws "Cannot access before initialization".
  const shareWordToGroup = useCallback(async (wordId, groupId) => {
    const { error } = await api.shareWordToGroup(wordId, groupId);
    if (error) {
      setStorageError('Не могу да поделим реч са групом.');
      return false;
    }
    setStorageError(null);
    setWords((prev) =>
      prev.map((w) =>
        w.id === wordId && !w.groupIds.includes(groupId) ? { ...w, groupIds: [...w.groupIds, groupId] } : w
      )
    );
    return true;
  }, []);

  // Looks up a word's part of speech and tags it (glagol, imenica...). Runs in
  // the background after a word is saved and never gets in the way: a word
  // Wiktionary doesn't know, or a failed lookup, just leaves it untagged — the
  // "Одреди врсте речи" button in the Words tab can retry later.
  const autoTagPartOfSpeech = useCallback(
    async (word) => {
      try {
        const names = await fetchPartsOfSpeechFromWiktionary(word.sr);
        for (const name of names) await tagWord(word.id, name);
      } catch (err) {
        console.warn('Part-of-speech lookup failed:', err);
      }
    },
    [tagWord]
  );

  // Puts a word into a topic. Topics belong to the word, so everyone who can
  // see it sees the topic too. Returns whether it saved (see linkWords).
  const addWordTopic = useCallback(async (wordId, topic) => {
    const { data, error } = await api.addWordTopic(wordId, topic);
    if (error || !data?.topic) {
      setStorageError(describeSaveError(error, 'Не могу да додам реч у тему.'));
      return false;
    }
    setStorageError(null);
    setWords((prev) =>
      prev.map((w) =>
        w.id === wordId && !(w.topics || []).includes(data.topic)
          ? { ...w, topics: [...(w.topics || []), data.topic] }
          : w
      )
    );
    return true;
  }, []);

  // Topics screen, "+" or "Додај све": saves each suggested word, puts it in
  // the topic and, when a group is chosen (place = a group id, not 'mine'),
  // shares it to that group. Failures are counted and reported once at the
  // end (see linkWords' comment for why). Parts of speech are looked up
  // afterwards in the background, one word at a time, so adding twenty words
  // doesn't fire twenty Wiktionary requests at once.
  // entries: [{ sr, ru }]
  const addTopicWords = useCallback(
    async (topic, entries, place) => {
      const created = [];
      let failed = 0;
      for (const { sr, ru } of entries) {
        const word = await addWord(sr, ru, null);
        if (!word) {
          failed += 1;
          continue;
        }
        created.push(word);
        let ok = await addWordTopic(word.id, topic);
        if (place !== 'mine') ok = (await shareWordToGroup(word.id, place)) && ok;
        if (!ok) failed += 1;
      }
      if (failed) setStorageError(`${failed} речи није сачувано у тему. Покушајте поново.`);
      void (async () => {
        for (const word of created) await autoTagPartOfSpeech(word);
      })();
    },
    [addWord, addWordTopic, shareWordToGroup, autoTagPartOfSpeech]
  );

  // Topics screen: puts words that are already saved into the topic, and
  // shares them to the chosen group if they aren't there yet.
  const addExistingToTopic = useCallback(
    async (topic, wordList, place) => {
      let failed = 0;
      for (const word of wordList) {
        let ok = true;
        if (place !== 'mine' && !(word.groupIds || []).includes(place)) ok = await shareWordToGroup(word.id, place);
        if (ok && !(word.topics || []).includes(topic)) ok = await addWordTopic(word.id, topic);
        if (!ok) failed += 1;
      }
      if (failed) setStorageError(`${failed} речи није додато у тему. Покушајте поново.`);
    },
    [addWordTopic, shareWordToGroup]
  );

  // The one-off pass for words already saved: goes through every word that
  // has no part-of-speech tag yet, one at a time so Wiktionary isn't hammered.
  // Safe to run again — words already tagged are skipped, so an interrupted
  // run just carries on where it stopped.
  const detectPartsOfSpeech = useCallback(
    async (onProgress) => {
      const todo = wordsNeedingPartOfSpeech(words, tags);
      const result = { total: todo.length, tagged: 0, notFound: [], stoppedEarly: false };
      // tagWord sets its own message on failure and clears it on success — in
      // a loop over many words, a later success would otherwise wipe out an
      // earlier failure's message before it's ever seen. Count failures
      // locally and set one summary message at the end instead.
      let failedTags = 0;
      for (let i = 0; i < todo.length; i++) {
        onProgress(i, todo.length);
        try {
          const names = await fetchPartsOfSpeechFromWiktionary(todo[i].sr);
          if (names.length === 0) {
            result.notFound.push(todo[i].sr);
          } else {
            let allSaved = true;
            for (const name of names) {
              if (!(await tagWord(todo[i].id, name))) {
                allSaved = false;
                failedTags += 1;
              }
            }
            if (allSaved) result.tagged += 1;
          }
        } catch (err) {
          result.stoppedEarly = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      onProgress(todo.length, todo.length);
      if (failedTags > 0) setStorageError(`Неке речи нису означене врстом (${failedTags}). Покушајте поново.`);
      return result;
    },
    [words, tags, tagWord]
  );

  // Adds the main word, then any selected related words (e.g. picked from
  // the Wiktionary related-words list) — reusing an existing dictionary
  // entry instead of creating a duplicate where one already matches. A
  // translation is only required for words that need to be *created*; a
  // word that already exists just gets linked, using its existing
  // translation. Every word in the resulting group (main word + all
  // related words) is linked to every other one — a whole word family
  // added together should be mutually connected, not just each related
  // word linked back to the main word alone. Each tag has its own list of
  // which words in the group it applies to — different tags picked in
  // the same add can go to different subsets of the words, since e.g.
  // "verbs" might apply to the whole family while a more specific tag
  // only fits one of them.
  // relatedSelections: [{ sr, ru, tagNames: string[] }], mainTagNames: [string],
  // groupIds: [string] — groups to share the MAIN word with (not any related
  // words created alongside it; the simplest reading of an otherwise
  // unspecified case, since group sharing has no per-related-word breakdown
  // the way tags do).
  const addWordWithRelated = useCallback(
    async (sr, ru, example, relatedSelections, mainTagNames, groupIds) => {
      const mainWord = await addWord(sr, ru, example);
      if (!mainWord) return false;
      lastTagError.current = null;
      // Tracks words created earlier in this same call (like importWords'
      // `known`) — checking against the closed-over `words` state alone
      // would miss a related word just created a few iterations ago, since
      // that state update hasn't landed yet, and create a duplicate row for
      // it if the same word appears twice in relatedSelections.
      let known = [...words, mainWord];
      const group = [mainWord];
      const created = [mainWord];
      const relatedWithTags = [];
      // Counted rather than just noted, so a failure here can say what
      // didn't save instead of the same generic line as every other failure
      // — this step makes one request per related word, link and tag, so
      // it's the one place in the app where several independent things can
      // fail in a single add.
      let failedRelatedWords = 0;
      for (const rel of relatedSelections || []) {
        const existing = findDuplicateWord(rel.sr, known);
        if (!existing && (!rel.ru || !rel.ru.trim())) continue;
        const relatedWord = existing || (await addWord(rel.sr, rel.ru, null));
        if (relatedWord) {
          if (!existing) {
            known = [...known, relatedWord];
            created.push(relatedWord);
          }
          group.push(relatedWord);
          relatedWithTags.push({ word: relatedWord, tagNames: rel.tagNames || [] });
        } else if (!existing) {
          failedRelatedWords += 1;
        }
      }
      // linkWords/tagWord each set the shared storageError message on their
      // own success/failure — in a run of several calls, a later success
      // would otherwise silently clear an earlier failure's message before
      // anyone saw it. Count failures locally and set one summary message
      // at the end if anything in this batch didn't save.
      let failedLinks = 0;
      let failedTags = 0;
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          if (!(await linkWords(group[i].id, group[j].id))) failedLinks += 1;
        }
      }
      for (const name of mainTagNames || []) {
        if (!(await tagWord(mainWord.id, name))) failedTags += 1;
      }
      for (const { word, tagNames } of relatedWithTags) {
        for (const name of tagNames) {
          if (!(await tagWord(word.id, name))) failedTags += 1;
        }
      }
      let failedGroups = 0;
      for (const groupId of groupIds || []) {
        if (!(await shareWordToGroup(mainWord.id, groupId))) failedGroups += 1;
      }
      if (failedRelatedWords || failedLinks || failedTags || failedGroups) {
        const parts = [];
        if (failedRelatedWords) parts.push(`${failedRelatedWords} сродних речи`);
        if (failedLinks) parts.push(`${failedLinks} веза`);
        if (failedTags) parts.push(`${failedTags} тагова`);
        if (failedGroups) parts.push(`${failedGroups} група`);
        const tagReason = failedTags ? describeSaveError(lastTagError.current, '') : '';
        setStorageError(`„${sr}“ је сачувана, али није све остало: ${parts.join(', ')}.${tagReason ? ` ${tagReason}` : ''}`);
      }
      // The main word's part of speech was already suggested on the form
      // while typing (and could be changed there); related words created
      // alongside it have no such field, so they are tagged here.
      created.slice(1).forEach((word) => {
        void autoTagPartOfSpeech(word);
      });
      return true;
    },
    [addWord, linkWords, tagWord, shareWordToGroup, autoTagPartOfSpeech, words]
  );

  // Imports a parsed JSON backup (see parseImportData). Deliberately
  // merge-only: an existing word (matched the same way duplicates are
  // caught elsewhere — either script) is never overwritten or deleted,
  // only skipped, so a bad or partial import can add data but can never
  // destroy any. Three passes so cross-references between entries in the
  // same file resolve regardless of order: all words first, then tags,
  // then links (both need every word to already have an id).
  const importWords = useCallback(
    async (parsedWords) => {
      const stats = { added: 0, skipped: 0, tagged: 0, linked: 0, failed: 0, failedWords: 0 };
      let known = words;
      const srToId = {};
      const resolveId = (srText) => {
        const norm = normalize(srText);
        const altNorm = normalize(otherScript(srText) || '');
        return srToId[norm] || (altNorm && srToId[altNorm]) || findDuplicateWord(srText, known)?.id || null;
      };

      for (const w of parsedWords) {
        const existingId = resolveId(w.sr);
        if (existingId) {
          srToId[normalize(w.sr)] = existingId;
          stats.skipped++;
          continue;
        }
        const created = await addWord(w.sr, w.ru, w.example);
        if (created) {
          known = [...known, created];
          srToId[normalize(w.sr)] = created.id;
          stats.added++;
        } else {
          // Its tags and links are skipped below (no id to attach them to) —
          // counted, so the summary can say so instead of silently dropping it.
          stats.failedWords++;
        }
      }

      // Only apply tags/links actually missing — the DB-level upserts in
      // tagWord/linkWords are idempotent either way, but re-running them on
      // every already-tagged/already-linked word on a routine re-import
      // (e.g. importing your own just-made backup as a no-op sanity check)
      // would waste writes and make the summary numbers meaningless.
      const wordById = (id) => known.find((w) => w.id === id);
      const tagIdByName = (name) => tags.find((t) => t.name.toLowerCase() === name.trim().toLowerCase())?.id;
      const taggedThisRun = new Set();
      const linkedThisRun = new Set();

      for (const w of parsedWords) {
        const id = resolveId(w.sr);
        if (!id) continue;
        const word = wordById(id);
        for (const tagName of w.tags) {
          const key = `${id}:${tagName.trim().toLowerCase()}`;
          if (taggedThisRun.has(key)) continue;
          taggedThisRun.add(key);
          const existingTagId = tagIdByName(tagName);
          if (existingTagId && word?.tagIds?.includes(existingTagId)) continue;
          if (await tagWord(id, tagName)) stats.tagged++;
          else stats.failed++;
        }
      }

      for (const w of parsedWords) {
        const id = resolveId(w.sr);
        if (!id) continue;
        const word = wordById(id);
        for (const relSr of w.relatedWords) {
          const relId = resolveId(relSr);
          if (!relId || relId === id) continue;
          const key = [id, relId].sort().join(':');
          if (linkedThisRun.has(key)) continue;
          linkedThisRun.add(key);
          if (word?.relatedIds?.includes(relId)) continue;
          if (await linkWords(id, relId)) stats.linked++;
          else stats.failed++;
        }
      }

      if (stats.failed > 0 || stats.failedWords > 0) {
        const parts = [];
        if (stats.failedWords) parts.push(`${stats.failedWords} речи`);
        if (stats.failed) parts.push(`${stats.failed} тагова/веза`);
        setStorageError(`Увоз није у потпуности сачуван: ${parts.join(', ')}.`);
      }
      return stats;
    },
    [words, tags, addWord, tagWord, linkWords]
  );

  const untagWord = useCallback(async (wordId, tagId) => {
    const { error } = await api.untagWord(wordId, tagId);
    if (error) {
      setStorageError('Не могу да уклоним таг.');
      return;
    }
    setStorageError(null);
    setWords((prev) =>
      prev.map((w) => (w.id === wordId ? { ...w, tagIds: w.tagIds.filter((tid) => tid !== tagId) } : w))
    );
  }, []);

  const unshareWordFromGroup = useCallback(async (wordId, groupId) => {
    const { error } = await api.unshareWordFromGroup(wordId, groupId);
    if (error) {
      setStorageError('Не могу да уклоним реч из групе.');
      return;
    }
    setStorageError(null);
    setWords((prev) =>
      prev.map((w) => (w.id === wordId ? { ...w, groupIds: w.groupIds.filter((gid) => gid !== groupId) } : w))
    );
  }, []);

  const createGroup = useCallback(async (name) => {
    const { data, error } = await api.createGroup(name);
    if (error || !data) {
      setStorageError(describeSaveError(error, 'Не могу да направим групу.'));
      return null;
    }
    setStorageError(null);
    setGroups((prev) => [...prev, data]);
    return data;
  }, []);

  // Joining makes the group's shared words visible, so the word list has to
  // be fetched again — the same full reload leaving a group does. Without it
  // the new member saw the group but none of its words until they reloaded
  // the page (or closed and reopened the phone app).
  const joinGroup = useCallback(
    async (code) => {
      const { data, error } = await api.joinGroup(code);
      if (error || !data) {
        setStorageError('Не могу да се придружим групи — проверите код.');
        return null;
      }
      setStorageError(null);
      setGroups((prev) => (prev.some((g) => g.id === data.id) ? prev : [...prev, data]));
      await reloadAll();
      return data;
    },
    [reloadAll]
  );

  // A word visible only through this group (not owned by me) needs to
  // actually disappear from `words` once I leave — reconciling that by hand
  // from existing state is fiddly and error-prone, a full reload is simplest.
  const leaveGroup = useCallback(
    async (groupId) => {
      const { error } = await api.leaveGroup(groupId);
      if (error) {
        setStorageError('Не могу да напустим групу.');
        return;
      }
      setStorageError(null);
      setGroups((prev) => prev.filter((g) => g.id !== groupId));
      await reloadAll();
    },
    [reloadAll]
  );

  // authed === null means the initial getSession() check hasn't resolved yet
  // — render nothing rather than flashing the login form for one frame.
  if (authed === null) return null;
  if (!authed) return <LoginGate />;
  if (passwordFlow) {
    return (
      <NewPasswordGate
        invite={passwordFlow === 'invite'}
        onDone={() => {
          // Drop the link's leftovers from the address so a reload doesn't
          // show this screen again.
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
          setPasswordFlow(null);
        }}
      />
    );
  }

  return (
    <div
      className="min-h-screen w-full"
      style={{ background: '#12192E', fontFamily: FONT_BODY }}
    >
      <div className="max-w-2xl mx-auto px-5 py-8">
        <Header
          onLogout={async () => (await getSupabase()).auth.signOut()}
          onOpenGroups={() => setTab('groups')}
          groupsActive={tab === 'groups'}
        />
        <TabBar tab={tab} setTab={setTab} count={words.length} />

        {!ready ? (
          <div className="text-center py-20" style={{ color: '#8892AE' }}>
            Учитавање…
          </div>
        ) : (
          <>
            {tab === 'practice' && (
              <Practice
                key={practiceFocus.key}
                words={words}
                tags={tags}
                groups={groups}
                onAnswer={recordAnswer}
                initialTopic={practiceFocus.topic}
                initialScope={practiceFocus.scope}
              />
            )}
            {tab === 'topics' && (
              <Topics
                words={words}
                groups={groups}
                isNewUser={words.length === 0}
                onAddWords={addTopicWords}
                onAddToTopic={addExistingToTopic}
                onPractice={(topic, place) => {
                  setPracticeFocus((prev) => ({ topic, scope: place, key: prev.key + 1 }));
                  setTab('practice');
                }}
              />
            )}
            {tab === 'words' && (
              <WordsList
                words={words}
                tags={tags}
                groups={groups}
                onDelete={deleteWord}
                onUpdate={updateWord}
                onLink={linkWords}
                onUnlink={unlinkWords}
                onTag={tagWord}
                onUntag={untagWord}
                onImport={importWords}
                onDetectPartsOfSpeech={detectPartsOfSpeech}
                onShareToGroup={shareWordToGroup}
                onUnshareFromGroup={unshareWordFromGroup}
              />
            )}
            {tab === 'add' && (
              <AddWord
                onAdd={addWordWithRelated}
                goToList={() => setTab('words')}
                words={words}
                tags={tags}
                groups={groups}
              />
            )}
            {tab === 'groups' && (
              <Groups groups={groups} onCreate={createGroup} onJoin={joinGroup} onLeave={leaveGroup} />
            )}
          </>
        )}

        {storageError && (
          <div
            className="mt-6 text-sm text-center rounded-lg py-2 px-3"
            style={{ background: '#3A1F26', color: '#E8A0A8' }}
          >
            {storageError}
          </div>
        )}
      </div>
    </div>
  );
}

function Header({ onLogout, onOpenGroups, groupsActive }) {
  return (
    <div className="flex items-center gap-3 mb-7">
      <div
        className="flex items-center justify-center rounded-lg shrink-0"
        style={{
          width: 42,
          height: 42,
          background: 'linear-gradient(155deg, #C41E3A 0%, #8E1529 100%)',
        }}
      >
        <BookMarked size={20} color="#F5F1E8" strokeWidth={2} />
      </div>
      <div className="flex-1">
        <h1
          style={{ fontFamily: FONT_DISPLAY, color: '#F5F1E8', fontSize: '1.5rem', lineHeight: 1.1 }}
        >
          речи <span style={{ color: '#C41E3A', fontStyle: 'italic' }}>&amp;</span> слова
        </h1>
        <p style={{ color: '#8892AE', fontSize: '0.8rem', marginTop: 2 }}>
          српски&nbsp;⇄&nbsp;руски речник
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {onOpenGroups && (
          <button
            type="button"
            onClick={onOpenGroups}
            className="p-2 rounded-lg"
            style={{
              color: groupsActive ? '#12192E' : '#8892AE',
              background: groupsActive ? '#D4A54A' : 'transparent',
            }}
            title="Групе"
            aria-label="Групе"
          >
            <Users size={18} />
          </button>
        )}
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="p-2 rounded-lg"
            style={{ color: '#8892AE' }}
            title="Одјава"
          >
            <LogOut size={18} />
          </button>
        )}
      </div>
    </div>
  );
}

function TabBar({ tab, setTab, count }) {
  const tabs = [
    { id: 'practice', label: 'Вежбање' },
    { id: 'topics', label: 'Теме' },
    { id: 'words', label: `Речи${count ? ` · ${count}` : ''}` },
    { id: 'add', label: 'Додај' },
  ];
  return (
    <div
      className="flex gap-1 mb-7 p-1 rounded-xl"
      style={{ background: '#1B2440', border: '1px solid #2A3355' }}
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => setTab(t.id)}
          className="flex-1 py-2 rounded-lg text-sm font-medium transition-colors"
          style={{
            fontFamily: FONT_BODY,
            background: tab === t.id ? '#F5F1E8' : 'transparent',
            color: tab === t.id ? '#12192E' : '#8892AE',
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

