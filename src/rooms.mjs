import {tr} from './i18n.mjs'
import {veranda} from './coastal.mjs'
import * as T from './three-r165.module.js'
import {entries} from './catalog.mjs'
import {clamp,ease,mix} from './motion.mjs'
import {planLibrary,bookInk} from './stacks.mjs'
export function interiors(h){
 const titles=h.titles??entries.filter(b=>b.route===1);
 const layout=planLibrary(titles),{display}=layout,multi=layout.bays.length>1;
 const paintBook=bookInk;
 let register,windowMat,transfer;
 const {scene,group,box,mesh,disc,beam,pipe,geo,rand,pictures}=h;
 const {PI,sin,cos}=Math,root=group(scene),walls=[group(root),group(root)],items=[];
 const ink=0x203e43,oak=0x93512d,wood=0xb26e3c,honey=0xdb9f5b,edge=0x402c24,paper=0xfff0cc,leaf=0x326444,bronze=0xd49b42;
 const windows=[];
 let villa=null;
 const glow=new T.MeshBasicMaterial({color:0xffe6a3});
 const art=(p,w,h,x,y,z,draw,size=768)=>{
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=size;canvas.height=Math.round(size*h/w);
  const c=canvas.getContext('2d');draw(c,canvas.width,canvas.height);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const panel=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);panel.castShadow=false;
  panel.reprint=()=>{c.clearRect(0,0,canvas.width,canvas.height);draw(c,canvas.width,canvas.height);map.needsUpdate=true};
  return panel;
 };
 function photo(c,img,w,h,u=0){
  if(!img){c.fillStyle='#82b1bc';c.fillRect(0,0,w,h);return}
  const k=Math.max(w/img.width,h/img.height);
  c.drawImage(img,(w-k*img.width)/2,(h-k*img.height)*u,img.width*k,img.height*k)
 }
 function text(c,t,x,y,s,col,f='Georgia, Songti SC, STSong, serif'){
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.font='bold '+s+'px '+f;c.fillText(t,x,y,c.canvas.width*.9)
 }
 function cover(c,w,h,v){
  const n=1+v.slot,fg='#ffe4a3';
  const base='#'+paintBook(v).toString(16).padStart(6,'0');
  c.fillStyle=base;c.fillRect(0,0,w,h);
  c.strokeStyle=fg;c.lineWidth=4;c.strokeRect(35,38,w-70,h-76);c.lineWidth=1.5;c.strokeRect(45,48,w-90,h-96);
  text(c,'Y I N G Y I N G     /     '+v.no,w/2,112,29,fg);
  text(c,v.short,w/2,h*.283,Math.min(72,655/v.short.length), '#fff3d4');
  text(c,v.category,w/2,h*.38,36,fg);
  c.save();c.beginPath();c.arc(w/2,h*.64,202,0,Math.PI*2);c.clip();c.fillStyle='#fff0c9';c.fillRect(0,435,w,510);
  c.fillStyle=['#de713b','#de782f','#e19b46'][v.slot%3];c.beginPath();c.arc(w*.585,h*.588,67,0,Math.PI*2);c.fill();
  for(let j=0;j<4;j++){
   c.beginPath();c.moveTo(0,h);for(let i=0;i<790;i+=5)c.lineTo(i,h*.64+j*48+sin(i*.013+n+j*1.1)*34+14*cos(i*.019+j*.4));
   c.lineTo(w,h);c.fillStyle=['#94b6ae','#69938a','#396d72','#1b414a'][j];c.fill()
  }
  c.restore();text(c,tr('灯 塔 书 屋'),w/2,h*.91,32,fg)
 }
 function fern(p,x,y,z,size,seed){
  const next=seed===undefined?rand:()=>((seed=seed*16807%2147483647)/2147483647);
  const q=group(p,x,y,z);q.scale.setScalar(size);
  disc(q,0xb85d37,.33,.72,0,.36,0,20,1.34);disc(q,0xe0824b,.47,.13,0,.69,0,20);
  for(let j=0;j<15;j++){
   const a=j*2.39,b=j%3*.22+.18,y=1.1+next()*.78;
   const obj=mesh(q,geo('frond',()=>new T.IcosahedronGeometry(1,1)),[0x1e6046,0x597c3c,0x648f46][j%3],b*sin(a),y,b*cos(a));
   obj.scale.set(.143,.56,.214);obj.rotation.set(cos(a)*b*1.66,a,-sin(a)*b*1.66)
  }
 }
 function lighting(p,x,y,z,s=1){
  const f=group(p,x,y+.045*s,z);f.scale.setScalar(s);f.name="reading-lamp";
  disc(f,bronze,.38,.09,0,0,0);
  const head=group(f);
  disc(head,bronze,.045,1.45,0,.75,0);
  disc(head,glow,.67,.67,0,1.52,0,32,.52).name="shade";disc(head,oak,.36,.04,0,1.854,0);disc(head,bronze,.083,.15,0,1.92,0);
  disc(head,honey,.69,.046,0,1.203,0)
 }
 // The original sill is shallow. Give the lamps full support and leave
 // space behind their wide shades for the window frame and mullions.
 function sideTable(p,x,plant=false){
  const z=.82,top=1.14;
  const stand=group(p,x,0,z);stand.name='side-table';
  box(stand,wood,1.74,.14,1.58,0,top-.07,0);
  box(stand,oak,1.58,.22,1.4,0,top-.25,0);
  for(const a of [-1,1])for(const b of [-1,1])box(stand,oak,.115,.795,.115,a*.68,.3825,b*.58);
  if(plant)fern(stand,0,top,0,1.03);
  else lighting(stand,0,top,0,1.4)
 }
 function bookRun(p,x,y,l,i){
  const cols=[0x476770,0xd78b56,0xf2d6a5,0xab6137,0x995138,0x2d5954,0x385361,0xc79959,0x773933];
  for(let j=0;j<l;j++){
   const w=.155+rand()*.20,h=.72+rand()*.53,c=cols[Math.floor(rand()*cols.length)];
   if(x+w>i)break;
   box(p,c,w,h,.58,x+w/2,y+h/2,-.26);
   box(p,j%3?bronze:paper,w*.88,.028,.017,x+w/2,y+h-.12,.04);
   box(p,honey,w*.94,.032,.02,x+w/2,y+.115,.04);
   if(j%2)box(p,edge,w*.67,.12,.02,x+w/2,y+h*.63,.047);
   x+=w+.015;if(x>i-.33)break
  }
 }
 // Three paper signatures turn behind the hard cover. Integrate along the
 // sheet so its length is constant while the leading edge flexes.
 function leaves(book,w,h,depth,v,lining){
  const n=28,turners=[],maps=[];
  for(let page=0;page<3;page++){
   const geo=new T.PlaneGeometry(w-.07,h-.12,n,1);
   const mat=new T.MeshStandardMaterial({color:[0xffefd0,0xfff6dc,0xf5e2bd][page],side:T.DoubleSide,roughness:.96});
   if(typeof document!=='undefined'){
    const pageArt=document.createElement('canvas');pageArt.width=512;pageArt.height=716;
    const c=pageArt.getContext('2d');c.fillStyle='#ffefd5';c.fillRect(0,0,512,716);
    c.fillStyle='#d5b894';c.fillRect(52,54,390,2);
    c.fillStyle='#84664e';c.fillRect(52,89,176,10);
    for(let i=0;i<17;i++)for(let j=0;j<20;j++){
     if(j>11&&i%5===4)continue;
     c.fillStyle=(j+i)%7===0?'#eadabd':'#cabc9f';
     c.fillRect(52+20*j,146+i*27,14,6)
    }
    const map=new T.CanvasTexture(pageArt);map.colorSpace=T.SRGBColorSpace;
    mat.map=map;mat.color.setHex(0xffffff);
   }
   const q=mesh(book,geo,mat,-w/2,0,depth/2+.066);
   q.userData.live=true;q.frustumCulled=false;q.visible=false;
   let back;
   if(page===2&&lining){
    mat.side=T.FrontSide;
    const flipped=lining.material.map.clone();flipped.repeat.x=-1;flipped.offset.x=1;flipped.needsUpdate=true;maps.push(flipped);
    back=mesh(book,geo,new T.MeshBasicMaterial({map:flipped,side:T.BackSide}),-w/2,0,depth/2+.066);
    back.userData.live=true;back.frustumCulled=false;back.visible=false;back.castShadow=false;
   }
   turners.push((t,o)=>{
    const u=ease(t,.555+.045*page,.88+.045*page);
    q.visible=u>0&&u<1;
    if(back)back.visible=q.visible;
    if(!q.visible)return;
    const attr=geo.attributes.position;
    // The sheets share the binding axis. Separate inner offsets keep the
    // first signature above the next and behind the moving board throughout.
    const inset=.039+page*.003,phase=Math.min(o,u)*3.085;
    let x=.055*cos(phase)+inset*sin(phase),z=.055*sin(phase)-inset*cos(phase);
    for(let i=0;i<=n;i++){
     if(i){
      const theta=Math.min(o*3.085,phase+.27*sin(u*PI)*sin(2*PI*(i-.5)/n));
      x+=(w-.102)*cos(theta)/n;z+=(w-.102)*sin(theta)/n;
     }
     for(const side of [0,1])attr.setXYZ(i+side*(n+1),x,(.5-side)*(h-.12),z);
    }
    attr.needsUpdate=true;geo.computeVertexNormals();
   });
  }
  const turn=(t,o)=>turners.forEach(f=>f(t,o));
  turn.redraw=()=>maps.forEach(m=>m.needsUpdate=true);
  return turn;
 }

 function addSpineText(parent,entry,w,h,x,y,z,rot=0){
  const plane=art(parent,w,h,x,y,z,(c,W,H)=>{
    const v=entry(),ink='#'+paintBook(v).toString(16).padStart(6,'0');
    c.fillStyle=ink;c.fillRect(0,0,W,H);
    const shadow=c.createLinearGradient(0,0,W,0);
    for(const [p,col] of [[0,'#0006'],[.12,'#fff2'],[.43,'#fff0'],[.89,'#1002'],[1,'#0007']])shadow.addColorStop(p,col);
    c.fillStyle=shadow;c.fillRect(0,0,W,H);
    c.fillStyle='#dfb677';
    for(const f of [.054,.069,.839,.853])c.fillRect(W*.11,H*f,W*.78,Math.max(1,H*.006));
    const chars=Array.from(v.short);
    if(chars.length>9)chars.splice(8,chars.length,'…');
    const size=Math.min(.57*W,.66*H/chars.length);
    chars.forEach((s,i)=>text(c,s,W*.5,H*.456+size*1.07*(i-(chars.length-1)/2),size,'#fff0c8'));
    text(c,v.no,W*.5,H*.922,Math.min(W*.32,W*1.32/v.no.length),'#ffdf95');
  },116);
  if(plane)plane.rotation.y=rot;
  return plane;
 }
 function pocketBook(p,loc){
  const {entry:v,x,y}=loc,c=paintBook(v),q=group(p,x,y,.015);
  q.name='spine-'+v.key;
  box(q,c,.35,1.24,.903,0,0,0);
  box(q,paper,.277,1.207,.85,0,0,-.021);
  addSpineText(q,()=>v,.35,1.24,0,0,.454);
  const model={entry:v,route:1,rest:{x,y},load:q,loc,slim:true,hover:0,
   move(t){q.visible=t===0;q.position.z=.015+this.hover*.37}};
  items.push(model);
 }
 function mountCase(p,bay){
  const shelf=group(p);shelf.name=bay.index?'wing-'+bay.index:'bookcase';
  box(shelf,0x392920,11,7.66,.25,0,4.1,-.77);
  for(let j=0;j<=3;j++){
   const x=(j-1.5)*3.58;
   box(shelf,oak,.19,7.81,1.26,x,4.09,-.18);
   box(shelf,wood,.135,7.68,.06,x,4.14,.47);
   box(shelf,honey,.025,7.61,.03,x,4.14,.51);
  }
  for(const [y,w,d,col] of [[8.06,11.02,1.62,oak],[8.156,11.19,1.72,wood],[8.217,11.22,1.75,honey]]){
   box(shelf,col,w,.084,d,0,y,-.15);
  }
  for(let j=0;j<3;j++){
   const x=(j-1)*3.58,y0=bay.index?null:display[j],y1=bay.index?null:display[j+3];
   const boards=y1?[.44,y1,y0,7.95]:[.44,1.96,3.44,4.96,6.46,7.95].filter(y=>y0===null||y<=y0||y>=y0+2.6);
   for(const y of boards){
    box(shelf,wood,3.59,.15,1.46,x,y,-.15);
    box(shelf,honey,3.57,.044,.094,x,y+.021,.592);
    if(y===7.95)continue;
    const row=bay.rows.get((j-1)+':'+y);
    if(row){
     if(row<7)for(const f of [-1,1]){
      const x0=x+f*(row*.2055+.08);
      box(shelf,bronze,.09,.75,.66,x0,y+.455,-.04);
      box(shelf,bronze,.3,.04,.66,x0+.11*f,y+.10,-.04)
     }
    }else if(y!==y0&&y!==y1){
     if(y1&&y===.44){
      const stack=group(shelf,x,y+.081,0);stack.scale.y=.74;bookRun(stack,-1.63,0,18,1.62)
     }else bookRun(shelf,x-1.63,y+.083,18,x+1.64);
    }else for(const f of [-1,1]){
     const bx=x+f*1.38;
     box(shelf,0x593629,.38,1.91,.54,bx,y+.995,-.22);
     for(let z=0;z<3;z++)box(shelf,bronze,.39,.042,.56,bx,y+1.34+z*.13,-.212);
     box(shelf,bronze,.38,.032,.55,bx,y+.21,-.217)
    }
   }
  }
  for(const loc of bay.books)if(!loc.face)pocketBook(p,loc);
 }
 function studyShelf(p){
  for(const bay of layout.bays){
   const {x,z,angle}=layout.transform(bay.offset);
   const room=bay.group=group(p,x,0,z);room.rotation.y=-angle;
   mountCase(room,bay);
   if(multi){
    box(room,0x214742,layout.pitch+1.28,27,.27,0,5,-1.26);
    for(const s of [-1,1]){
     const x=s*6.86;
     box(room,oak,2.38,6.58,.22,x,4.32,-1);
     if(!windowMat){
      const glass=art(room,2.07,6.27,x,4.32,-.86,(c,w,h)=>photo(c,pictures.port,w,h,.44),266);
      if(glass){windowMat=glass.material;windows.push(windowMat)}
     }else mesh(room,geo('library-window',()=>new T.PlaneGeometry(2.07,6.27)),windowMat,x,4.32,-.86);
     for(const f of [-1,0,1])box(room,wood,2.15,.083,.15,x,4.32+f*1.54,-.74);
     box(room,wood,.072,6.27,.15,x,4.32,-.74);
     box(room,honey,2.4,.11,.44,x,1.14,-.74);
    }
    if(bay.index){
     const label=art(room,2.2,.37,0,1.30,.64,(c,w,h)=>{
      c.fillStyle='#1b3939';c.fillRect(0,0,w,h);c.lineWidth=3;c.strokeStyle='#e6bc76';c.strokeRect(6,6,w-12,h-12);
      text(c,tr('第 ')+String(bay.index+1).padStart(2,'0')+tr(' 架'),w/2,h*.54,h*.66,'#ffdea1')
     },360);
     if(label)box(room,bronze,2.26,.41,.098,0,1.3,.58);
     for(const s of [-1,1]){
      box(room,bronze,.09,.94,.18,s*5.45,5.32,.56);
      disc(room,glow,.19,.56,s*5.45,5.48,.76,12,.82);
      for(const y of [5.17,5.79])disc(room,bronze,.204,.066,s*5.45,y,.76,12)
     }
    }
   }
  }
  sideTable(p,-7.12,true);sideTable(p,7.12);
 }
 function deskRegister(p){
  // A real sloping folio in the scene. The picking area is projected from the corners.
  const lectern=group(p,-.47,1.538,2.68);
  lectern.name='register';lectern.rotation.x=-1.195;
  register=lectern;
  box(lectern,0x21413c,2.84,1.53,.10,0,0,-.048);
  box(lectern,bronze,2.81,1.507,.022,0,0,.013);
  for(const s of [-1,1]){
   const page=group(lectern,s*.672,0,.094);
   page.rotation.y=-s*.067;
   box(page,paper,1.336,1.416,.09,0,0,0);
   art(page,1.331,1.413,0,0,.05,(c,W,H)=>{
    const grad=c.createLinearGradient(0,0,W,0);
    grad.addColorStop(0,s>0?'#d3af79':'#fff2ca');grad.addColorStop(.5,'#fff6d8');grad.addColorStop(1,s>0?'#fff2ca':'#d3af79');
    c.fillStyle=grad;c.fillRect(0,0,W,H);c.strokeStyle='#bd8544';c.lineWidth=3;c.strokeRect(24,22,W-48,H-44);
    if(s<0){
     c.fillStyle='#ce6036';c.beginPath();c.arc(W*.595,H*.4,W*.16,0,2*PI);c.fill();
     c.fillStyle='#1f5555';c.beginPath();c.moveTo(185,286);c.lineTo(201,134);c.lineTo(240,134);c.lineTo(254,286);c.fill();
     c.fillRect(186,128,70,12);c.fillRect(195,95,52,6);c.fillRect(199,99,6,36);c.fillRect(238,99,6,36);
     c.beginPath();c.moveTo(186,94);c.lineTo(221,66);c.lineTo(256,94);c.fill();
     for(let j=0;j<4;j++){
      c.beginPath();for(let x=69;x<=379;x+=2)c.lineTo(x,282+j*15+6*sin(x*.049+j));
      c.strokeStyle='#275450';c.lineWidth=5;c.stroke();
     }
     text(c,'Y I N G Y I N G',W/2,H*.82,23,'#97562d');
    }else{
     text(c,tr('灯 塔 书 屋'),W/2,104,30,'#99532f');text(c,tr('藏书目录'),W/2,222,80,'#194441');
     c.fillStyle='#bd8544';c.fillRect(86,302,W-172,3);
     text(c,tr('共  ')+titles.length+tr('  篇'),W/2,373,40,'#91411b');
    }
   },448);
  }
  box(lectern,0xa2331b,.115,.56,.018,.96,-.59,.216);
 }
 function imprint(c,W,H,v){
  c.fillStyle='#ffefcb';c.fillRect(0,0,W,H);
  const grad=c.createLinearGradient(0,0,86,0);grad.addColorStop(0,'#79522f60');grad.addColorStop(1,'#92673300');
  c.fillStyle=grad;c.fillRect(0,0,86,H);
  text(c,'Y I N G Y I N G    /    '+v.code,W/2,104,28,'#98502f');
  const raw=typeof documents==='undefined'?'':documents[v.key]?.body||'';
  const lines=raw.split('\n'),title=lines.find(t=>t.startsWith('## '))?.slice(3)||v.short;
  const intro=lines.find(t=>t.length>23&&!/^[#>*-]/.test(t))||v.note;
  text(c,title,W/2,228,Math.min(52,600/title.length),'#23514c');
  c.fillStyle='#c48d54';c.fillRect(86,310,W-172,3);
  c.textAlign='left';c.fillStyle='#413e32';c.font='38px Songti SC, STSong, serif';
  (intro.match(/.{1,15}/gu)||[]).slice(0,8).forEach((line,i)=>c.fillText(line,91,399+i*67));
  text(c,'—   '+v.no+'   —',W/2,H-80,25,'#af5b32');
 }
 for(const [id,p] of walls.entries()){
  const study=id===1;
  if(!study&&h.desk)villa=veranda(p,h);
  else if(!(study&&h.desk)){
  if(study&&multi){
   const extent=layout.ring?layout.radius*2+36:layout.span*2+34;
   const mid=layout.ring?layout.radius:5;
   box(p,oak,extent,.19,extent,0,-.11,mid);
   box(p,oak,extent,.21,extent,0,8.36,mid);
   if(!layout.ring)box(p,0x214742,extent,27,.27,0,5,-1.62);
  }else{
  box(p,study?0x28504c:0xf5dfb9,56,27,.25,0,5,-1.27);
  for(let j=-15;j<=15;j++)box(p,j%3===0?0xb77746:0xc6894d,1.29,.17,18,j*1.30,-.10,5.1);
  box(p,oak,44,.21,10,0,8.36,3);
  const edgeX=study?5.56:6.25;
  for(let f of [-1,1]){
   const x=f*(edgeX+2.55);
   box(p,oak,5.04,6.42,.25,x,4.27,-.96);
   const pane=art(p,4.66,6.13,x,4.27,-.8,(c,w,h)=>{photo(c,pictures[study?'port':'near'],w,h,.42);c.fillStyle=study?'#fff9ef15':'#fff0cd40';c.fillRect(0,0,w,h)});
   if(pane)windows.push(pane.material);
   for(let b of [-1,0,1])box(p,study?oak:paper,.084,6.19,.1,x+b*1.23,4.27,-.72);
   for(let b of [-1,1])box(p,study?oak:paper,4.75,.084,.1,x,4.18+b*1.06,-.72);
   box(p,wood,5.12,.16,.64,x,1.06,-.62);
   for(let b=0;b<8;b++)box(p,study?0x864531:0xd9c699,.134,6.49,.18,x+f*(1.46+b*.12),4.3,-.48+b%2*.22)
  }
  const span=study?5.53:6.13;
  for(const z of [-.54,-.84])box(p,wood,2*span,.09,.55,0,.27,z);
  }
  if(study){
   studyShelf(p);
  }else{
   for(let i=-30;i<=30;i++)box(p,0xe8cda4,.023,7,.065,i*.44,4.54,-1.12);
   box(p,0xc3844e,12.51,.22,1.44,0,1.58,-.34);
   box(p,0x386764,12.1,1.5,.84,0,.77,-.50);
   for(let j=-3;j<=3;j++){
    box(p,0x508079,1.64,1.19,.14,j*1.714,.89,-.035);
    disc(p,bronze,.068,.14,j*1.714,1.16,.058,12).rotation.x=PI/2
   }
   for(let f of [-1,1]){
    fern(p,f*5.36,1.69,-.32,f>0?1.09:.78);
    box(p,oak,.09,8.25,.25,6.15*f,4.11,-.96)
   }
   pipe(p,0x57331c,.024,[[-5.7,6.04,-.35],[-2.2,5.7,-.35],[1.7,5.75,-.35],[5.9,6.11,-.35]]);
   for(let j=-8;j<=8;j++){
    let x=j*.69,y=5.61+.013*x*x;
    disc(p,bronze,.044,.16,x,y,-.35,8);
    disc(p,glow,.093,.132,x,y-.12,-.35,12,.68)
   }
   sideTable(p,7.48)
  }
  // Foreground writing table with paper, a reading lamp and a little ceramic mug.
  box(p,wood,13.4,.28,2.16,0,1.01,2.64);
  for(let j=-6;j<=6;j++)box(p,0x935433,.012,.02,2,j,1.15,2.64);
  box(p,ink,4.77,.046,1.83,-.44,1.17,2.69);
  if(study)deskRegister(p);
  else for(let f of [-1,1]){
   const page=box(p,paper,1.25,.085,1.52,-.65+.602*f,1.24,2.69);
   page.rotation.z=f*.055;for(let j=0;j<6;j++)box(p,0xad875a,.79,.02,.026,-.65+.59*f,1.315,2.19+j*.17).rotation.z=f*.055
  }
  disc(p,0xeaebe5,.216,.48,1.55,1.41,2.91,24,1.2);disc(p,0x6a3827,.21,.023,1.55,1.66,2.91);
  const loop=mesh(p,new T.TorusGeometry(.144,.034,6,16),paper,1.793,1.43,2.94);
  if(study)lighting(p,-5.56,1.15,2.39,1.08);else fern(p,-5.42,1.18,2.15,.84);
  for(let j=0;j<3;j++)box(p,[0x466760,0xb44931,0x274d5e][j],1.29,.18,.88,study?5.27:3.6,j*.193+1.25,2.49).rotation.y=j*.27;
  }
  const list=study?titles.slice(0,layout.covers):entries.filter(a=>a.route===id);
  // All spine-out books share one full-detail articulated reading copy.
  if(study&&titles.length>layout.covers)list.push(titles[layout.covers]);
  for(const [j,initial] of list.entries()){
   let v=initial;
   const loc=study?layout.positions.get(v.slot):null,traveller=loc&&!loc.face;
   const x=study?loc.x:(j-(list.length-1)/2)*2.12,y=study?loc.y:3.58+cos(j*3.41)*.21;
   const book=group(p,x,y,.26);
   const w=study?1.9:1.75,hh=study?2.63:2.24,depth=study?.31:.11;
   const body=group(book),spine=group(book,-w/2,0,depth/2+(study?.066:0));
   let lining,insidePage;
   const coverCol=study?new T.MeshStandardMaterial({color:paintBook(v),roughness:.74}):paper;
   if(study)coverCol.userData.cover=true;
   box(body,coverCol,w,hh,.053,0,0,-depth/2-.0265);box(body,paper,w-.086,hh-.078,depth,.006,0,0);
   box(spine,coverCol,w,hh,.055,w/2,0,0);
   const coverArt=art(spine,w-.025,hh-.025,w/2,0,.033,(c,W,H)=>{
    if(study)return cover(c,W,H,v);
    c.fillStyle='#fff7e2';c.fillRect(0,0,W,H);
    c.save();c.translate(36,38);
    if(v.type==='diary'){
     c.fillStyle='#275554';c.fillRect(0,0,W-72,H-260);
     text(c,tr('随笔'),W*.45,H*.32,106,'#ffdea4');text(c,'D I A R Y',W*.45,H*.49,49,'#ffdea4')
    }else photo(c,pictures[v.type==='album'?'near':v.key],W-72,H-260,.035);
    c.restore();c.fillStyle='#fff7e2';c.fillRect(0,H-225,W,225);
    text(c,v.short,W/2,H-130,v.short.length>8?57:70,'#203f3b');text(c,v.code,W/2,H-49,31,'#af5b32')
   });
   if(study){
    box(body,coverCol,.061,hh,depth+.049,-w/2-.002,0,.002);
    insidePage=art(body,w-.085,hh-.11,0,0,depth/2+.014,(c,W,H)=>imprint(c,W,H,v));
    lining=art(spine,w-.055,hh-.065,w/2,0,-.035,(c,W,H)=>{
      cover(c,W,H,v);
      const shade=c.createLinearGradient(W-70,0,W,0);
      shade.addColorStop(0,'#30242100');shade.addColorStop(1,'#180d0077');c.fillStyle=shade;c.fillRect(W-70,0,70,H);
    });
    if(lining)lining.rotation.y=PI;
    for(let i=0;i<6;i++)box(body,0xd1bb93,.013,hh-.11,.006,w/2-.027,0,-.124+.046*i);
   }else if(!villa){
    const top=5.62+.013*x*x;
    beam(p,edge,.013,[x,top,-.34],[x,y+hh/2-.022,.24]);
    box(book,wood,.14,.35,.135,0,hh/2,.081)
   }
   const rock=!study&&villa?villa.attach(j,book):null;
   const backTitle=traveller?addSpineText(body,()=>v,.468,2.63,-.99,0,0,-PI/2):null;
   const tilt=study?0:sin(j*3.97+.39)*.101;
   const sheets=study?leaves(book,w,hh,depth,v,lining):null;
   const model={entry:v,route:id,load:book,spine,loc,hover:0,rest:{x,y},bind(next){
    if(next===v)return;
    book.visible=!!next;this.entry=v=next;
    if(!next)return;
    coverCol.color.setHex(paintBook(v));coverArt?.reprint();insidePage?.reprint();lining?.reprint();backTitle?.reprint();sheets.redraw()
   },move(t,aspect=1.77,seconds=0){
    if(rock){rock(seconds,t);return}
    if(!study){
     const u=ease(t,0,.72);
     book.position.set(x*(1-u),y+(3.67-y)*u+.27*sin(u*PI),.26+2.86*u);
     book.rotation.set(0,.32*sin(u*PI),tilt*(1-u));return;
    }
    if(traveller){
     const u=this.source,point=u.loc;
     const pull=ease(t,.177,.37),carry=ease(t,.37,.67),open=ease(t,.544,.89);
     const z=.015+(u.depart??0)*.37;
     book.position.set(point.x*(1-carry)+.91*open,mix(point.y,3.38,carry)+.08*sin(carry*PI),
       mix(mix(z,1.43,pull),3.12,carry));
     book.scale.set(mix(.46,1,carry),mix(.4715,1,carry),mix(.745,1,carry));
     book.rotation.order='YXZ';
     book.rotation.set(-.391*carry,(1-ease(t,.37,.59))*PI/2+.052*open,.042*sin(carry*PI));
     spine.rotation.y=-3.085*open;sheets(t,open);return
    }
    const pull=ease(t,.12,.34),carry=ease(t,.34,.65),open=ease(t,.495,.87);
    book.position.set(x*(1-carry)+.91*open,mix(y,3.38,carry)+.046*pull*(1-carry)+.09*sin(carry*PI),
       .26+1.29*pull+1.57*carry+.33*(t?this.depart??0:this.hover)*(1-pull));
    book.rotation.order='YXZ';
    book.rotation.set(-.391*carry,(-.22-.065*(j%3))*sin(PI*carry)+.052*open,.055*sin(PI*carry));
    spine.rotation.y=-3.085*open;sheets(t,open)
   }};
   if(traveller){transfer=model;book.visible=false}
   else items.push(model)
  }
 }
 const order=new Map(titles.map((v,i)=>[v,i]));
 items.sort((a,b)=>a.route-b.route||(a.route===1?order.get(a.entry)-order.get(b.entry):0));
 const volumes=items.filter(o=>o.route===1),bySlot=new Map(volumes.map(v=>[v.entry.slot,v]));
 // A slow approach, look up, look down, then step back. The frozen
 // idle angle is also the first pose when a reader selects a title.
 function frame(a,route,t,slot,az=0,el=0,seconds=0,zoom=1){
  if(route!==1){
   const u=ease(t,.08,.98),dist=villa?Math.max(a<.685?13.22:10.21,(a<.685?5.67:a<1.135?9.49:15.876)/a):Math.max(9.3,16.5/a);
   if(villa)return {x:(1-u)*(.59+az*9),y:mix(4.516+el*5,3.8,u),z:mix(dist,3.16+Math.max(4.22,5.25/a),u),tx:0,ty:mix(3.84,3.7,u),tz:u*3.1,fov:40};
   return {x:(1-u)*az*12,y:mix(4.05+el*6,3.77,u),z:mix(dist,3.16+Math.max(4.22,7.3/a),u),tx:0,ty:mix(3.76,3.7,u),tz:u*3.1,fov:40}
  }
  const s=seconds*2*PI/23,near=.5-.5*cos(s),sweep=sin(s)*(.32+.68*near);
  const loc=layout.positions.get(slot)??layout.sequence[0];
  const {x:aimX=0,y:aimY=4}=loc??{};
  const rail=layout.bound(az*10),dest=layout.near(rail,loc?.bay.offset??0);
  const focus=ease(t,0,.285),read=ease(t,.298,.69),settle=ease(t,.63,.985);
  const travel=ease(t,0,.175),tracking=mix(rail,dest,travel);
  const follow=(origin,target,final)=>mix(mix(origin,target,focus),final,read);
  const gentle=1/zoom;
  const look=clamp((display.length>3?4.65:4.82)+1.06*sweep*gentle+el*7,1.75,7.56);
  const drift=.44*sin(s*2)*gentle;
  const far=mix(Math.max(12.92,17.3/a),Math.max(9.6,15.2/a),near)+2.25*sweep*sweep;
  const dist=Math.max(3.96,Math.min(multi?16.25:40,far)/zoom);
  const span=Math.min(multi?13:24,Math.max(4.75,6.76/a)),pitch=Math.min(.34,4.36/Math.max(4.75,6.76/a));
  const midX=follow(drift,aimX,0),midY=follow(look,aimY,3.39);
  const restingY=mix(look,4.22+el*3+.4*sweep,gentle);
  return {rail:tracking,x:follow(drift*.6+.32*sin(s)*gentle,aimX*.86,.05),
    y:follow(restingY,aimY+.05,3.39+span*sin(pitch)),
    z:follow(dist,Math.min(multi?16:29,Math.max(6.6,8.05/a)),3.12+span*cos(pitch))+.5*(read-settle)+1.52*ease(t,.45,.646)*(1-ease(t,.704,.92)),
    tx:midX,ty:midY,tz:mix(.26,3.12,read),fov:40+read*clamp((.48-a)*112,0,26)};
 }
 function orient(distance=0){
  const rig=walls[1],pose=layout.transform(distance),angle=pose.angle;
  rig.rotation.y=angle;
  rig.position.set(-pose.x*cos(angle)-pose.z*sin(angle),0,pose.x*sin(angle)-pose.z*cos(angle));
  for(const bay of layout.bays){
   const gap=Math.abs(layout.near(distance,bay.offset)-distance);
   bay.group.visible=gap<=layout.pitch*(layout.ring?2.45:2.1);
  }
  // The desk, lamp and consulting copy sit in the home bay. During the
  // extraction phase the rail is already aligned with the selected bay.
  if(transfer?.load.visible){
   const u=transfer.source.loc.bay;
   const q=layout.transform(u.offset);
   const carrier=transfer.load.parent;
   carrier.position.set(q.x,0,q.z);carrier.rotation.y=-q.angle;
  }
 }
 if(transfer){
  const carrier=group(walls[1]);
  carrier.add(transfer.load);
 }
 function prepare(slot){
  const obj=bySlot.get(slot);
  if(!obj)return;
  obj.depart=obj.hover;
  for(const b of volumes)b.hover=0;
 }
 function update(i,t,k,aspect,seconds){
  root.visible=i<2;walls.forEach((v,j)=>v.visible=j===i);
  if(transfer)transfer.load.visible=false;
  if(!root.visible)return;
  if(i===0)villa?.tick(aspect,seconds);
  for(const obj of items)if(obj.entry.route===i)obj.move(obj.entry.slot===k?t:0,aspect,seconds);
  const u=i===1&&t>0&&bySlot.get(k);
  if(u?.slim){
   transfer.source=u;transfer.bind(u.entry);transfer.load.visible=true;transfer.move(t)
  }
 }
 function sunlight(s){
  villa?.lighting(s);
  const n=s.night,d=s.dusk;
  for(const window of windows)window.color.setRGB(1.-.84*n,1.-.42*d-.73*n,1.-.70*d-.49*n);
  glow.color.setRGB(1.,.865-.18*s.lamps,.46-.19*s.lamps)
 }
 return {furniture:{group,box,mesh,disc,pipe,beam,fern,lighting,glow,bronze,oak,wood,paper,ink},root,items,frame,update,sunlight,layout,orient,prepare,register,volumes,bySlot,transfer}
}
