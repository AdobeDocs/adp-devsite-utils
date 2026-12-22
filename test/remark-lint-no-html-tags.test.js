import assert from 'node:assert/strict';
import test from 'node:test';
import { remark } from 'remark';
import remarkGfm from 'remark-gfm';
import lintNoHtmlTags from '../linters/remark-lint-no-html-tags.js';

async function lint(source) {
  const processor = remark().use(remarkGfm).use(lintNoHtmlTags, ['warning']);
  const file = await processor.process(source);
  return file.messages.map((message) => message.message);
}

test('allows a pipe table after a root-level self-closing Table with or without a blank line', async () => {
  const tag = '<Table slots="table" variant="block-example, merged-cells" />';
  const slot = '| Header ||\n| --- | --- |\n| First | Second |';
  assert.deepEqual(await lint(`${tag}\n\n${slot}`), []);
  assert.deepEqual(await lint(`${tag}\n${slot}`), []);
});

test('continues to reject raw HTML table tags', async () => {
  const messages = await lint('<table><tr><td>raw</td></tr></table>');

  assert(messages.some((message) => message.includes('HTML tag <table> is not allowed')));
});

test('still checks raw HTML after a standalone Table tag', async () => {
  const messages = await lint('<Table slots="table" />\n<table><tr><td>raw</td></tr></table>');

  assert(messages.some((message) => message.includes('HTML tag <table> is not allowed')));
  assert(!messages.some((message) => message.includes('<Table/> is not allowed')));
});

test('rejects content on the same line as a Table tag', async () => {
  const messages = await lint('<Table slots="table" /> | Header |');

  assert(messages.some((message) => message.includes('<Table/> is not allowed')));
});

test('rejects a Table component nested in raw HTML', async () => {
  const messages = await lint('<div>\n<Table slots="table" />\n</div>');

  assert(messages.some((message) => message.includes('<Table/> is not allowed')));
});
