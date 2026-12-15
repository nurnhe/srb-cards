// @vitest-environment jsdom
//
// The Topics screen rendered in a simulated browser (jsdom), the same way as
// VariantsEditor.test.jsx: open a topic, add one word, add the rest at once.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Topics } from './Topics';
import { TOPICS } from './topics';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const buttonByText = (text) =>
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent.includes(text));

describe('Topics screen', () => {
  it('welcomes a new user and lists every topic', () => {
    act(() => root.render(<Topics words={[]} groups={[]} isNewUser onAddWords={() => {}} onAddToTopic={() => {}} onPractice={() => {}} />));
    expect(container.textContent).toContain('Добро дошли');
    TOPICS.forEach((t) => expect(container.textContent).toContain(t.title));
  });

  it('adds words to the first group by default: one, then the rest with "Додај све"', async () => {
    const food = TOPICS.find((t) => t.id === 'hrana');
    const added = [];
    const moved = [];
    const practiced = [];
    // "hleb" is my own word, not shared to the group yet; "sir" is a
    // groupmate's word already in the topic.
    const words = [
      { id: 'w1', sr: 'hleb', ru: 'хлеб', mine: true, topics: [], groupIds: [] },
      { id: 'w2', sr: 'sir', ru: 'сыр', mine: false, topics: ['hrana'], groupIds: ['g1'] },
    ];
    act(() =>
      root.render(
        <Topics
          words={words}
          groups={[{ id: 'g1', name: 'Друштво' }]}
          onAddWords={async (topic, entries, place) => added.push([topic, entries.map((e) => e.sr), place])}
          onAddToTopic={async (topic, list, place) => moved.push([topic, list.map((w) => w.id), place])}
          onPractice={(topic, place) => practiced.push([topic, place])}
        />
      )
    );
    act(() => buttonByText(food.title).click());
    expect(container.textContent).toContain('виде сви у групи „Друштво“');
    expect(container.textContent).toContain('већ је сачувана');

    await act(async () => container.querySelector('[aria-label="Додај mleko"]').click());
    expect(added).toEqual([['hrana', ['mleko'], 'g1']]);

    await act(async () => buttonByText('Додај све').click());
    expect(added[1][1]).not.toContain('hleb');
    expect(added[1][1]).not.toContain('sir');
    expect(added[1][1].length).toBe(food.words.length - 2);
    expect(moved).toEqual([['hrana', ['w1'], 'g1']]);

    act(() => buttonByText('Вежбај').click());
    expect(practiced).toEqual([['hrana', 'g1']]);
  });

  it('can add to my own words only instead of the group', async () => {
    const added = [];
    act(() =>
      root.render(
        <Topics
          words={[]}
          groups={[{ id: 'g1', name: 'Друштво' }]}
          onAddWords={async (topic, entries, place) => added.push(place)}
          onAddToTopic={async () => {}}
          onPractice={() => {}}
        />
      )
    );
    act(() => buttonByText('Само моје').click());
    act(() => buttonByText('Храна').click());
    await act(async () => container.querySelector('[aria-label="Додај hleb"]').click());
    expect(added).toEqual(['mine']);
  });
});
