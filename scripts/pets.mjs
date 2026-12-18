import {lstatSync, readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {inspectGlb} from '../src/pets/glb.mjs';

const slots = ['collie', 'maine', 'silver'];
const actions = ['idle', 'walk', 'run', 'react'];
const manifestPath = 'pets/manifest.json';
const limits = {'model.glb': 50 * 1024 ** 2, 'sound.mp3': 3 * 1024 ** 2};

function check(ok, where, reason) {
  if (!ok) throw Error(where + ' — ' + reason);
}

function fields(data, keys, path) {
  check(data && typeof data === 'object' && !Array.isArray(data), path, '需要一个对象');
  for (const key of Object.keys(data)) check(keys.includes(key), path, '未知字段 ' + key);
}

// Older sites had one switch for all three models. An explicit manifest takes precedence.
export function normalizePets(manifest, {allowOriginal = false} = {}) {
  const model = allowOriginal ? 'original' : 'simple';
  if (manifest === undefined) {
    const pet = (name, sound) => ({model, name, scale: 1, yaw: 0, sound});
    return {version: 1, pets: {
      collie: pet('边牧', 'bark'),
      maine: pet(allowOriginal ? '缅因猫' : '银灰猫', 'meow'),
      silver: {...pet('银渐层', 'mew'), note: allowOriginal}
    }};
  }
  fields(manifest, ['version', 'pets'], manifestPath);
  check(manifest.version === 1, manifestPath, '仅支持 version 1');
  fields(manifest.pets, slots, manifestPath);
  const pets = {};
  for (const key of slots) {
    const p = manifest.pets[key], path = manifestPath + ' · ' + key;
    fields(p, ['model','name','scale','yaw','sound','note','clips','hidden'], path);
    check(['simple','original','glb','off'].includes(p.model), path, 'model 需为 simple、original、glb 或 off');
    check(p.model !== 'original' || allowOriginal, path, '此站点没有原版模型，请选择 simple 或 glb');
    check(typeof p.name === 'string' && p.name.trim() && [...p.name.trim()].length <= 24 &&
      !/[<>|\p{Cc}\p{Zl}\p{Zp}]/u.test(p.name), path, 'name 需要 1–24 个字符的单行名称');
    check(Number.isFinite(p.scale) && p.scale >= 0.5 && p.scale <= 1.5, path, 'scale 需在 0.5 到 1.5 之间');
    check(Number.isFinite(p.yaw) && Math.abs(p.yaw) <= 180, path, 'yaw 需在 -180 到 180 度之间');
    check(['bark','meow','mew','none','custom'].includes(p.sound), path, 'sound 需为 bark、meow、mew、none 或 custom');
    const entry = pets[key] = {model: p.model, name: p.name.trim(), scale: p.scale, yaw: p.yaw, sound: p.sound};
    check(p.hidden === undefined || typeof p.hidden === 'boolean', path, 'hidden 必须是布尔值');
    if (p.hidden) entry.hidden = true;
    check(p.note === undefined || typeof p.note === 'boolean', path, 'note 必须是布尔值');
    if (key === 'silver') entry.note = p.note ?? p.model === 'original';
    else check(!p.note, path, 'note 只可用于右侧猫咪');
    if (p.clips !== undefined) {
      fields(p.clips, actions, path + ' · clips');
      for (const [action, name] of Object.entries(p.clips)) {
        check(typeof name === 'string' && name.length <= 256 && !/[\p{Cc}]/u.test(name), path, '请检查动作名 ' + action);
        if (p.model === 'glb' && name.trim()) (entry.clips ??= {})[action] = name;
      }
    }
  }
  return {version: 1, pets};
}

function directory(path) {
  const stat = lstatSync(path, {throwIfNoEntry: false});
  check(!stat || stat.isDirectory(), path, '需要真实目录，不能是符号链接');
  return path;
}

function readManifest(dir) {
  const path = join(dir, 'manifest.json');
  const stat = lstatSync(path, {throwIfNoEntry: false});
  if (!stat) return undefined;
  check(stat.isFile() && stat.size <= 64 * 1024, manifestPath, '需要不超过 64 KiB 的本地文件，不能是符号链接');
  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    throw Error(manifestPath + ' — ' + error.message);
  }
}

// Skip an optional ID3v2 tag before checking the MPEG Layer III frame header.
function mp3Header(bytes) {
  let i = 0;
  if (bytes.toString('ascii', 0, 3) === 'ID3') {
    if (bytes.length < 10 || bytes.subarray(6, 10).some(b => b > 127)) return false;
    i = 10 + bytes.subarray(6, 10).reduce((n, b) => n * 128 + b, 0);
    if (bytes[3] === 4 && (bytes[5] & 16)) i += 10;
  }
  return bytes.length > i + 4 && bytes[i] === 255 && (bytes[i+1] & 0xe6) === 0xe2 &&
    (bytes[i+1] & 0x18) !== 8 && (bytes[i+2] & 0x0c) !== 12 && (bytes[i+2] >> 4) !== 15;
}

export function readPets(root, {allowOriginal = false, manifest, files = {}} = {}) {
  const base = directory(resolve(root instanceof URL ? fileURLToPath(root) : root));
  const dir = directory(join(base, 'pets'));
  const config = normalizePets(manifest === undefined ? readManifest(dir) : manifest, {allowOriginal});
  const selected = {};
  function asset(key, name) {
    const relative = key + '/' + name, where = 'pets/' + relative, max = limits[name];
    const path = join(directory(join(dir, key)), name);
    const stat = lstatSync(path, {throwIfNoEntry: false});
    check(!stat || stat.isFile(), where, '需要本地文件，不能是符号链接');
    const uploaded = Object.hasOwn(files, relative);
    check(uploaded || stat, where, '找不到配置中启用的文件');
    const size = uploaded ? files[relative]?.length : stat.size;
    check(size > 0 && size <= max, where, '需要非空文件，大小上限为 ' + max / 1024 ** 2 + ' MiB');
    const bytes = uploaded ? files[relative] : readFileSync(path);
    check(Buffer.isBuffer(bytes) && bytes.length === size, where, '需要完整的二进制文件');
    selected[relative] = bytes;
    return bytes;
  }
  for (const [key, pet] of Object.entries(config.pets)) {
    if (pet.model === 'off') continue;
    if (pet.model === 'glb') {
      const bytes = asset(key, 'model.glb');
      const path = 'pets/' + key + '/model.glb';
      let info;
      try {
        info = inspectGlb(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
      } catch (error) {
        throw Error(path + ' — ' + error.message);
      }
      for (const [action, name] of Object.entries(pet.clips ?? {})) {
        check(info.clips.includes(name), path, '未找到 ' + action + ' 动作「' + name + '」');
      }
    }
    if (pet.sound === 'custom') {
      check(mp3Header(asset(key, 'sound.mp3')), 'pets/' + key + '/sound.mp3', '请使用 MP3 音频');
    }
  }
  return {manifest: config, files: selected};
}
