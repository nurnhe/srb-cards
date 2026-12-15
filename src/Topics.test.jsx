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
    act(() => root.render(<Topics words={[]} tags={[]} isNewUser onAddWords={() => {}} onTagWords={() => {}} onPractice={() => {}} />));
    expect(container.textContent).toContain('Добро дошли');
    TOPICS.forEach((t) => expect(container.textContent).toContain(t.title));
  });

  it('adds one suggested word, then tags an existing one and adds the rest with "Додај све"', async () => {
    const food = TOPICS.find((t) => t.tag === 'hrana');
    const added = [];
    const tagged = [];
    // "hleb" is already saved, but not in the food topic yet.
    const words = [{ id: 'w1', sr: 'hleb', ru: 'хлеб', tagIds: [] }];
    act(() =>
      root.render(
        <Topics
          words={words}
          tags={[]}
          onAddWords={async (tag, entries) => added.push([tag, entries.map((e) => e.sr)])}
          onTagWords={async (tag, list) => tagged.push([tag, list.map((w) => w.id)])}
          onPractice={() => {}}
        />
      )
    );
    act(() => buttonByText(food.title).click());
    expect(container.textContent).toContain('већ је у вашим речима');

    await act(async () => container.querySelector('[aria-label="Додај mleko"]').click());
    expect(added).toEqual([['hrana', ['mleko']]]);

    await act(async () => buttonByText('Додај све').click());
    expect(added[1][0]).toBe('hrana');
    expect(added[1][1]).not.toContain('hleb');
    expect(added[1][1].length).toBe(food.words.length - 1);
    expect(tagged).toEqual([['hrana', ['w1']]]);
  });
});
