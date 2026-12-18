import { copyFileSync, constants, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { loadContent } from './content.mjs';
import { loadSite, validateSite } from './site.mjs';

const starter = resolve(import.meta.dirname, '../examples/starter');
const usage = "node scripts/init.mjs <新目录> --name '站名' --author '作者' [--repo owner/repo]";

function label(value, option, limit) {
  const clean = value?.trim().normalize('NFC');
  if (!clean || Array.from(clean).length > limit || /[<>|\p{Cc}\p{Zl}\p{Zp}]/u.test(value)) {
    throw new Error(option + ' 需要 1–' + limit + ' 个字符的单行纯文本');
  }
  return clean;
}

function abbreviation(name, count) {
  let short = '';
  for (const { segment } of new Intl.Segmenter().segment(name)) {
    if (count-- === 0 || Array.from(short + segment).length > 12) break;
    short += segment;
  }
  return short.trim() || Array.from(name)[0];
}

function init() {
  const { values, positionals } = parseArgs({
    options: {
      name: { type: 'string' }, author: { type: 'string' }, repo: { type: 'string' },
      help: { type: 'boolean', short: 'h' }
    },
    allowPositionals: true
  });
  if (values.help) return console.log(usage);
  if (positionals.length !== 1 || !positionals[0].trim()) throw new Error(usage);

  const destination = resolve(positionals[0]);
  if (lstatSync(destination, { throwIfNoEntry: false })) throw new Error('目标已存在，请指定一个全新的目录。');
  const siteName = label(values.name, '--name', 32);
  const author = label(values.author, '--author', 48);
  const githubRepository = values.repo??null;
  const template = loadSite(starter);
  const config = {
    version: 1, theme: 'islands', locales: template.locales, defaultLocale: template.defaultLocale,
    siteName, author, githubRepository,
    shortName: abbreviation(siteName, 6), armMark: abbreviation(siteName, 4), signText: siteName,
    features: { personalPets: false, feedback: false }
  };

  validateSite(config);
  const { docs, translations } = loadContent(starter);
  const manifest = JSON.parse(readFileSync(join(starter, 'content', 'manifest.json'), 'utf8'))
    .filter(({ id }) => Object.hasOwn(docs, id));

  mkdirSync(dirname(destination), { recursive: true });
  // Claim the leaf exclusively before writing anything, including for an existing empty directory.
  mkdirSync(destination);
  try {
    writeFileSync(join(destination, 'site.config.json'), JSON.stringify(config, null, 2) + '\n', { flag: 'wx' });
    const pets=join(destination,'pets');
    mkdirSync(pets);
    const petTemplate=join(starter,'pets','manifest.json');
    if(!lstatSync(petTemplate).isFile())throw Error('缺少宠物示例配置');
    const slots=JSON.parse(readFileSync(petTemplate,'utf8'));
    for(const key of ['maine','silver','collie']){
      if(slots.pets?.[key]?.model!=='simple')throw Error('示例站只能使用内置轻量宠物');
    }
    writeFileSync(join(pets,'manifest.json'),JSON.stringify(slots,null,2)+'\n',{flag:'wx'});
    const content = join(destination, 'content');
    mkdirSync(content);
    writeFileSync(join(content, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
    for (const { id } of manifest) {
      mkdirSync(join(content, id));
      for (const lang of ['zh', ...Object.keys(translations[id] ?? {})]) {
        const name = join(id, lang + '.md');
        copyFileSync(join(starter, 'content', name), join(content, name), constants.COPYFILE_EXCL);
      }
    }
    loadSite(destination);
    loadContent(destination);
  } catch (error) {
    rmSync(destination, { recursive: true, force: true });
    throw error;
  }
  console.log('站点已创建于 ' + destination);
  console.log('示例文章在 content/ 中。预览前请替换示例内容并核对发布清单。');
}

try {
  init();
} catch (error) {
  console.error(error.code === 'EEXIST' ? '目标已存在，请指定一个全新的目录。' : error.message);
  process.exitCode = 1;
}
