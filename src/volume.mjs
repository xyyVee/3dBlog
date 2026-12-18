import {tr} from './i18n.mjs'
import {paperMatrix} from './studio.mjs'
import * as T from './three-r165.module.js'
import {ease,mix} from './motion.mjs'

// A small two-island bookplate, drawn at print resolution on paper and in the margin.
export function drawBeacon(g,x,y,r){
 g.save();g.translate(x,y);g.scale(r/100,r/100);
 function poly(c,...pts){
  g.beginPath();for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);g.closePath();g.fillStyle=c;g.fill()
 }
 function circ(c,u,v,t){g.fillStyle=c;g.beginPath();g.arc(u,v,t,0,Math.PI*2);g.fill()}
 function rect(c,u,v,a,b){g.fillStyle=c;g.fillRect(u,v,a,b)}
 const pine='#244b46',cream='#fff0c4',terra='#c45330';
 circ('#ae793c',0,0,99);circ('#fff2ce',0,0,97);
 g.beginPath();g.arc(0,0,93,0,Math.PI*2);g.clip();
 rect('#ffe3af',-103,-103,206,206);circ('#ef9452',36,-31,30);
 poly('#b6c8b1',-110,16,-75,-12,-64,-11,-55,-17,-22,4,0,-13,22,6,56,-8,73,-1,96,-18,98,40,-110,40);
 poly('#7ba59b',-100,18,-65,-6,-37,10,-10,5,11,11,48,1,77,14,100,2,100,32,-100,32);
 rect('#549798',-100,17,200,94);
 poly('#397b80',-110,56,-42,27,42,38,96,23,104,75,-110,90);
 poly('#205362',-110,89,-37,67,46,74,103,54,102,98,-100,98);
 for(let i=0;i<17;i++)rect(i%3?'#ffe7b0':'#93ccbd',26+Math.sin(i*2.35)*11+i*.5,19+3.1*i,4+12*Math.sin(i+.4)**2,1.35);
 for(let i=0;i<6;i++)rect('#a2c9ad',-74+24*i,61+Math.cos(i*3)*6,8+i*2,1.5);
 poly('#a57850',-109,24,-33,21,-4,30,12,43,17,49,-73,55,-108,47);
 poly('#5a5642',-103,39,-48,32,-29,41,-11,41,-1,49,-55,56,-99,52);
 poly('#76803c',-110,11,-52,8,-11,20,7,37,-48,35,-86,39,-106,29);
 for(let i=0;i<7;i++){
  const a=-85+i*12,b=19+i*1.6;
  poly(i%2?'#3e623d':'#315439',a-11,b,a,b-29+7*Math.sin(i*8),a+11,b)
 }
 poly('#d59660',-43,29,-34,-38,-14,-38,-6,29);
 poly('#fff1ce',-34,-38,-22,-38,-21,29,-43,29);
 poly(terra,-38,-15,-11,-15,-10,-6,-39,-6);
 rect(pine,-40,-40,32,5);rect(pine,-36,-55,24,16);
 for(let i=0;i<3;i++)rect('#ffdb80',-34+i*7,-53,5,11);
 rect(pine,-25,-73,2,11);circ(terra,-24,-74,2.4);
 poly(terra,-42,-54,-24,-68,-6,-54);
 poly('#8c3822',-24,-68,-6,-54,-18,-54);
 for(let i=0;i<2;i++)rect(pine,-29,i*14-30,4,6);
 rect(pine,-30,14,7,15);rect('#fff0cc',-19,13,22,16);
 poly(terra,-23,14,-16,5,1,5,7,14);rect(pine,-13,18,4,5);rect(pine,-5,18,4,5);
 poly(pine,58,43,79,43,74,48,62,48);poly(cream,59,41,69,24,69,41);poly('#f08656',71,29,77,41,71,41);
 g.strokeStyle=pine;g.lineWidth=1.86;
 for(const [a,b] of [[11,-65],[25,-56],[3,-46]]){
  g.beginPath();g.moveTo(a-6,b-2);g.quadraticCurveTo(a-1,b-2,a,b+2);g.quadraticCurveTo(a+1,b-2,a+6,b-3);g.stroke()
 }
 g.restore()
}
export function volumeLayout(w,h,single,top){
 const slim=w<620,flat=single&&h<486&&!slim;
 const bw=single?(flat?Math.min(w*.92,930):Math.min(w*.93,620)):Math.min(.381*w,.53*h);
 const bh=single?Math.max(180,h-top-60):Math.max(bw*1.25,Math.min(bw*1.51,h*.64));
 const cx=single?(w-bw)/2:w*.5,cy=single?h-60-bh*.5:h*.553;
 return {cx,cy,bw,bh}
}

// Integrate a unit tangent field so the sheet bends without stretching.
export function leafPoint(u,v,q){
 const curl=Math.sin(Math.PI*q),theta=q*Math.PI;
 const r=curl*(1.46+.33*v),mid=theta+curl*(.115*v-.05);
 const x=r<.00001?u*Math.cos(theta):(Math.sin(mid+r*.5)-Math.sin(mid+r*(.5-u)))/r;
 const z=r<.00001?0:(Math.cos(mid+r*(.5-u))-Math.cos(mid+r*.5))/r;
 return {x,z:Math.max(0,z),shade:.86+.14*Math.cos(mid+r*(.5-u))**2}
}
export function tableBookModel(rig){
 const model=new T.Group();rig.add(model);
 model.rotation.x=-Math.PI*.5;model.position.y=.029;
 model.name='Open book on the blotter';
 return model
}
export function boundVolume(renderer,rig){
 const model=tableBookModel(rig);
 let printedFrame;
 const desk=document.getElementById('readingDesk'),spread=desk.querySelector('.paperSpread');
 const maps=new Set(),mats=new Set(),geos=new Set();
 function texture(image){
  const tex=new T.Texture(image);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate=true;maps.add(tex);return tex
 }
 function paint(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');draw(g,w,h);return texture(c)
 }
 function ramp(g,x0,y0,x1,y1,colors){
  const grad=g.createLinearGradient(x0,y0,x1,y1);
  colors.forEach(([p,c])=>grad.addColorStop(p,c));return grad
 }
 let seed=585;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const shade=paint(512,512,(g,w,h)=>{g.filter='blur(19px)';g.fillStyle='#160703';g.fillRect(62,60,388,392)});
 const paper=paint(880,1100,(g,w,h)=>{
  const d=g.createImageData(w,h);
  for(let i=0;i<d.data.length;i+=4){const n=rand()*11-6;d.data[i]=251+n;d.data[i+1]=239+n;d.data[i+2]=216+n;d.data[i+3]=255}
  g.putImageData(d,0,0);
  g.fillStyle=ramp(g,0,0,0,h,[[0,'#9b682429'],[.07,'#ffffff0d'],[.84,'#fff9e512'],[1,'#9b682425']]);g.fillRect(0,0,w,h)
 });
 function paperBase(g,w,h,left=false){
  g.drawImage(paper.image,0,0,w,h);
  g.fillStyle=ramp(g,left?w:0,0,left?0:w,0,[[0,'#5020087d'],[.022,'#75350044'],[.09,'#f1cb8e22'],[.23,'#fffee428'],[.95,'#cb823505'],[1,'#7843091f']]);
  g.fillRect(0,0,w,h)
 }
 function landscape(g,w,h){
  drawBeacon(g,w*.5,h*.249,h*.174);
  g.fillStyle='#214d48';g.font='bold 54px "Songti SC",STSong,serif';g.textAlign='center';
  g.fillText(tr('灯 塔 书 屋'),w*.5,h*.488,w*.85);
  g.fillStyle='#bc7944';g.fillRect(w*.18,h*.47,w*.09,2);g.fillRect(w*.73,h*.47,w*.09,2);
  g.textAlign='left'
 }
 const inside=paint(880,1100,(g,w,h)=>{paperBase(g,w,h,true);landscape(g,w,h)});
 const contents=paint(880,1100,paperBase),front=paint(880,1100,paperBase),article=paint(880,1100,paperBase);
 const back=paint(880,1100,(g,w,h)=>{paperBase(g,w,h,true);landscape(g,w,h);
  g.fillStyle='#88683e';g.font='24px Georgia';g.textAlign='center';g.fillText('Y I N G Y I N G    /    J O U R N A L',w/2,h*.67)});
 for(const t of [back]){t.repeat.x=-1;t.offset.x=1}
 function renderTitle(g,w,h,entry,doc){
  paperBase(g,w,h);
  g.fillStyle='#a4492b';g.font='bold 27px Georgia';g.fillText(entry.code+'    /    '+(doc?.date||''),90,138);
  g.strokeStyle='#b7915d';g.lineWidth=2;g.beginPath();g.moveTo(90,175);g.lineTo(w-90,175);g.stroke();
  function write(txt,y,style,color,line,limit){
   g.font=style;g.fillStyle=color;let row='';
   for(const c of txt){
    if(c==='\n'||g.measureText(row+c).width>w-180){g.fillText(row,90,y);y+=line;row='';if(y>limit)return y}
    if(c!=='\n')row+=c
   }
   if(row)g.fillText(row,90,y);return y+line
  }
  const next=write(entry.title,281,'bold 55px "Songti SC",serif','#143d37',79,512);
  write((doc?.body||entry.note||'').replace(/[*#>]/g,'').trim().replace(/\n+/g,'\n'),next+35,'32px "Songti SC",serif','#61472e',59,978);
  g.textAlign='center';g.fillStyle='#905f35';g.font='22px Georgia';g.fillText('—   '+entry.no+'   —',w/2,1040);g.textAlign='left'
 }
 function print(entry,doc){
  const g=front.image.getContext('2d'),w=880,h=1100;paperBase(g,w,h);
  const caption=document.querySelector('#bookCount').textContent;
  g.fillStyle='#173c32';g.font='bold 70px "Songti SC",serif';g.fillText(tr('目录'),85,145);
  g.fillStyle='#825731';g.font='32px "Songti SC",serif';g.fillText(caption,616,145);
  g.fillRect(85,189,710,2);
  const items=[...document.querySelectorAll('#bookList .bookrow')];
  items.forEach((b,i)=>{
   const y=219+(i+.5)*(items.length>3?733:790)/Math.max(items.length,3);
   g.fillStyle=entry.key===b.dataset.key?'#ac4627':'#214338';g.font='bold '+(items.length>4?33:43)+'px "Songti SC",serif';
   g.fillText(b.querySelector('strong').textContent,85,y-8,705);
   g.font='25px Georgia,serif';g.fillStyle='#805734';g.fillText(b.querySelector('small').textContent,85,y+33)
  });
  renderTitle(article.image.getContext('2d'),880,1100,entry,doc);
  front.needsUpdate=article.needsUpdate=true
 }
 function material(color,map,extra={}){
  const m=new T.MeshBasicMaterial({color,map:map||null,...extra});m.userData.base=m.color.clone();
  mats.add(m);return m
 }
 function part(parent,geo,mat,x,y,z){
  const o=new T.Mesh(geo,mat);parent.add(o);o.position.set(x,y,z);geos.add(geo);return o
 }
 const block=(p,w,h,d,m,x,y,z)=>part(p,new T.BoxGeometry(w,h,d),m,x,y,z);
 const sheet=(p,w,h,m,x,y,z)=>part(p,new T.PlaneGeometry(w,h),m,x,y,z);
 const green=material(0x184547),ivory=material(0xf6d697),sand=material(0xce9457);
 const umbr=material(0xffffff,shade,{transparent:true,opacity:.66,depthWrite:false});
 sheet(model,2.62,1.675,umbr,.015,-.036,-.006);
 const board=block(model,2.024,1.265,.032,green,0,0,.010);
 board.castShadow=true;
 block(model,2.017,1.254,.003,material(0xc79242),0,0,.027);
 block(model,2.012,1.25,.004,green,0,0,.03);
 block(model,.066,.186,.004,material(0xb34728),.769,.602,.029);
 for(const y of [.677,.686])block(model,.066,.0035,.004,material(0xf4be66),.769,y,.032);
 const crown=u=>.051*(1-Math.exp(-19*u))*Math.max(0,1-u)**1.48;
 function signature(sign){
  const count=42;
  for(const side of [-1,1]){
   const g=new T.PlaneGeometry(1,1,count,12),pos=g.attributes.position;
   const colors=[];
   for(let j=0;j<pos.count;j++){
    const u=pos.getX(j)+.5,v=pos.getY(j)+.5;
    const wave=crown(u);
    pos.setXYZ(j,u*sign*.979,side*(.6035-.003*v+.002*Math.sin(2.8*u)),.032+(.062+wave)*v);
    const tint=(Math.round(v*12)%2?.84:.99)*(.87+u*.125)*(side<0?1:.86);
    colors.push(tint,tint*.93,tint*.82);
   }
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   part(model,g,material(0xffe6ad,null,{side:T.DoubleSide,vertexColors:true}),0,0,0)
  }
 }
 // Ink and the paper share a diffuse, feathered pool of light. Keep the
 // legibility of printed artwork without lighting the paper like glossy china.
 const glow={value:0},pool={value:new T.Vector2()};
 function litPaper(material){
  material.onBeforeCompile=shader=>{
   shader.uniforms.lampLevel=glow;shader.uniforms.lampCentre=pool;
   shader.vertexShader='varying vec3 paperWorld;\n'+shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n paperWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
   shader.fragmentShader='varying vec3 paperWorld; uniform vec2 lampCentre; uniform float lampLevel;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 dist=(paperWorld.xz-lampCentre)*vec2(.91,1.18);
    float warmth=exp(-1.78*dot(dist,dist));
    outgoingLight*=mix(vec3(1.),vec3(.89,.88,.86)+vec3(.39,.272,.128)*warmth,lampLevel);
    #include <opaque_fragment>`)
  };
  return material
 }
 function page(sign,map){
  const g=new T.PlaneGeometry(1,1,56,1),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const u=.5+sign*p.getX(i);
   p.setXYZ(i,sign*u*.979,p.getY(i)*1.207,crown(u))
  }
  return part(model,g,litPaper(material(0xffffff,map)),0,0,.094)
 }
 for(const sign of [-1,1]){
  const x=.49*sign;signature(sign);
  block(model,.979,1.198,.06,ivory,x,0,.063);
  for(const z of [.036,.049,.063,.078,.088])
   block(model,.981,1.199,.0015,sand,x,0,z)
 }
 page(-1,inside);
 const right=page(1,contents);
 // Both printed faces share one deformable surface with a stationary binding.
 const geo=new T.PlaneGeometry(1,1,55,14);
 const colors=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
 geo.setAttribute('color',colors);
 const turn=[front,back].map((map,i)=>part(model,geo,litPaper(material(0xffffff,map,{side:i?T.BackSide:T.FrontSide,vertexColors:true})),0,0,.098));
 const cast=sheet(model,1,1.18,material(0x331002,shade,{opacity:.35,transparent:true,depthWrite:false}),0,0,.145);
 function bending(p){
  const {position,uv}=geo.attributes;
  for(let i=0;i<position.count;i++){
   const u=uv.getX(i),v=uv.getY(i)-.5;
   const point=leafPoint(u,v,p);
   position.setXYZ(i,point.x*.978,v*1.206,point.z*.978+crown(u));
   colors.setXYZ(i,point.shade,point.shade,point.shade)
  }
  position.needsUpdate=colors.needsUpdate=true;geo.computeBoundingSphere();
  cast.position.x=.42*Math.cos(p*Math.PI);cast.material.opacity=.41*Math.sin(p*Math.PI)
 }
 const tone=new T.Color();
 function draw(m,w,h,sky,t,d,camera){
  const p=ease(t,.037,.727);
  model.scale.y=d.depth/.603;
  glow.value=sky.lamps*(1-ease(t,.53,.98));
  pool.value.set(m.single?.43:-.64,m.single?-d.depth+.23:-d.depth*.54);
  right.material.map=t>0?article:contents;
  turn.forEach(x=>{x.visible=t>0;x.castShadow=t>0});cast.visible=t>0&&p<1;
  if(t>0)bending(p);
  const shade=sky.night*(1-sky.lamps);
  tone.setRGB(1+.045*sky.lamps-.32*shade,1-.133*sky.night-.069*sky.dusk-.16*shade,1-.298*sky.night-.185*sky.dusk+.04*shade);
  mats.forEach(mat=>mat.color.copy(mat.userData.base).multiply(tone));
  if(!t&&(sky.closeup||printedFrame!==m)){
   printedFrame=sky.closeup?null:m;
   const place=m.single?desk:spread,other=m.single?spread:desk;
   other.style.removeProperty('transform');
   place.style.transform='matrix3d('+paperMatrix(camera,model,m).join(',')+')'
  }
 }
 function dispose(){for(const x of [...geos,...mats,...maps])x.dispose()}
 return {draw,print,dispose,model}
}
