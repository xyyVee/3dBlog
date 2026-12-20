import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,mkdirSync,readFileSync,rmSync,existsSync,appendFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';

const script=name=>resolve(import.meta.dirname,'../scripts/'+name+'.mjs');
const run=(name,...args)=>spawnSync(process.execPath,[script(name),...args],{encoding:'utf8'});
const read=file=>readFileSync(file,'utf8');
function station(t){
 const base=mkdtempSync(join(tmpdir(),'Island build '));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 const root=join(base,'泷 & 林'),out=join(base,'out');
 const created=run('init',root,'--name','泷 & 林 $&','--author','Someone','--repo','new-owner/wood');
 assert.equal(created.status,0,created.stderr);
 const build=()=>run('build','--site',root,'--out',out);
 return {root,out,build,web:join(out,'web'),offline:join(out,'offline')};
}

test('custom author, repository and articles reach both outputs without copying private config',t=>{
 const {root,build,web,offline}=station(t);
 const file=join(root,'site.config.json'),site=JSON.parse(read(file));
 site.privateKey='SECRET_LOCAL_VALUE';
 writeFileSync(file,JSON.stringify(site));
 const id='first-light';
 appendFileSync(join(root,'content',id,'zh.md'),'\n\n## 更新 $&\n\n</script><script>window.injected=true</script>');
 const built=build();
 assert.equal(built.status,0,built.stderr);
 for(const dir of [web,offline]){
  const html=read(join(dir,'index.html'));
  assert.ok(html.includes('泷 &amp; 林 $&amp;'));
  assert.ok(html.includes('https://github.com/new-owner/wood/issues/new'));
  assert.ok(!html.includes('SECRET_LOCAL_VALUE')&&!html.includes('<script>window.injected'));
  const src=html.split('<script type="module">')[1].split('</script>')[0];
  const checked=spawnSync(process.execPath,['--input-type=module','--check'],{input:src,encoding:'utf8'});
  assert.equal(checked.status,0,checked.stderr.slice(-250));
 }
 const text=read(join(web,'read',id+'.html'));
 assert.ok(text.includes('更新 $&amp;')&&text.includes('&lt;/script&gt;'));
 assert.ok(!text.includes('<script>'));
 const manifest=JSON.parse(read(join(web,'asset-manifest.json')));
 assert.deepEqual(manifest.map(a=>a.source),['three']);
 for(const {file,sha256} of manifest)assert.equal(createHash('sha256').update(readFileSync(join(web,'assets',file))).digest('hex'),sha256);
 assert.ok(!read(join(offline,'index.html')).includes('"/assets/'));
});

test('withdrawing content drops both links and previously deployed files, and invalid input keeps the last build',t=>{
 const {root,build,web}=station(t);
 const manifest=join(root,'content/manifest.json'),rows=JSON.parse(read(manifest));
 const file=join(root,'content/latest');
 mkdirSync(file);
 const body=join(file,'zh.md');
 writeFileSync(body,'---\ntitle: 暮色\ndate: 2026-03-15\nsummary: 海港\npublished: true\n---\nRemove me from every page.');
 rows.push({id:'latest',scene:'library',type:'idea',no:'02',slot:1});
 writeFileSync(manifest,JSON.stringify(rows));
 assert.equal(build().status,0);
 const old=join(web,'read/latest.html');
 assert.ok(existsSync(old));
 writeFileSync(body,read(body).replace('published: true','published: false'));
 assert.equal(build().status,0);
 assert.ok(!existsSync(old));
 const home=read(join(web,'index.html'));
 assert.ok(!home.includes('Remove me from every page.'));
 writeFileSync(manifest,'[]');
 assert.notEqual(build().status,0);
 assert.ok(read(join(web,'index.html'))===home);
});

test('other directories remain untouched and a secondary site cannot request owner assets',t=>{
 const {root,web,build}=station(t);
 mkdirSync(web,{recursive:true});writeFileSync(join(web,'notes.txt'),'local');
 assert.notEqual(build().status,0);
 assert.deepEqual(readdirSync(web),['notes.txt']);
 const file=join(root,'site.config.json'),site=JSON.parse(read(file));
 site.features.personalPets=true;
 writeFileSync(file,JSON.stringify(site));
 assert.match(build().stderr,/个人素材/);
 assert.equal(read(join(web,'notes.txt')),'local');
});

test('project links survive static, offline and editor builds without leaking extra fields',t=>{
 const {root,build,web,offline}=station(t);
 const file=join(root,'content/pocket-map/project.json');
 const details={facts:[],log:'first-light',remark:'',websiteUrl:'https://example.org/?a=1&b=2',privateNote:'DRAFT_ONLY'};
 writeFileSync(file,JSON.stringify(details));
 const result=build();
 assert.equal(result.status,0,result.stderr);
 for(const dir of [web,offline]){
  const html=read(join(dir,'index.html'));
  const project=JSON.parse(html.match(/^const PROJECTS=(.*);$/m)[1])['pocket-map'];
  assert.equal(project.websiteUrl,details.websiteUrl);
  assert.ok(!html.includes(details.privateNote));
 }
 const article=JSON.parse(read(join(web,'articles.json'))).find(a=>a.id==='pocket-map');
 assert.equal(article.websiteUrl,details.websiteUrl);
 assert.ok(!('privateNote' in article));
 const plain=read(join(web,'read/pocket-map.html'));
 assert.ok(plain.includes('href="https://example.org/?a=1&amp;b=2">官方网站'));
 writeFileSync(file,JSON.stringify({...details,websiteUrl:'javascript:void(0)'}));
 assert.match(build().stderr,/Invalid project URL/);
 assert.equal(read(join(web,'read/pocket-map.html')),plain);
});
