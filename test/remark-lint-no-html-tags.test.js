import assert from 'node:assert/strict';
import test from 'node:test';
import { remark } from 'remark';
import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import lintNoHtmlTags from '../linters/remark-lint-no-html-tags.js';

async function lint(source) {
  const processor = remark().use(remarkFrontmatter, ['yaml']).use(remarkGfm).use(lintNoHtmlTags, ['warning']);
  const file = await processor.process(source);
  return file.messages.map((message) => message.message);
}

test('allows a standalone Table tag before a pipe table with or without a blank line', async () => {
  const tableTag = '<Table slots="table" variant="block-example, merged-cells" />';
  const pipeTable = '| Header ||\n| --- | --- |\n| `<td>` | Second |';
  assert.deepEqual(await lint(`${tableTag}\n\n${pipeTable}`), []);
  assert.deepEqual(await lint(`${tableTag}\n${pipeTable}`), []);
});

test('allows a second top-level Table tag after a heading without blank lines', async () => {
  const table = '<Table slots="table" />\n| Header |\n| --- |\n| `<td>` |';

  assert.deepEqual(await lint(`${table}\n## Next\n${table}`), []);
});

test('allows greater-than signs inside quoted Table attributes', async () => {
  for (const caption of ['"1 > 0"', "'1 > 0'"]) {
    const table = `<Table slots="table" caption=${caption} />\n| Header |\n| --- |\n| Row |`;

    assert.deepEqual(await lint(table), []);
  }
});

test('rejects raw HTML table tags', async () => {
  const messages = await lint('<table><tr><td>raw</td></tr></table>');

  assert(messages.some((message) => message.includes('HTML tag <table> is not allowed')));
});

test('rejects raw HTML after an allowed standalone Table tag', async () => {
  const messages = await lint('<Table slots="table" />\n<table><tr><td>raw</td></tr></table>');

  assert(messages.some((message) => message.includes('HTML tag <table> is not allowed')));
  assert(!messages.some((message) => message.includes('<Table/> is not allowed')));
});

test('rejects raw HTML in a pipe table without a blank line after the Table tag', async () => {
  const messages = await lint('<Table slots="table" />\n| Header |\n| --- |\n| <td> |');

  assert(messages.some((message) => message.includes('HTML tag <td> is not allowed')));
});

test('rejects raw HTML between frontmatter-like lines after the Table tag', async () => {
  const messages = await lint('<Table slots="table" />\n---\n<div>Raw</div>\n---');

  assert(messages.some((message) => message.includes('HTML tag <div> is not allowed')));
});

test('rejects a Table tag followed by content on the same line', async () => {
  const messages = await lint('<Table slots="table" /> | Header |');

  assert(messages.some((message) => message.includes('<Table/> is not allowed')));
});

test('rejects a Table component nested in raw HTML', async () => {
  const messages = await lint('<div>\n<Table slots="table" />\n</div>');

  assert(messages.some((message) => message.includes('<Table/> is not allowed')));
});

test('rejects a nested Table tag in Markdown following a top-level Table tag', async () => {
  const messages = await lint('<Table slots="table" />\n> <Table slots="table" />');

  assert.equal(messages.filter((message) => message.includes('<Table/> is not allowed')).length, 1);
});
