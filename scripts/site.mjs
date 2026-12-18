import {readFileSync, lstatSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

export function loadSite(root) {
  const file=join(root instanceof URL?fileURLToPath(root):root,'site.config.json');
  if(!lstatSync(file).isFile())throw Error('Expected a local site.config.json file');
  return validateSite(JSON.parse(readFileSync(file,'utf8')));
}

export function validateSite(c){
  if(c.version!==1 || c.theme!=='islands')throw Error('Expected version 1 and theme islands');
  const text=(key,limit)=>{
    const value=c[key];
    if(typeof value!=='string'||!value.trim()||[...value].length>limit||/[<>|\p{Cc}\p{Zl}\p{Zp}]/u.test(value))
      throw Error('Invalid site property '+key);
    return value.trim();
  };
  const locales=c.locales;
  if(!Array.isArray(locales)||!locales.includes('zh')||!locales.includes(c.defaultLocale)||
     new Set(locales).size!==locales.length||locales.some(x=>!['zh','en','ko','ja'].includes(x)))
    throw Error('Invalid locales or defaultLocale');
  const repo=c.githubRepository??null;
  if(repo!==null&&(String(repo).split('/')[0].includes('--')||typeof repo!=='string'||!/^([a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?)\/(?!\.{1,2}$)[a-z0-9._-]{1,100}$/i.test(repo)))
    throw Error('Expected GitHub owner/repository or null');
  for(const key of ['feedback','personalPets']){
    if(typeof c.features?.[key]!=='boolean')throw Error('Missing boolean features.'+key);
  }
  if(c.features.personalMedia!==undefined&&typeof c.features.personalMedia!=='boolean')throw Error('Invalid features.personalMedia');
  // Serialize only public configuration. Local settings never enter the page implicitly.
  return {siteName:text('siteName',32),author:text('author',48),shortName:text('shortName',12),
    ...(c.cargoMark?{cargoMark:text('cargoMark',2)}:{}),armMark:text('armMark',12),signText:text('signText',32),
    locales,defaultLocale:c.defaultLocale,githubRepository:repo,
    features:{personalPets:c.features.personalPets,feedback:c.features.feedback,...(c.features.personalMedia?{personalMedia:true}:{})}};
}
