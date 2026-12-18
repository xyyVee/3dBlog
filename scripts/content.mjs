import {lstatSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const scenes = {
  harbor: {route: 2, types: ['product', 'lab'], min: -1, max: 1},
  library: {route: 1, types: ['log', 'tech', 'idea'], min: 0, max: Number.MAX_SAFE_INTEGER},
  villa: {route: 0, types: ['album', 'comic', 'diary'], min: 0, max: 4}
};
const manifestFields = new Set(['id', 'scene', 'type', 'slot', 'no', 'interactive']);
const knownFields = new Set(['title', 'short', 'note', 'date', 'category', 'summary', 'readTime', 'published']);
const locales = ['ja', 'ko', 'en'];

function check(ok, where, reason) {
  if (!ok) throw new Error(where + ' — ' + reason);
}

// The manifest is the only index. Never follow links out of the selected content tree.
function directory(path) {
  check(lstatSync(path).isDirectory(), path, '需要真实目录，不能是符号链接');
  return path;
}
function read(path, optional = false) {
  const stat = lstatSync(path, {throwIfNoEntry: false});
  if (!stat && optional) return null;
  check(stat?.isFile(), path, '缺少文件或使用了符号链接');
  return readFileSync(path, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

function publication(path, optional = false) {
  const raw = read(path, optional);
  if (raw === null) return null;
  const parsed = raw.match(/^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/);
  check(parsed, path, '需要用两行 --- 标记文稿信息');
  const meta = Object.create(null);
  for (const line of parsed[1].split('\n')) {
    if (!line.trim()) continue;
    const pair = line.match(/^([a-zA-Z]+):\s*(.*?)\s*$/);
    check(pair && knownFields.has(pair[1]), path, '无法识别的文稿字段');
    const [, key, value] = pair;
    check(!Object.hasOwn(meta, key), path, '字段重复 ' + key);
    if (key === 'published') {
      check(value === 'true' || value === 'false', path, 'published 必须为 true 或 false');
      meta.published = value === 'true';
    } else {
      try {
        meta[key] = value.startsWith('"') ? JSON.parse(value) : value;
      } catch {
        throw new Error(path + ' — 请检查 ' + key + ' 的双引号与转义符');
      }
    }
  }
  if (!meta.published) return null;
  for (const [k,v] of Object.entries(meta)) {
    if (k !== 'published') check(v.trim() && !/[\x00-\x1f]/.test(v), path, k + ' 应为单行文字');
  }
  if (meta.date) {
    const d = new Date(meta.date + 'T00:00:00Z');
    check(/^\d{4}-\d{2}-\d{2}$/.test(meta.date) && !Number.isNaN(+d) &&
      d.toISOString().slice(0, 10) === meta.date, path, '需要有效日期 YYYY-MM-DD');
  }
  const body = parsed[2].trim();
  check(body, path, '已发布的文稿缺少正文');
  return {...meta, body};
}

export function loadContent(root = new URL('../', import.meta.url)) {
  const base = directory(join(root instanceof URL ? fileURLToPath(root) : root, 'content'));
  const manifest = JSON.parse(read(join(base, 'manifest.json')));
  check(Array.isArray(manifest), 'manifest.json', '需要内容数组');
  const ids = new Set(), slots = new Set(), codes = new Set(), active = new Set();
  const rows = [], docs = {}, translations = {}, articles = {};
  for (const [i, record] of manifest.entries()) {
    const label = 'manifest.json[' + i + ']';
    check(record && typeof record === 'object' && !Array.isArray(record), label, '需要条目对象');
    for (const key of Object.keys(record)) check(manifestFields.has(key), label, '无法识别的条目字段 ' + key);
    const {id, scene, type, slot, no, interactive = false} = record;
    check(typeof id === 'string' && id.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)
      && !['about', 'constructor'].includes(id), label, 'id 应使用小写字母、数字和短横线，且不能是保留名');
    check(!ids.has(id), label, 'id 重复 ' + id);
    ids.add(id);
    const dir = directory(join(base, id));
    const article = publication(join(dir, 'zh.md'));
    if (!article) continue;
    check(typeof scene === 'string' && Object.hasOwn(scenes, scene), id, '未知场景 scene');
    const spec = scenes[scene];
    check(spec.types.includes(type), id, '场景不支持该 type');
    check(Number.isSafeInteger(slot) && slot >= spec.min && slot <= spec.max, id, '位置 slot 超出场景范围');
    check(!slots.has(scene + slot), id, '场景中 slot 重复');
    slots.add(scene + slot);
    check(typeof no === 'string' && /^(?:0[1-9]|[1-9]\d+)$/.test(no)
      && (scene !== 'harbor' || Number(no) <= 3), id, 'no 应为从 01 开始的编号，码头最大为 03');
    const code = (scene === 'villa' ? type : scene) + no;
    check(!codes.has(code), id, '同类展示编号 no 重复');
    codes.add(code);
    check(typeof interactive === 'boolean' && (!interactive || ['product','lab','album','comic'].includes(type)),
      id, 'interactive 只适用于带交互的产品、实验、相册和漫画');
    const {title, summary, short = title, note = summary, date, body} = article;
    check(title && summary && (interactive || date), id, '需要 title、summary 和普通文章的 date');
    const row = [id, spec.route, slot, type, no, short, title, note];
    if (!interactive) {
      row.push(id);
      docs[id] = {date, body};
      for (const lang of locales) {
        const translated = publication(join(dir, lang + '.md'), true);
        if (translated) (translations[id] ??= {})[lang] = translated.body;
      }
    }
    articles[id] = {...record, ...article, short, note};
    rows.push(row);
    active.add(scene);
  }
  for (const scene of Object.keys(scenes)) check(active.has(scene), scene, '至少需要一条已发布内容');
  return {rows, docs, translations, articles};
}
