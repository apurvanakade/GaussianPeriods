import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOPIC_PAGE_CONTENT } from '../topic-content.js';

const root = new URL('../', import.meta.url);

// The related-topics links point at <key>.html, and each page renders the
// content its body's data-topic names.
test('every topic has its page, which renders that topic', () => {
  for (const key of Object.keys(TOPIC_PAGE_CONTENT)) {
    const html = readFileSync(new URL(`${key}.html`, root), 'utf8');
    assert.match(html, new RegExp(`<body[^>]* data-topic="${key}"`), `${key}.html sets data-topic`);
    assert.match(
      html,
      /<script type="module" src="topic-page\.js"><\/script>/,
      `${key}.html loads topic-page.js`
    );
  }
});
