import { describe, it, expect } from 'vitest';
import { TOPICS, sortTopicWords, countTopicWords, findTagByName } from './topics';
import { normalize, cyrillicToLatin } from './logic';

describe('TOPICS word lists', () => {
  it('has no Serbian word in two topics, or twice in one', () => {
    const seen = new Map();
    for (const topic of TOPICS) {
      for (const [sr] of topic.words) {
        expect(seen.get(sr), `${sr} is in ${seen.get(sr)} and ${topic.tag}`).toBeUndefined();
        seen.set(sr, topic.tag);
      }
    }
  });

  it('writes Serbian in lower-case Latin, the way the server stores it', () => {
    for (const topic of TOPICS) {
      for (const [sr] of topic.words) {
        expect(sr).toBe(sr.toLowerCase());
        expect(cyrillicToLatin(sr)).toBe(sr);
      }
    }
  });

  it('has a Russian translation for every word, without ё or stray punctuation', () => {
    for (const topic of TOPICS) {
      for (const [sr, ru] of topic.words) {
        expect(ru.trim(), sr).not.toBe('');
        expect(ru, sr).not.toMatch(/[ёЁ]/);
        ru.split(',').forEach((v) => expect(normalize(v), sr).toBe(v.trim()));
      }
    }
  });

  it('keeps topic tags unique and short enough for the server (50 characters)', () => {
    const names = TOPICS.map((t) => t.tag);
    expect(new Set(names).size).toBe(names.length);
    names.forEach((n) => expect(n.length).toBeLessThanOrEqual(50));
  });
});

describe('sortTopicWords', () => {
  const topic = { tag: 'hrana', words: [['hleb', 'хлеб'], ['mleko', 'молоко'], ['sir', 'сыр']] };
  const tags = [{ id: 't1', name: 'Hrana' }];

  it('suggests everything to someone with no words', () => {
    const { added, untagged, suggested } = sortTopicWords(topic, [], []);
    expect(added).toEqual([]);
    expect(untagged).toEqual([]);
    expect(suggested.map((e) => e.sr)).toEqual(['hleb', 'mleko', 'sir']);
  });

  it('tells apart words already in the topic from words saved without it', () => {
    const words = [
      { id: 'w1', sr: 'hleb', ru: 'хлеб', tagIds: ['t1'] },
      // Saved in Cyrillic spelling, no topic tag yet — still the same word.
      { id: 'w2', sr: 'млеко', ru: 'молоко', tagIds: [] },
    ];
    const { added, untagged, suggested } = sortTopicWords(topic, words, tags);
    expect(added.map((e) => e.word.id)).toEqual(['w1']);
    expect(untagged.map((e) => e.word.id)).toEqual(['w2']);
    expect(suggested.map((e) => e.sr)).toEqual(['sir']);
  });

  it('counts words tagged with the topic, including ones not on the list', () => {
    const words = [
      { id: 'w1', sr: 'hleb', tagIds: ['t1'] },
      { id: 'w3', sr: 'burek', tagIds: ['t1'] },
      { id: 'w4', sr: 'kuća', tagIds: [] },
    ];
    expect(countTopicWords(topic, words, tags)).toBe(2);
    expect(countTopicWords(topic, words, [])).toBe(0);
  });

  it('matches tag names ignoring case', () => {
    expect(findTagByName(tags, 'HRANA')?.id).toBe('t1');
    expect(findTagByName(tags, 'prevoz')).toBeNull();
  });
});
