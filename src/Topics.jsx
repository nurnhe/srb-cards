// The Topics screen: pick an everyday theme (food, transport, at the
// doctor...) and add its words with one tap each. A topic belongs to the
// word, so when the words go to a study group, every member sees them under
// the same topic. The word lists themselves are in topics.js.

import React, { useState } from 'react';
import { ArrowLeft, Check, Loader2, Plus, Play, FolderInput } from 'lucide-react';
import { FONT_MONO, FONT_DISPLAY, FONT_BODY } from './theme';
import { TOPICS, sortTopicWords, topicWords } from './topics';
import { otherScript } from './logic';
import { TagFilterPill } from './components/Pills';

const CARD = { background: '#1B2440', border: '1px solid #2A3355' };

// `place` is where words are added and counted: a group id, or 'mine' for
// the person's own words only. With groups, the first group is the default,
// since topics are meant to be shared.
export function Topics({ words, groups, isNewUser, onAddWords, onAddToTopic, onPractice }) {
  const [openId, setOpenId] = useState(null);
  const [chosenPlace, setPlace] = useState(null);
  const hasGroups = groups && groups.length > 0;
  const place =
    chosenPlace && (chosenPlace === 'mine' || groups.some((g) => g.id === chosenPlace))
      ? chosenPlace
      : hasGroups
        ? groups[0].id
        : 'mine';
  const open = TOPICS.find((t) => t.id === openId);

  const placeBar = hasGroups && (
    <div className="flex flex-wrap items-center gap-1.5">
      {groups.map((g) => (
        <TagFilterPill key={g.id} active={place === g.id} label={g.name} onClick={() => setPlace(g.id)} />
      ))}
      <TagFilterPill active={place === 'mine'} label="Само моје" onClick={() => setPlace('mine')} />
    </div>
  );

  if (open) {
    return (
      <TopicView
        topic={open}
        words={words}
        place={place}
        placeBar={placeBar}
        placeName={hasGroups && place !== 'mine' ? groups.find((g) => g.id === place)?.name : null}
        onBack={() => setOpenId(null)}
        onAddWords={onAddWords}
        onAddToTopic={onAddToTopic}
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
      {placeBar}
      <div className="grid grid-cols-2 gap-2">
        {TOPICS.map((topic) => {
          const have = topicWords(topic.id, words, place).length;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => setOpenId(topic.id)}
              className="rounded-xl px-4 py-3 text-left flex flex-col gap-1"
              style={CARD}
            >
              <span style={{ fontFamily: FONT_DISPLAY, color: '#F5F1E8', fontSize: '1rem' }}>
                {topic.icon} {topic.title}
              </span>
              <span style={{ fontFamily: FONT_MONO, color: have ? '#D4A54A' : '#5C6690', fontSize: '0.72rem' }}>
                {have} / {topic.words.length} речи
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TopicView({ topic, words, place, placeBar, placeName, onBack, onAddWords, onAddToTopic, onPractice }) {
  // sr of the entries being saved right now, so their buttons can spin.
  const [busy, setBusy] = useState(() => new Set());
  const { existing, suggested } = sortTopicWords(topic, words, place);
  const inTopic = topicWords(topic.id, words, place);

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
  const add = (entries) => run(entries, (list) => onAddWords(topic.id, list, place));
  const addExisting = (entries) => run(entries, (list) => onAddToTopic(topic.id, list.map((e) => e.word), place));
  const anyBusy = busy.size > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="p-2 rounded-lg" style={{ color: '#8892AE' }} aria-label="Назад на теме">
          <ArrowLeft size={18} />
        </button>
        <h2 className="flex-1" style={{ fontFamily: FONT_DISPLAY, color: '#F5F1E8', fontSize: '1.3rem' }}>
          {topic.icon} {topic.title}
        </h2>
        {inTopic.length > 0 && (
          <button
            type="button"
            onClick={() => onPractice(topic.id, place)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium"
            style={{ background: '#C41E3A', color: '#F5F1E8', fontFamily: FONT_BODY }}
          >
            <Play size={14} /> Вежбај ({inTopic.length})
          </button>
        )}
      </div>
      {placeBar}
      {placeName && (
        <p style={{ color: '#8892AE', fontSize: '0.85rem', marginTop: -6 }}>
          Речи које додате овде виде сви у групи „{placeName}“.
        </p>
      )}

      {(suggested.length > 0 || existing.length > 0) && (
        <Section
          title={`ПРЕДЛОЗИ · ${suggested.length + existing.length}`}
          action={
            <button
              type="button"
              disabled={anyBusy}
              onClick={async () => {
                await add(suggested);
                await addExisting(existing);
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
          {existing.map((e) => (
            <Row key={e.sr} sr={e.word.sr} ru={e.word.ru} note="већ је сачувана">
              <RowButton busy={busy.has(e.sr)} onClick={() => addExisting([e])} label={`Додај ${e.sr} у тему`}>
                <FolderInput size={15} />
              </RowButton>
            </Row>
          ))}
        </Section>
      )}

      {inTopic.length > 0 && (
        <Section title={`У ТЕМИ · ${inTopic.length}`}>
          {inTopic.map((w) => (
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
