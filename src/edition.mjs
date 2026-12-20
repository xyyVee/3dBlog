export function htmlText(text){
 return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}
export function renderPost(text){
 // This function and htmlText are also embedded in the offline reader and editor.
 function destination(raw){
  if(raw.length>2048||!/^https:\/\/[^/?#]/i.test(raw)||/[\s\\\x00-\x1f\x7f<>"']/.test(raw))return '';
  try{
   const url=new URL(raw);
   if(url.protocol==='https:'&&url.hostname&&!url.username&&!url.password)return htmlText(url.href)
  }catch{}
  return ''
 }
 // Match only the source text. Generated tags and attributes never re-enter the parser.
 const tags={'*':'em','**':'b','~~':'del'};
 function inline(line){
  const parts=[],open=[];
  let end=0;
  for(const token of line.matchAll(/`([^`]+)`|!?\[([^\[\]]+)\]\(((?:[^()]|\([^()]*\))*)\)|\*+|~{2,}/g)){
   const [raw,code,label,link]=token;
   parts.push(htmlText(line.slice(end,token.index)));
   end=token.index+raw.length;
   if(code!==undefined)parts.push('<code>'+htmlText(code)+'</code>');
   else if(label!==undefined){
    const url=raw[0]==='!'?'':destination(link);
    // Labels exclude brackets, so they can be styled without nesting links.
    parts.push(url?'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+inline(label)+'</a>':htmlText(raw))
   }else{
    const marks=raw==='***'?(open.at(-1)?.mark==='*'?['*','**']:['**','*']):[raw];
    for(const mark of marks){
     const tag=tags[mark],last=open.at(-1);
     if(last?.mark===mark&&/\S/.test(line[token.index-1]||'')){
      parts[last.index]='<'+tag+'>';
      parts.push('</'+tag+'>');
      open.pop()
     }else{
      if(tag&&open.length<16&&/\S/.test(line[end]||''))open.push({mark,index:parts.length});
      parts.push(mark)
     }
    }
   }
  }
  parts.push(htmlText(line.slice(end)));
  return parts.join('')
 }
 const lines=text.replace(/\r\n?/g,'\n').split('\n'),out=[];
 let block='';
 function switchBlock(next){
  if(block)out.push('</'+block+'>');
  if(next)out.push('<'+next+'>');
  block=next
 }
 for(let i=0;i<lines.length;i++){
  const line=lines[i].trim();
  if(!line){switchBlock('');continue}
  if(line.startsWith('```')){
   switchBlock('');
   const start=++i;
   while(i<lines.length&&lines[i].trim()!=='```')i++;
   out.push('<pre><code>'+htmlText(lines.slice(start,i).join('\n'))+'</code></pre>');
   continue
  }
  const heading=line.match(/^(#{1,3})\s+/);
  if(heading||line==='---'){
   switchBlock('');
   const level=heading?.[1].length;
   out.push(heading?'<h'+level+'>'+inline(line.slice(heading[0].length))+'</h'+level+'>':'<hr>');
   continue
  }
  const prefix=line.match(/^(>(?:\s+|$)|[-*+]\s+|\d+\.\s+)/)?.[0]||'';
  const kind=!prefix?'p':prefix[0]==='>'?'blockquote':/^\d/.test(prefix)?'ol':'ul';
  if(block!==kind)switchBlock(kind);
  else if(kind==='p')out.push('\n');
  else if(kind==='blockquote')out.push('<br>');
  const body=inline(line.slice(prefix.length));
  out.push(kind==='ul'||kind==='ol'?'<li>'+body+'</li>':body)
 }
 switchBlock('');
 return out.join('')
}

const routes={harbor:2,library:1,villa:0};
const validTypes={harbor:['product'],library:['idea','tech','log'],villa:['comic']};
const names=['CONTENT_ROWS','documents','articleLocales','mediaSrc','COMIC_LINES','PROJECTS'];
const declaration=/^const (CONTENT_ROWS|documents|articleLocales|mediaSrc|COMIC_LINES|PROJECTS)=([^\r\n]+);$/gm;
const encode=value=>JSON.stringify(value).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');

export const projectFields={projectUrl:'项目地址',websiteUrl:'官方网站',repoUrl:'开源仓库'};
export function projectLink(value){
 if(!value)return '';
 if(typeof value!=='string'||value.length>2048||!/^https:\/\/[^/?#\\]/i.test(value)||/[\s\\\x00-\x1f\x7f]/.test(value))throw Error('Invalid project URL');
 const url=new URL(value);
 if(url.protocol!=='https:'||url.username||url.password||!url.hostname)throw Error('Invalid project URL');
 return value
}
function validateContent({id,title,body,image}){
 if(typeof id!=='string'||id.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)||
  ['constructor','about','port','side','near','collie','collie-face'].includes(id))throw Error('Invalid article ID');
 if(typeof title!=='string'||typeof body!=='string')throw Error('Invalid article text');
 if(image&&!/^\/assets\/[0-9a-f]{20}\.(?:webp|avif|png|jpe?g)$/.test(image))throw Error('Invalid article picture')
}

// The bundle serialises each public data table separately. Update only those JSON
// literals, never the executable code, and never evaluate a browser script in Node.
export function publishedHTML(html,posts,withdrawn=new Set()){
 if(!posts.length&&!withdrawn.size)return html;
 const tables=Object.create(null);
 for(const [,name,data] of html.matchAll(declaration))tables[name]=JSON.parse(data);
 if(!names.every(name=>Object.hasOwn(tables,name)))throw Error('Unsupported site bundle');
 const {CONTENT_ROWS:rows,documents,articleLocales,mediaSrc,COMIC_LINES}=tables;
 const hiddenLabels=new Set();
 for(let i=rows.length-1;i>=0;i--){
  const [id,,,,,short,title,summary]=rows[i];
  if(!withdrawn.has(id))continue;
  for(const label of [title,short,summary])if(label)hiddenLabels.add(label);
  rows.splice(i,1);
  for(const table of [documents,articleLocales,mediaSrc,COMIC_LINES,tables.PROJECTS])delete table[id]
 }
 if(hiddenLabels.size){
  for(const row of rows)for(const label of row.slice(5,8))hiddenLabels.delete(label);
  html=html.replace(/^const CONTENT_LABELS=(.+);$/m,(_,data)=>'const CONTENT_LABELS='+encode(JSON.parse(data).filter(line=>!hiddenLabels.has(line.split('|')[0])))+';')
 }
 const indexed=new Map(rows.map((row,i)=>[row[0],i]));
 for(const post of posts){
  validateContent(post);
  const {id,scene,slot,type,no,title,short,summary,body,date,image}=post;
  const previous=rows[indexed.get(id)];
  // Existing starter sites may still have a diary, album or lab. Keep its assigned location.
  const allowed=previous?previous[1]===routes[scene]&&previous[2]===slot&&previous[3]===type&&previous[4]===no:
   Object.hasOwn(routes,scene)&&validTypes[scene].includes(type);
  if(!allowed||!Number.isSafeInteger(slot)||
    slot<(scene==='harbor'?-1:0)||slot>(scene==='harbor'?1:scene==='villa'?4:Number.MAX_SAFE_INTEGER)||
    !/^(?:0[1-9]|[1-9]\d+)$/.test(no)||(scene==='harbor'&&Number(no)>3))throw Error('Invalid article placement');
  if(!indexed.has(id))indexed.set(id,rows.length);
  rows[indexed.get(id)]=[id,routes[scene],slot,type,no,short||title,title,summary||'',id];
  if(documents[id]?.body!==body)delete articleLocales[id];
  if(mediaSrc[id]!==image)delete COMIC_LINES[id];
  if(scene==='harbor'){
   const details=tables.PROJECTS[id]||{};
   for(const name of Object.keys(projectFields)){
    const value=projectLink(post[name]);
    if(value)details[name]=value;else delete details[name]
   }
   if(Object.keys(details).length)tables.PROJECTS[id]=details;
   else delete tables.PROJECTS[id]
  }
  documents[id]={date:date||'',body};
  // Only 3D postcards are needed on scene startup. Defer other images until the article opens.
  if(type==='comic'&&image)mediaSrc[id]=image;
  else{
   delete mediaSrc[id];
   if(image)documents[id].image=image
  }
 }
 const slots=new Set(),codes=new Set();
 for(const [,route,slot,type,no] of rows){
  const spot=route+':'+slot,code=(route===0?type:route)+':'+no;
  if(slots.has(spot)||codes.has(code))throw Error('Duplicate article placement');
  slots.add(spot);codes.add(code)
 }
 // Villa meshes are physically hung in list order.
 const prints=rows.filter(r=>r[1]===0).sort((a,b)=>a[2]-b[2]);
 let index=0;
 for(let i=0;i<rows.length;i++)if(rows[i][1]===0)rows[i]=prints[index++];
 const links=rows.map(([id,,,,,,title])=>'<p><a href="/read/'+id+'.html">'+htmlText(title)+'</a></p>').join('');
 return html.replace(declaration,(_,name)=>'const '+name+'='+encode(tables[name])+';')
  .replace(/<noscript>([^<]*)[\s\S]*?<\/noscript>/,(_,hint)=>'<noscript>'+hint+links+'</noscript>')
}

export function projectDestinations(post){
 if(post.scene!=='harbor')return '';
 const links=new Map();
 for(const [field,label] of Object.entries(projectFields)){
  const url=projectLink(post[field]);
  if(url&&!links.has(url))links.set(url,label)
 }
 return links.size?'<p>'+Array.from(links,([url,label])=>'<a target="_blank" rel="noopener noreferrer" href="'+htmlText(url)+'">'+label+' ↗</a>').join('　')+'</p>':'';
}

export function readingHTML(template,post){
 validateContent(post);
 const {id,title,date,summary,body,image}=post;
 const brand=template.match(/<header><a href="\/">([^<]*)<\/a>/)?.[1];
 if(!brand||!template.includes('<article>'))throw Error('Unsupported article template');
 const heading=htmlText(title);
 const time=date?'<time>'+htmlText(date)+'</time>':'';
 const destinations=projectDestinations(post);
 const picture=image?'<img alt="'+heading+'" src="'+htmlText(image)+'">':'';
 return template.replace(/<title>[^<]*<\/title>/,()=>'<title>'+heading+' · '+brand+'</title>')
  .replace(/<meta name="description" content="[^"]*">/,()=>'<meta name="description" content="'+htmlText(summary||'')+'">')
  .replace(/<article>[\s\S]*?<\/article>/,()=>'<article><h1>'+heading+'</h1>'+time+'\n'+picture+destinations+renderPost(body)+'</article>')
  .replace(/href="\/posts\/[a-z0-9-]+"/,()=> 'href="/posts/'+id+'"')
  .replace(/\}\)\("[a-z0-9-]+"\)<\/script>/,()=> '})('+JSON.stringify(id)+')</script>')
}
