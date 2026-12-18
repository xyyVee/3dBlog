import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { loadContent } from '../scripts/content.mjs';

const cli = resolve(import.meta.dirname, '../scripts/init.mjs');
const labels = ['--name', '山风来信', '--author', '云杉'];
const run = (cwd, ...args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
const readConfig = path => JSON.parse(readFileSync(join(path, 'site.config.json'), 'utf8'));
function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'island-init-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  return root;
}

test('init creates a standalone public-content workspace from any working directory', t => {
  const root = workspace(t);
  const target = join(root, '多层目录', 'my blog');
  const result = run(root, '多层目录/my blog', ...labels);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readdirSync(target).sort(), ['content', 'pets', 'site.config.json']);
  const config = readConfig(target);
  assert.equal(config.siteName, '山风来信');
  assert.equal(config.author, '云杉');
  assert.equal(config.signText, config.siteName);
  assert.equal(config.githubRepository, null);
  assert.equal(config.features.feedback, false);
  assert.equal(config.features.personalPets, false);
  const { docs } = loadContent(target);
  assert.deepEqual(Object.keys(docs).sort(), ['first-light', 'pocket-map', 'rainy-day']);
  assert.deepEqual(readdirSync(join(target, 'content')).sort(), ['first-light', 'manifest.json', 'pocket-map', 'rainy-day']);
  assert.ok(Object.values(docs).every(article => article.body.trim()));
});

test('init preserves the GitHub project and shortens Unicode labels without splitting emoji', t => {
  const root = workspace(t);
  const siteName = '🌊风里看海的人和船';
  const result = run(root, 'site', '--name', siteName, '--author', 'Lin', '--repo', 'island-dev/my.blog');
  assert.equal(result.status, 0, result.stderr);
  const site = readConfig(join(root, 'site'));
  assert.equal(site.githubRepository, 'island-dev/my.blog');
  assert.equal(site.signText, siteName);
  assert.equal(site.shortName, '🌊风里看海的');
  assert.equal(site.armMark, '🌊风里看');
});

test('init refuses existing folders, files and symlinks without changing them', t => {
  const root = workspace(t);
  mkdirSync(join(root, 'empty'));
  writeFileSync(join(root, 'file'), 'keep');
  symlinkSync('empty', join(root, 'link'), 'dir');
  for (const name of ['empty', 'file', 'link']) {
    const result = run(root, name, ...labels);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /已存在/);
  }
  assert.equal(readFileSync(join(root, 'file'), 'utf8'), 'keep');
  assert.deepEqual(readdirSync(join(root, 'empty')), []);
});

test('init validates public labels and repository before creating a directory', t => {
  const root = workspace(t);
  for (const args of [
    [], ['--name', '  ', '--author', 'A'], ['--name', '海\n岛', '--author', 'A'],
    ['--name', '水'.repeat(33), '--author', 'A'], ['--name', 'sea', '--author', 'A'.repeat(49)],
    ['--name', 'sea', '--author', '<b>'], ['--name','A|B','--author','A'], [...labels, '--repo', 'https://github.com/x/y'],
    [...labels, '--repo', 'a/..'], [...labels, '--repo', 'a/forum?title=bad']
  ]) {
    assert.notEqual(run(root, 'site', ...args).status, 0);
    assert.equal(existsSync(join(root, 'site')), false);
  }
});

test('init filters unpublished and unrelated starter files and resets private settings', t => {
  const root = workspace(t);
  const starter = join(root, 'examples/starter');
  mkdirSync(join(root, 'scripts'));
  for (const module of ['init.mjs', 'site.mjs', 'content.mjs']) {
    cpSync(resolve(import.meta.dirname, '../scripts', module), join(root, 'scripts', module));
  }
  cpSync(resolve(import.meta.dirname, '../examples/starter'), starter, { recursive: true });
  const conf = readConfig(starter);
  conf.features = { personalPets: true, feedback: true };
  conf.githubRepository = 'old/repo';
  conf.privateData = 'private-only';
  writeFileSync(join(starter, 'site.config.json'), JSON.stringify(conf));
  const content = join(starter, 'content');
  const manifestFile = join(content, 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  mkdirSync(join(content, 'draft'));
  const draft = '---\npublished: false\n---\nLocal draft';
  writeFileSync(join(content, 'draft/zh.md'), draft);
  manifest.push({ ...manifest[0], id: 'draft' });
  writeFileSync(manifestFile, JSON.stringify(manifest));
  writeFileSync(join(content, 'first-light/en.md'), draft);
  writeFileSync(join(content, 'first-light/.note'), 'private');
  const result = run(root, 'site', ...labels);
  assert.equal(result.status, 0, result.stderr);
  const config = readConfig(join(root, 'site'));
  assert.equal(config.privateData, undefined);
  assert.equal(config.githubRepository, null);
  assert.deepEqual(config.features, { personalPets: false, feedback: false });
  for (const file of ['draft', 'first-light/en.md', 'first-light/.note']) {
    assert.equal(existsSync(join(root, 'site/content', file)), false);
  }
  assert.equal(JSON.parse(readFileSync(join(root, 'site/content/manifest.json'), 'utf8')).length, 3);
});
