// Fixed shelf addresses. Only the observer moves. Positions on the circular
// gallery are expressed in metres along its unfolded perimeter.
export function planLibrary(titles){
 const pitch=16.25,count=titles.length,ring=count>200;
 const bays=ring?Math.max(8,Math.ceil(count/50)):Math.max(1,Math.ceil(count/50));
 const step=ring?Math.PI*2/bays:0,radius=ring?pitch/(2*Math.tan(step/2)):0;
 const covers=count<=6?count:3;
 const positions=new Map(),sequence=[];
 const per=ring?Math.ceil(count/bays):50;
 const display=covers>3?[4.63,4.96,4.79,1.66,1.99,1.82]:[3.44,4.96,1.96];
 const centerRows=[[0,3.44],[-1,6.46],[1,6.46],[-1,1.96],[0,1.96],[1,4.96]];
 const wingRows=[3.44,4.96,1.96,6.46].flatMap(y=>[-1,0,1].map(x=>[x,y]));
 const baysByIndex=Array.from({length:bays},(_,index)=>{
  const rank=ring?index:Math.ceil(index/2)*(index%2?1:-1);
  const bay={index,rank,offset:rank*pitch,rows:new Map(),books:[]};
  const rows=index?wingRows:centerRows;
  const set=titles.slice(index*per,(index+1)*per);
  for(const [j,entry] of set.entries()){
   if(positions.has(entry.slot))throw Error('Repeated book slot '+entry.slot);
   const face=index===0&&j<covers;
   let x,y;
   if(face){x=(j%3-1)*3.58;y=display[j]+1.4}
   else{
    const k=j-(index===0?covers:0),[col,base]=rows[Math.floor(k/8)];
    const remaining=Math.min(8,set.length-j+(k%8));
    x=col*3.58+((k%8)-(remaining-1)/2)*.411;
    y=base+.713;
    bay.rows.set(col+':'+base,remaining);
   }
   const loc={entry,bay,x,y,face};
   positions.set(entry.slot,loc);bay.books.push(loc);sequence.push(loc);
  }
  return bay;
 });
 const span=bays*pitch,offsets=baysByIndex.map(b=>b.offset);
 const min=Math.min(...offsets),max=Math.max(...offsets);
 const near=(a,b)=>ring?b+Math.round((a-b)/span)*span:b;
 const bound=d=>ring?d:Math.min(max+5.25,Math.max(min-5.25,d));
 const transform=d=>{
  const angle=d/pitch*step;
  return {x:ring?radius*Math.sin(angle):d,z:ring?radius*(1-Math.cos(angle)):0,angle}
 };
 return {bays:baysByIndex,positions,sequence,covers,display,ring,step,radius,span,min,max,pitch,near,bound,transform};
}
export function bookInk(v){
 return ({log:0x1e6158,tech:0x9b4726,idea:0x284968})[v.type]??0x693849
}
export function booksMatching(books,docs,term,category,year){
 const words=term.trim().toLowerCase().split(/\s+/);
 return books.filter(v=>{
  const doc=docs[v.key]||{};
  if(category&&category!==v.category||year&&!doc.date?.startsWith(year))return false;
  const str=[v.title,v.short,v.code,v.category,v.note,doc.date,doc.body].join(' ').toLowerCase();
  return words.every(w=>str.includes(w));
 })
}
