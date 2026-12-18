import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadContent} from '../scripts/content.mjs';

const post = (body, extra = '') =>
  '---\ntitle: "在海边"\ndate: "2024-02-29"\nsummary: "第一篇游记"\n' + extra + 'published: true\n---\n\n' + body + '\n';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'island-content-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const index = [
    {id:'map', scene:'harbor', type:'product', slot:0, no:'01'},
    {id:'post', scene:'library', type:'tech', slot:0, no:'01'},
    {id:'trip', scene:'villa', type:'diary', slot:0, no:'01'}
  ];
  const path = (...parts) => join(root, 'content', ...parts);
  function put(id, body, lang = 'zh') {
    mkdirSync(path(id), {recursive: true});
    writeFileSync(path(id, lang + '.md'), body);
  }
  function load(extra = []) {
    writeFileSync(path('manifest.json'), JSON.stringify([...index, ...extra]));
    return loadContent(root);
  }
  for (const {id} of index) put(id, post('## ' + id));
  return {root, path, put, index, load};
}

test('published articles supply the catalogue and support partial locale fallback', t => {
  const {put,load} = fixture(t);
  put('post', post('A\n\n---\n\nB', 'short: "游记"\nnote: "灯塔"\n').replaceAll('\n', '\r\n'));
  put('post', '---\npublished: true\n---\n\n## Hello', 'en');
  put('post', '---\npublished: false\n---\nDraft', 'ja');
  const {rows, articles, docs, translations} = load();
  assert.deepEqual(rows[1], ['post',1,0,'tech','01','游记','在海边','灯塔','post']);
  assert.deepEqual(docs.post, {date: '2024-02-29', body: 'A\n\n---\n\nB'});
  assert.equal(articles.post.summary, '第一篇游记');
  assert.deepEqual(translations, {post:{en:'## Hello'}});
  assert.equal(docs.map.body, '## map');
  assert.equal(docs.trip.body, '## trip');
});

test('unlisted files, drafts, their translations and unpublished media cannot enter output', t => {
  const {path,put,index,load} = fixture(t);
  put('hidden', post('PRIVATE'));
  put('draft', '---\npublished: false\n---\nPRIVATE');
  put('not-approved', '---\ntitle: "PRIVATE"\n---\nPRIVATE');
  symlinkSync(path('hidden','zh.md'), path('draft','en.md'));
  const got = load(['draft','not-approved'].map(id => ({...index[0],id})));
  assert.doesNotMatch(JSON.stringify(got), /PRIVATE|draft|not-approved|hidden/);
  assert.equal(got.rows.length,3);
});

test('interactive descriptions are readable without replacing the interactive renderer', t => {
  const {index,load} = fixture(t);
  index[0].interactive = true;
  const {articles,docs,rows} = load();
  assert.equal(articles.map.body, '## map');
  assert.equal(docs.map, undefined);
  assert.equal(rows[0][8], undefined);
});

test('manifest rejects invalid scenes, reserved identifiers and ambiguous placements', t => {
  const {index,put,load} = fixture(t);
  put('more', post('public'));
  const item = {...index[0],id:'more',slot:1,no:'02'};
  for (const [change, pattern] of [
    [{id:'../secret'}, /id/], [{id:'about'}, /id/], [{id:'constructor'}, /id/],
    [{id:'map'}, /id 重复/], [{scene:'toString'}, /scene/],
    [{slot:0}, /slot 重复/], [{no:'01'}, /no 重复/],
    [{slot:2}, /slot/], [{slot:1.5}, /slot/], [{no:'04'}, /no/],
    [{type:'diary'}, /type/], [{file:'/tmp/secret'}, /字段/]
  ]) assert.throws(() => load([{...item,...change}]),pattern);
  put('trip', post('old').replace('published: true','published: false'));
  assert.throws(() => load(),/villa/);
});

test('rejects invalid metadata, incorrect dates, and missing article bodies', t => {
  const {put,load} = fixture(t);
  for (const [text, pattern] of [
    [post('A').replace('2024-02','2025-02'), /日期/],
    [post('A','published: false\n'), /字段重复/],
    [post('A','coverPath: "../../private"\n'), /字段/],
    [post('A').replace('published: true','published: yes'), /published/],
    [post(''), /正文/], ['no metadata', /文稿信息/]
  ]) {
    put('post',text);
    assert.throws(() => load(),pattern);
  }
});

test('a symlink cannot import data as a manifest, article directory or translated post', t => {
  const {root,path,put,load} = fixture(t);
  put('private',post('PRIVATE'));
  symlinkSync(path('private','zh.md'), path('trip','en.md'));
  assert.throws(() => load(),/链接/);
  rmSync(path('trip'), {recursive:true});
  symlinkSync(path('private'), path('trip'), 'dir');
  assert.throws(() => load(),/链接/);
  rmSync(path('manifest.json'));
  symlinkSync(path('private','zh.md'), path('manifest.json'));
  assert.throws(() => loadContent(root),/链接/);
});
