// The Topics screen: pick an everyday theme (food, transport, at the
// doctor...) and add its words with one tap each. Every word added here gets
// the topic's tag, so it can be practised on its own from Practice.
// The word lists themselves are in topics.js.

import React, { useState } from 'react';
import { ArrowLeft, Check, Loader2, Plus, Tag, Play } from 'lucide-react';
import { FONT_MONO, FONT_DISPLAY, FONT_BODY } from './theme';
import { TOPICS, sortTopicWords, countTopicWords, findTagByName } from './topics';
import { otherScript, partOfSpeechTagIds } from './logic';

const CARD = { background: '#1B2440', border: '1px solid #2A3355' };

// The person's own tags that aren't part-of-speech tags or one of the
// built-in topics, shown as topics of their own (no suggestions, just their
// words and a practice button).
function ownTopics(tags, words) {
  const posIds = partOfSpeechTagIds(tags);
  return (tags || [])
    .filter((t) => !posIds.has(t.id) && !TOPICS.some((topic) => findTagByName([t], topic.tag)))
    .map((t) => ({ tag: t.name, title: t.name, icon: null, words: [] }))
    .filter((topic) => countTopicWords(topic, words, tags) > 0);
}

export function Topics({ words, tags, onAddWords, onTagWords, onPractice, isNewUser }) {
  const [openTag, setOpenTag] = useState(null);
  const own = ownTopics(tags, words);
  const open = [...TOPICS, ...own].find((t) => t.tag === openTag);

  if (open) {
    return (
      <TopicView
        topic={open}
        words={words}
        tags={tags}
        onBack={() => setOpenTag(null)}
        onAddWords={onAddWords}
        onTagWords={onTagWords}
        onPractice={onPractice}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {isNewUser && (
        <div className="rounded-2xl px-6 py-6" style={CARD}>
          <p style={{ fontFamily: FONT_DISPLAY, color: '#F5F1E8', fontSize: '1.15rem' }}>Добро дошли!</p>
          <p style={{ color: '#8892AE', fontSize: '0.9rem', marginTop: 8 }}>
            Изаберите тему и додајте речи једним додиром. Затим их вежбајте у картицама.
          </p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {TOPICS.map((topic) => (
          <TopicCard key={topic.tag} topic={topic} words={words} tags={tags} onOpen={() => setOpenTag(topic.tag)} />
        ))}
      </div>
      {own.length > 0 && (
        <>
          <p style={{ fontFamily: FONT_MONO, color: '#5C6690', fontSize: '0.72rem', letterSpacing: '0.08em', marginTop: 8 }}>
            ВАШЕ ТЕМЕ
          </p>
          <div className="grid grid-cols-2 gap-2">
            {own.map((topic) => (
              <TopicCard key={topic.tag} topic={topic} words={words} tags={tags} onOpen={() => setOpenTag(topic.tag)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function TopicCard({ topic, words, tags, onOpen }) {
  const have = countTopicWords(topic, words, tags);
  const total = topic.words.length;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="rounded-xl px-4 py-3 text-left flex flex-col gap-1"
      style={CARD}
    >
      <span style={{ fontFamily: FONT_DISPLAY, color: '#F5F1E8', fontSize: '1rem', overflowWrap: 'anywhere' }}>
        {topic.icon ? `${topic.icon} ` : <Tag size={13} color="#8892AE" style={{ display: 'inline', marginRight: 6 }} />}
        {topic.title}
      </span>
      <span style={{ fontFamily: FONT_MONO, color: have ? '#D4A54A' : '#5C6690', fontSize: '0.72rem' }}>
        {total ? `${have} / ${total}` : `${have}`} речи
      </span>
    </button>
  );
}

function TopicView({ topic, words, tags, onBack, onAddWords, onTagWords, onPractice }) {
  // sr of the entries being saved right now, so their buttons can spin.
  const [busy, setBusy] = useState(() => new Set());
  const { added, untagged, suggested } = sortTopicWords(topic, words, tags);
  const tag = findTagByName(tags, topic.tag);
  const listed = new Set([...added, ...untagged].map((e) => e.word.id));
  // Words the person tagged with this topic themselves, beyond the list.
  const extra = tag ? words.filter((w) => w.tagIds.includes(tag.id) && !listed.has(w.id)) : [];
  const haveCount = added.length + extra.length;

  const run = async (entries, action) => {
    if (entries.length === 0) return;
    setBusy((prev) => new Set([...prev, ...entries.map((e) => e.sr)]));
    try {
      await action(entries);
    } finally {
      setBusy((prev) => {
        const next = new Set(prev);
        entries.forEach((e) => next.delete(e.sr));
        return next;
      });
    }
  };
  const add = (entries) => run(entries, (list) => onAddWords(topic.tag, list));
  const tagExisting = (entries) => run(entries, (list) => onTagWords(topic.tag, list.map((e) => e.word)));
  const anyBusy = busy.size > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="p-2 rounded-lg" style={{ color: '#8892AE' }} aria-label="Назад на теме">
          <ArrowLeft size={18} />
        </button>
        <h2 className="flex-1" style={{ fontFamily: FONT_DISPLAY, color: '#F5F1E8', fontSize: '1.3rem' }}>
          {topic.icon ? `${topic.icon} ` : ''}
          {topic.title}
        </h2>
        {haveCount > 0 && tag && (
          <button
            type="button"
            onClick={() => onPractice(tag.id)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium"
            style={{ background: '#C41E3A', color: '#F5F1E8', fontFamily: FONT_BODY }}
          >
            <Play size={14} /> Вежбај ({haveCount})
          </button>
        )}
      </div>

      {(suggested.length > 0 || untagged.length > 0) && (
        <Section
          title={`ПРЕДЛОЗИ · ${suggested.length + untagged.length}`}
          action={
            <button
              type="button"
              disabled={anyBusy}
              onClick={async () => {
                await add(suggested);
                await tagExisting(untagged);
              }}
              className="text-xs px-3 py-1.5 rounded-md"
              style={{ background: '#F5F1E8', color: '#12192E', fontFamily: FONT_BODY, opacity: anyBusy ? 0.5 : 1 }}
            >
              Додај све
            </button>
          }
        >
          {suggested.map((e) => (
            <Row key={e.sr} sr={e.sr} ru={e.ru}>
              <RowButton busy={busy.has(e.sr)} onClick={() => add([e])} label={`Додај ${e.sr}`}>
                <Plus size={16} />
              </RowButton>
            </Row>
          ))}
          {untagged.map((e) => (
            <Row key={e.sr} sr={e.word.sr} ru={e.word.ru} note="већ је у вашим речима">
              <RowButton busy={busy.has(e.sr)} onClick={() => tagExisting([e])} label={`Додај ${e.sr} у тему`}>
                <Tag size={15} />
              </RowButton>
            </Row>
          ))}
        </Section>
      )}

      {haveCount > 0 && (
        <Section title={`ВАШЕ РЕЧИ · ${haveCount}`}>
          {[...added.map((e) => e.word), ...extra].map((w) => (
            <Row key={w.id} sr={w.sr} ru={w.ru}>
              <span className="p-2" style={{ color: '#D4A54A' }}>
                <Check size={16} />
              </span>
            </Row>
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({ title, action, children }) {
  return (
    <div className="rounded-2xl px-4 py-3 flex flex-col" style={CARD}>
      <div className="flex items-center justify-between py-1.5">
        <span style={{ fontFamily: FONT_MONO, color: '#5C6690', fontSize: '0.72rem', letterSpacing: '0.08em' }}>{title}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

function Row({ sr, ru, note, children }) {
  return (
    <div className="flex items-center gap-3 py-2" style={{ borderTop: '1px solid #2A3355' }}>
      <div className="flex-1 min-w-0">
        <div style={{ fontFamily: FONT_DISPLAY, color: '#F5F1E8', fontSize: '1rem' }}>
          {sr} <span style={{ color: '#5C6690', fontSize: '0.85rem' }}>{otherScript(sr)}</span>
        </div>
        <div style={{ color: '#8892AE', fontSize: '0.85rem' }}>
          {ru}
          {note && <span style={{ color: '#5C6690', fontSize: '0.78rem' }}> · {note}</span>}
        </div>
      </div>
      {children}
    </div>
  );
}

function RowButton({ busy, onClick, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="p-2 rounded-lg shrink-0"
      style={{ color: '#F5F1E8', background: '#2A3355' }}
      aria-label={label}
      title={label}
    >
      {busy ? <Loader2 size={16} className="animate-spin" /> : children}
    </button>
  );
}
