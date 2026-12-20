import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {htmlText,renderPost,publishedHTML,readingHTML} from '../src/edition.mjs';

const image='/assets/0123456789abcdef0123.webp',oldImage='/assets/1234567890abcdef0123.avif';
const book={id:'quiet',title:'晴天',short:'晴',summary:'海边纪事',body:'## 早晨\n\n**风**吹过海湾。',date:'2026-03-16',scene:'library',type:'idea',slot:1,no:'02',image,revision:1};
const print={...book,id:'print',type:'comic',scene:'villa',slot:0};
const product={...book,id:'box',type:'product',scene:'harbor',slot:-1};
const original={
 CONTENT_ROWS:[['old',1,0,'tech','01','旧','旧书','内容','old'],['cat',0,1,'comic','01','猫','小猫','图片'],['map',2,0,'product','01','图','地图','介绍']],
 mediaSrc:{near:oldImage,cat:oldImage},COMIC_LINES:{cat:{en:['Cat']}},PROJECTS:{map:{facts:[['来源','原创']]}},
 documents:{old:{date:'2026-03-15',body:'旧正文'}},articleLocales:{old:{en:'Earlier text'}}
};
const front='<noscript>启用脚本<p><a href="/read/old.html">旧书</a></p></noscript>\n<script type="module">\n'+
 Object.entries(original).map(([k,v])=>'const '+k+'='+JSON.stringify(v)+';').join('\n')+'\n</script>';
const asData=html=>Object.fromEntries([...html.matchAll(/^const (\w+)=(.*);$/gm)].map(([,k,v])=>[k,JSON.parse(v)]));
const template='<title>旧书 · 海湾 &amp; 灯塔</title><meta name="description" content="旧说明">'+
 '<header><a href="/">海湾 &amp; 灯塔</a><span>创作者</span></header><article><h1>旧书</h1><p>旧内容</p></article>'+
 '<footer><a href="/posts/old">打开</a></footer><script type="module">(function open(){})("old")</script><a class="filing">备案</a>';

test('new books, postcards and containers keep their slots and only 3D images load on startup',()=>{
 assert.equal(publishedHTML(front,[]),front);
 const html=publishedHTML(front,[book,print,product]);
 const data=asData(html);
 assert.deepEqual(data.CONTENT_ROWS.filter(r=>r[1]===0).map(r=>r[2]),[0,1]);
 assert.deepEqual(data.CONTENT_ROWS.find(r=>r[0]==='box').slice(1,5),[2,-1,'product','02']);
 assert.deepEqual(data.documents.quiet,{date:book.date,body:book.body,image});
 assert.equal(data.documents.box.image,image);
 assert.equal(data.mediaSrc.print,image);
 assert.equal(data.mediaSrc.quiet,undefined);
 assert.deepEqual(data.articleLocales,original.articleLocales);
 assert.deepEqual(data.COMIC_LINES,original.COMIC_LINES);
 assert.deepEqual(data.PROJECTS,original.PROJECTS);
 assert.equal((html.match(/href="\/read\//g)||[]).length,6);
 assert.equal(publishedHTML(html,[book,print,product]),html)
});

test('editing existing content replaces its data once, preserving unaffected translations',()=>{
 const edit={...book,id:'old',type:'tech',no:'01',slot:0};
 const same={...print,id:'cat',no:'01',slot:1,image:oldImage};
 const mapped=asData(publishedHTML(front,[{...product,id:'map',no:'01',slot:0}]));
 assert.deepEqual(mapped.PROJECTS,original.PROJECTS);
 assert.equal(mapped.documents.map.image,image);
 const data=asData(publishedHTML(front,[edit,same]));
 assert.equal(data.CONTENT_ROWS.length,3);
 assert.equal(data.documents.old.body,book.body);
 assert.deepEqual(data.articleLocales,{});
 assert.deepEqual(data.COMIC_LINES,original.COMIC_LINES);
 assert.deepEqual(asData(publishedHTML(front,[{...same,image}])).COMIC_LINES,{});
 assert.deepEqual(asData(publishedHTML(front,[{...edit,body:'旧正文'}])).articleLocales,original.articleLocales)
});

test('markup and replacement syntax are text, and a new reader has its own title, analytics and links',()=>{
 const title='A $& </script><script>bad()</script>',body='## 星光\n\n<img onerror="bad()">\n\n- **亮**';
 const post={...book,title,body,summary:'"><input>'};
 const html=publishedHTML(front,[post]),text=readingHTML(template,post);
 for(const page of [html,text]){
  assert.equal((page.match(/<\/script>/g)||[]).length,1);
  assert.ok(!page.includes('<input>')&&!page.includes('<img onerror='))
 }
 assert.equal(asData(html).documents.quiet.body,body);
 assert.ok(text.includes('<h2>星光</h2>')&&text.includes('<li><b>亮</b></li>'));
 assert.ok(text.includes('<title>A $&amp; &lt;/script&gt;')&&text.includes(' · 海湾 &amp; 灯塔</title>'));
 assert.ok(text.includes('<time>'+post.date+'</time>')&&text.includes('src="'+image+'"'));
 assert.ok(text.includes('href="/posts/quiet"')&&text.includes('})("quiet")</script>'));
 assert.ok(text.includes('class="filing"')&&!text.includes('旧'))
});

test('invalid images, identities and occupied 3D slots cannot enter the public template',()=>{
 for(const patch of [{id:'constructor'},{id:'dir/other'},{id:'port'},{image:'https://example.test/no.webp'},{image:'x" onload="bad()'}]){
  assert.throws(()=>publishedHTML(front,[{...book,...patch}]));
  assert.throws(()=>readingHTML(template,{...book,...patch}))
 }
 for(const change of [{slot:0},{no:'01'},{slot:-1},{scene:'other'},{type:'comic'}]){
  assert.throws(()=>publishedHTML(front,[{...book,...change}]))
 }
 assert.throws(()=>publishedHTML('no public tables',[book]))
});

test('an original starter diary remains editable without changing its code or moving it',()=>{
 const starter=front.replace('"comic"','"diary"');
 const diary={...print,id:'cat',type:'diary',slot:1,no:'01',image:''};
 assert.equal(asData(publishedHTML(starter,[diary])).documents.cat.body,diary.body);
 assert.throws(()=>publishedHTML(starter,[{...diary,slot:2}]))
});

test('Markdown blocks switch without blank lines and inline styles remain local',()=>{
 const text=['# 总览','## 海边','段落','第二行','','### 风速','> **东风**','> *微凉*',
  '- **粗体 *斜体***','- ~~删去~~','1. `**字面量**`','2. 数字','---','未闭合的 **星号'].join('\r\n');
 const expected='<h1>总览</h1><h2>海边</h2><p>段落\n第二行</p><h3>风速</h3>'+
  '<blockquote><b>东风</b><br><em>微凉</em></blockquote>'+
  '<ul><li><b>粗体 <em>斜体</em></b></li><li><del>删去</del></li></ul>'+
  '<ol><li><code>**字面量**</code></li><li>数字</li></ol><hr><p>未闭合的 **星号</p>';
 assert.equal(renderPost(text),expected);
 assert.ok(readingHTML(template,{...book,body:text}).includes(expected));
 assert.equal(renderPost('  \n\t'),'')
});

test('code preserves indentation, blank lines, escapes and unfinished fences while typing',()=>{
 const code='  if (x < 2) {\n\n    **a** & b\n  }';
 const expected='<pre><code>  if (x &lt; 2) {\n\n    **a** &amp; b\n  }</code></pre>';
 assert.equal(renderPost('```js\n'+code),expected);
 assert.equal(renderPost('```js\n'+code+'\n```\n## 后记'),expected+'<h2>后记</h2>');
 assert.equal(renderPost('`<img> [a](https://example.test/)`'),'<p><code>&lt;img&gt; [a](https://example.test/)</code></p>')
});

test('only HTTPS links are clickable and the serialized renderer needs no module dependencies',()=>{
 const embedded=runInNewContext(String(htmlText)+'\n('+String(renderPost)+')',{URL});
 const text='[**详情**](https://example.test/doc_(x)?a=1&b=2)';
 const expected='<p><a href="https://example.test/doc_(x)?a=1&amp;b=2" target="_blank" rel="noopener noreferrer"><b>详情</b></a></p>';
 assert.equal(renderPost(text),expected);
 assert.equal(embedded(text),expected);
 for(const raw of ['javascript:alert(1)','data:text/plain,x','http://example.test','//example.test',
   'https://name:secret@example.test','https://name@example.test','https://','https://example.test/\\"',
   'https://example.test/" onload="bad','https://example.test/\u0000x']){
  assert.doesNotMatch(embedded('[正文]('+raw+')'),/<a\b/)
 }
 assert.equal(embedded('![图](https://example.test/p.png) <img>'),'<p>![图](https://example.test/p.png) &lt;img&gt;</p>');
 assert.equal(embedded('[<img>](https://example.test/**x**)'),'<p><a href="https://example.test/**x**" target="_blank" rel="noopener noreferrer">&lt;img&gt;</a></p>')
});

test('long, unfinished Markdown is preserved at the editor limit',()=>{
 for(const text of ['[x]('.repeat(25000),'*'.repeat(100000),'['.repeat(100000)]){
  assert.equal(renderPost(text),'<p>'+text+'</p>')
 }
});
