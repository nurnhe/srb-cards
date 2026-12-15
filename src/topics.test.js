import { describe, it, expect } from 'vitest';
import { TOPICS, sortTopicWords, topicWords, topicTitle } from './topics';
import { normalize, cyrillicToLatin } from './logic';

describe('TOPICS word lists', () => {
  it('has no Serbian word in two topics, or twice in one', () => {
    const seen = new Map();
    for (const topic of TOPICS) {
      for (const [sr] of topic.words) {
        expect(seen.get(sr), `${sr} is in ${seen.get(sr)} and ${topic.id}`).toBeUndefined();
        seen.set(sr, topic.id);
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

  it('keeps topic ids unique, lower case and short enough for the server (50 characters)', () => {
    const names = TOPICS.map((t) => t.id);
    names.forEach((n) => expect(n).toBe(n.trim().toLowerCase()));
    expect(new Set(names).size).toBe(names.length);
    names.forEach((n) => expect(n.length).toBeLessThanOrEqual(50));
  });
});

describe('sortTopicWords', () => {
  const topic = { id: 'hrana', words: [['hleb', 'хлеб'], ['mleko', 'молоко'], ['sir', 'сыр'], ['riba', 'рыба']] };

  it('suggests everything to someone with no words', () => {
    const { added, existing, suggested } = sortTopicWords(topic, [], 'mine');
    expect(added).toEqual([]);
    expect(existing).toEqual([]);
    expect(suggested.map((e) => e.sr)).toEqual(['hleb', 'mleko', 'sir', 'riba']);
  });

  it('for my own words: tells apart words in the topic from words saved without it', () => {
    const words = [
      { id: 'w1', sr: 'hleb', mine: true, topics: ['hrana'], groupIds: [] },
      // Saved in Cyrillic spelling, no topic yet — still the same word.
      { id: 'w2', sr: 'млеко', mine: true, topics: [], groupIds: [] },
      // Someone else's word I can see — not mine, so it doesn't count here.
      { id: 'w3', sr: 'sir', mine: false, topics: ['hrana'], groupIds: ['g1'] },
    ];
    const { added, existing, suggested } = sortTopicWords(topic, words, 'mine');
    expect(added.map((e) => e.word.id)).toEqual(['w1']);
    expect(existing.map((e) => e.word.id)).toEqual(['w2']);
    expect(suggested.map((e) => e.sr)).toEqual(['sir', 'riba']);
  });

  it('for a group: a groupmate\'s word counts, and my unshared word is offered instead of a copy', () => {
    const words = [
      { id: 'w1', sr: 'hleb', mine: false, topics: ['hrana'], groupIds: ['g1'] },
      { id: 'w2', sr: 'mleko', mine: true, topics: ['hrana'], groupIds: [] },
      { id: 'w3', sr: 'sir', mine: true, topics: [], groupIds: ['g1'] },
    ];
    const { added, existing, suggested } = sortTopicWords(topic, words, 'g1');
    expect(added.map((e) => e.word.id)).toEqual(['w1']);
    expect(existing.map((e) => e.word.id)).toEqual(['w2', 'w3']);
    expect(suggested.map((e) => e.sr)).toEqual(['riba']);
  });

  it('lists every word in a topic at a place, including ones not on the built-in list', () => {
    const words = [
      { id: 'w1', sr: 'hleb', mine: true, topics: ['hrana'], groupIds: ['g1'] },
      { id: 'w2', sr: 'burek', mine: false, topics: ['hrana'], groupIds: ['g1'] },
      { id: 'w3', sr: 'kuća', mine: true, topics: [], groupIds: ['g1'] },
    ];
    expect(topicWords('hrana', words, 'g1').map((w) => w.id)).toEqual(['w1', 'w2']);
    expect(topicWords('hrana', words, 'mine').map((w) => w.id)).toEqual(['w1']);
  });

  it('names a topic by its title, or by its id when it isn\'t a built-in one', () => {
    expect(topicTitle('hrana')).toBe('Храна');
    expect(topicTitle('moja tema')).toBe('moja tema');
  });
});
