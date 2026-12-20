import {verandaCats} from './pets.mjs'
import * as T from './three-r165.module.js'
import {mix,ease} from './motion.mjs'

// Shared coastal workshop. Object sizes are in book half-widths in the study.
// The villa reuses these fittings at the scale of its larger room.
export function coastalMill(h){
 const {group,mesh,box,disc,pipe,beam}=h;
 const brass=new T.MeshStandardMaterial({color:0xe9a745,metalness:.43,roughness:.36});
 const pine=0x185757,enamel=0x153e43,red=0xc3492e,ivory=0xfff0ce;
 let seed=873,rand=()=>((seed=seed*16807%2147483647)/2147483647);
 function timber(color){
  const m=new T.MeshStandardMaterial({color,roughness:.74});
  if(typeof document==='undefined')return m;
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=256;
  const g=canvas.getContext('2d');g.fillStyle='#fffbf6';g.fillRect(0,0,768,256);
  for(let j=0;j<175;j++){
   const y=rand()*256-1,w=rand()*3.5+1,lean=rand()*5,x=rand()*1230-650;
   g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+210,y+lean,x+380,y-lean,x+777,y);
   g.bezierCurveTo(x+380,y-lean+w,x+210,y+lean+w*.3,x,y);
   g.fillStyle=rand()>.45?'#5823081b':'#6b381013';g.fill()
  }
  const a=g.createLinearGradient(0,0,0,256);
  for(const [x,c] of [[0,'#2d100455'],[.018,'#fdfbe835'],[.035,'#ffffff00'],[.965,'#00000000'],[1,'#3717074d']])a.addColorStop(x,c);
  g.fillStyle=a;g.fillRect(0,0,768,256);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;m.map=texture;return m
 }
 const woods=[0xc57f45,0xd18d56,0xbe723e,0xd69859,0x96532f,0x6e3c28].map(timber);
 function pad(p,color,x,y,z,w,d,thick,r){
  const b=new T.Shape(),u=w/2,v=d/2;
  b.moveTo(-u+r,-v);b.lineTo(u-r,-v);b.quadraticCurveTo(u,-v,u,-v+r);b.lineTo(u,v-r);b.quadraticCurveTo(u,v,u-r,v);
  b.lineTo(-u+r,v);b.quadraticCurveTo(-u,v,-u,v-r);b.lineTo(-u,-v+r);b.quadraticCurveTo(-u,-v,-u+r,-v);
  const shape=new T.ExtrudeGeometry(b,{depth:thick,bevelEnabled:false,curveSegments:5});
  const m=mesh(p,shape,color,x,y,z);m.rotation.x=-Math.PI/2;return m
 }
 function ring(p,c,r,t,x,y,z,n=32){
  const a=mesh(p,new T.TorusGeometry(r,t,6,n),c,x,y,z);a.rotation.x=-Math.PI/2;return a
 }
 // Smooth glazed profiles keep the sculpted edges of the wood and enamel.
 function glaze(hex,roughness=.29,metalness=.04){
  const m=new T.MeshStandardMaterial({color:hex,roughness,metalness});
  m.userData.pottery=true;return m
 }
 function lathe(p,c,points,N=56){
  const q=mesh(p,new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),N),c,0,0,0);
  q.userData.live=true;return q
 }
 function herb(p,x,y,z,k,leaf=0,opening=null){
  const pot=group(p,x,y,z);pot.scale.setScalar(k);pot.name='Glazed planter';
  const base=leaf?0x217675:0xbc5b3e,lip=leaf?0x6ab4a1:0xef9360;
  const ceramic=glaze(base,.33),rim=glaze(lip);
  lathe(pot,ceramic,[[0,0],[.118,0],[.126,.006],[.13,.019],[.141,.028],[.147,.038],[.166,.11],[.181,.194],[.182,.215],[.188,.221],[.19,.25],[.18,.258],[.166,.254],[.161,.177],[0,.14]]);
  lathe(pot,rim,[[.181,.199],[.194,.202],[.199,.21],[.2,.244],[.195,.256],[.188,.26],[.174,.26],[.166,.252],[.165,.237]]);
  for(const [r,h,t] of [[.132,.022,.003],[.169,.126,.0032],[.171,.138,.002],[.198,.219,.0035]])ring(pot,0xf5c776,r,t,0,h,0,48);
  disc(pot,0x483126,.164,.012,0,.233,0,40);
  // One indexed canopy per pot. Each petiole continues into the pale midrib.
  const xyz=[],rgb=[],tri=[];
  const point=(a,c)=>{xyz.push(a.x,a.y,a.z);rgb.push(c.r,c.g,c.b);return xyz.length/3-1};
  const link=(u,v)=>tri.push(u,v,u+1,u+1,v,v+1);
  const orient=(az,r,h,s=0)=>new T.Vector3(r*Math.cos(az)-s*Math.sin(az),h,r*Math.sin(az)+s*Math.cos(az));
  const flecks=[0xb99163,0x826240,0xe3c697,0x5d452e];
  for(let j=0;j<52;j++){
   const a=j*2.3999,r=.145*Math.sqrt((j+.4)/52),sz=.004+rand()*.010;
   const C=new T.Color(flecks[j%4]).multiplyScalar(.53+rand()*.4);
   const v=orient(a,r,.238),m=point(v.clone().add(new T.Vector3(0,sz*.71,0)),C);
   for(let i=0;i<6;i++)point(v.clone().add(orient(i*Math.PI/3,sz,.0002)),C);
   for(let i=0;i<6;i++)tri.push(m,m+(i+1)%6+1,m+i+1)
  }
  // The grit must stay on the soil even when the stems bend.
  function colouredMesh(name){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(tri);g.computeVertexNormals();
   const part=mesh(pot,g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.71}),0,0,0);
   part.name=name;part.userData.live=true;return part
  }
  if(opening!==null){
   colouredMesh('Compost grit');xyz.length=rgb.length=tri.length=0
  }
  const colors=[0x287957,0x51965b,0x277057,0x57943d,0x398952,0x658e3d,0x378363];
  const count=16;
  for(let j=0;j<count;j++){
   const rank=j<7?0:j<13?1:2,az=j*2.39996+leaf*.68+rand()*.13;
   // Leave a space between the lower leaves for watering at the roots.
   const angle=opening===null?az:opening+.89+(az%(Math.PI*2))*(1-1.78/(Math.PI*2));
   const head=[.407,.513,.623][rank]+(rand()-.5)*.064;
   const startR=[.122,.086,.038][rank]+rand()*.037;
   const reach=[.227,.202,.123][rank]*(.83+rand()*.28),dy=[-.116,.026,.173][rank]+.062*(rand()-.5);
   const bow=.062+rand()*.045,width=.082+rand()*.032,twist=(rand()-.5)*.103;
   const root=orient(angle,.034,.234),start=orient(angle,startR,head);
   const stem=new T.Color(0x79a345);
   let last;
   for(let i=0;i<=6;i++){
    const u=i/6,mid=root.clone().lerp(start,u).add(orient(angle,-.037*Math.sin(Math.PI*u),.016*Math.sin(u*Math.PI)));
    const from=xyz.length/3;
    for(let n=0;n<=5;n++){
     const a=n*Math.PI*.4;
     point(mid.clone().add(orient(angle,.0075*Math.cos(a),0,.0075*Math.sin(a))),stem)
    }
    if(i)for(let n=0;n<5;n++)link(last+n,from+n);
    last=from
   }
   const dark=new T.Color(colors[j%colors.length]),tip=new T.Color(rank===2?0xc1cf56:0xa8c647);
   // Asymmetry, a shallow central fold, lateral veins and a rolled tip.
   const cross=[-1,-.82,-.63,-.43,-.26,-.094,-.032,0,.032,.094,.26,.43,.63,.82,1];
   const L=cross.length;
   for(let i=0;i<=24;i++){
    const u=i/24,f=Math.sin(Math.PI*Math.pow(u,.74))**.78;
    const h=head+dy*u+bow*Math.sin(Math.PI*u),offset=Math.sin(u*Math.PI)*twist*.45;
    const prev=xyz.length/3-L;
    for(let n=0;n<L;n++){
     const c=cross[n],a=Math.abs(c),s=width*f*c;
     const r=startR+reach*u-.046*f*a*(1-u);
     const Y=h+f*(.041*a-.054*a*a+twist*c*.67-.018*(1-u)*a)+.004*(1-Math.min(1,30*a))*f;
     const w=5*(u-.161*a),stripe=Math.pow(Math.max(0,Math.cos(w*6.283)),5);
     const factor=.055+.26*u+.22*a*a+.14*stripe*(1-a)+.43*Math.max(0,1-23*a);
     const pigment=dark.clone().lerp(tip,factor).multiplyScalar((.54+.49*u)*(c<0?.895:1.04));
     point(orient(angle,r,Y,s+offset),pigment);
     if(i&&n)link(prev+n-1,prev+n+L-1)
    }
   }
  }
  colouredMesh('Pothos');return pot
 }
 function readingLamp(p,x,z,k,single){
  const stand=group(p,x,0,z);stand.name='reading-lamp';stand.scale.setScalar(k);
  const green=glaze(0x145e51,.235,.17),dark=glaze(0x103f42,.32,.19);
  const gold=glaze(0xe4aa51,.25,.53),light=glaze(0xffe6a1,.47);
  lathe(stand,dark,[[0,0],[.158,0],[.186,.007],[.195,.021],[.19,.041],[.168,.052],[.165,.068],[.148,.082],[.078,.096],[.061,.12],[0,.12]]);
  for(const [r,h,t] of [[.19,.035,.005],[.163,.066,.005],[.063,.11,.012]])ring(stand,gold,r,t,0,h,0,48);
  disc(stand,gold,.021,.029,.099,.098,.047,20);const switchCap=disc(stand,green,.015,.022,.099,.115,.047,20);
  const v=(x,y,z)=>new T.Vector3(x,y,z),arm1=v(0,.162,0),bend=v(-.135,.51,-.115);
  const head=v(single?.117:.245,.682,.097);
  const aim=v(single?.29:.63,single?-.291:-.575,single?.935:.52).normalize();
  const socket=head.clone().addScaledVector(aim,-.262);
  const rod=(a,b,c,r)=>beam(stand,c,r,a.toArray(),b.toArray());
  for(const [a,b] of [[arm1,bend],[bend,socket]]){
   const v1=b.clone().sub(a).normalize(),off=v(-v1.y,v1.x,0).normalize().multiplyScalar(.024);
   for(const s of [-1,1])rod(a.clone().addScaledVector(off,s),b.clone().addScaledVector(off,s),gold,.011);
   rod(a.clone().lerp(b,.08),a.clone().lerp(b,.92),dark,.013);
  }
  for(const joint of [arm1,bend,socket]){
   for(const [radius,depth,color] of [[.055,.052,dark],[.045,.06,gold],[.025,.067,green],[.011,.076,gold]])
    disc(stand,color,radius,depth,joint.x,joint.y,joint.z,24).rotation.x=Math.PI*.5;
  }
  const shade=group(stand,head.x,head.y,head.z);shade.name='shade';
  shade.quaternion.setFromUnitVectors(v(0,-1,0),aim);
  lathe(shade,green,[[.238,0],[.243,.009],[.241,.02],[.224,.043],[.2,.106],[.18,.144],[.148,.181],[.113,.204],[.087,.215],[.082,.231],[0,.231]],64);
  lathe(shade,light,[[0,.203],[.087,.199],[.135,.172],[.182,.118],[.223,.022],[.232,.008],[.236,0]],64);
  for(const [r,h,t] of [[.238,.006,.007],[.231,.03,.0025],[.087,.221,.006]])ring(shade,gold,r,t,0,h,0,64);
  disc(shade,dark,.058,.054,0,.24,0,28);disc(shade,gold,.061,.014,0,.245,0,28);
  for(let i=0;i<12;i++){
   const a=2*Math.PI*i/12;
   disc(shade,dark,.007,.013,.095*Math.sin(a),.21,.095*Math.cos(a),8)
  }
  const opal=glaze(0xffefd0,.44);
  const globe=mesh(shade,new T.SphereGeometry(.082,28,18),opal,0,.096,0);globe.castShadow=false;globe.userData.live=true;
  const bulb=new T.SpotLight(0xffcc79,0,3.55,1.05,.85,1.45);
  bulb.position.copy(head).addScaledVector(aim,.025);stand.add(bulb);
  const target=group(p,single?x+.32*k:x+.81*k,.013,single?z+.48*k:z+.431*k);
  bulb.target=target;
  light.emissive.set(0xffaf52);opal.emissive.set(0xffdf8d);
  return power=>{
   switchCap.position.y=.115-.008*power;
   light.emissiveIntensity=.026+.91*power;
   opal.emissiveIntensity=.08+2.17*power;
   bulb.intensity=(single?.645:1.75)*power*(k/(single?.332:.926))**2
  }
 }
 function lantern(p,x,y,z,k){
  const a=group(p,x,y,z);a.scale.setScalar(k);a.name='harbor-lantern';
  disc(a,enamel,.217,.06,0,.03,0,20,.96);
  disc(a,pine,.206,.122,0,.107,0,20,.75);ring(a,brass,.188,.012,0,.084,0);
  disc(a,brass,.16,.03,0,.177,0,24);
  const glass=new T.MeshStandardMaterial({color:0xffe6a3,roughness:.32,emissive:0xffaf47,emissiveIntensity:.31});
  disc(a,glass,.133,.326,0,.352,0,18,.84);
  for(let i=0;i<6;i++){
   const t=i*Math.PI/3;beam(a,brass,.009,[Math.cos(t)*.15,.16,Math.sin(t)*.15],[Math.cos(t)*.15,.54,Math.sin(t)*.15])
  }
  for(const yy of [.22,.46,.518])ring(a,brass,.147,.009,0,yy,0);
  disc(a,enamel,.207,.04,0,.554,0,20);
  disc(a,pine,.209,.103,0,.624,0,20,.48);ring(a,brass,.206,.008,0,.569,0);
  disc(a,enamel,.09,.078,0,.704,0,16);
  for(let j=0;j<10;j++){const v=j/10*Math.PI*2;disc(a,brass,.004,.046,.09*Math.cos(v),.701,.09*Math.sin(v),6)}
  disc(a,brass,.105,.024,0,.75,0,20);
  const arc=mesh(a,new T.TorusGeometry(.23,.012,6,36,Math.PI),brass,0,.7,-.035);
  for(const sign of [-1,1])beam(a,brass,.012,[sign*.23,.7,-.035],[sign*.16,.47,0]);
  const flame=new T.PointLight(0xffac43,0,1.45,1.7);flame.position.set(.079,.385,.11);a.add(flame);
  return l=>{glass.emissiveIntensity=.33+2.55*l;flame.intensity=.03+.52*l}
 }
 function coffee(p,x,y,z,k){
  const cup=group(p,x,y,z);cup.scale.setScalar(k);cup.rotation.y=-.23;cup.name='Porcelain and coffee';
  const china=glaze(0xffefd7,.203),ink=glaze(0x175c5d,.215),gold=glaze(0xd8a24b,.29,.45);
  // A shallow turned saucer, its raised outer rim and a recessed foot well.
  lathe(cup,china,[[0,.003],[.127,.003],[.139,0],[.153,0],[.161,.006],[.219,.018],[.243,.033],[.246,.039],[.241,.045],[.226,.044],[.197,.032],[.158,.024],[.118,.021],[0,.021]],72);
  for(const [r,h,t,mat] of [[.24,.043,.004,ink],[.228,.044,.0018,gold],[.193,.031,.002,ink],[.112,.022,.005,0xcdab83]])ring(cup,mat,r,t,0,h,0,72);
  // Closed ceramic cross-section, rolled lip, two handle joints on the outside.
  const vessel=lathe(cup,china,[[0,.024],[.077,.024],[.08,.021],[.099,.021],[.103,.027],[.103,.036],[.112,.043],[.125,.055],[.138,.078],[.146,.107],[.152,.145],[.155,.205],[.158,.246],[.157,.259],[.154,.264],[.15,.265],[.145,.261],[.144,.254],[.141,.17],[.13,.107],[.119,.08],[.1,.063],[.081,.059],[0,.059]],72);
  vessel.name='Rolled ceramic rim';
  lathe(cup,ink,[[.157,.231],[.159,.246],[.158,.26],[.155,.265],[.15,.266],[.145,.263],[.1436,.256],[.144,.251]],72);
  for(const [r,h,t,mat] of [[.15,.266,.0019,gold],[.157,.22,.0023,ink],[.153,.214,.0015,gold],[.114,.044,.0026,ink]])ring(cup,mat,r,t,0,h,0,72);
  const line=new T.CatmullRomCurve3([[.151,.214,0],[.187,.224,0],[.222,.215,0],[.236,.189,0],[.235,.159,0],[.215,.13,0],[.183,.112,0],[.141,.099,0]].map(t=>new T.Vector3(...t)));
  const handle=mesh(cup,new T.TubeGeometry(line,36,.0193,16,false),china,0,0,0);handle.name='Loop handle';handle.userData.live=true;
  for(const [u,v] of [[.151,.213],[.145,.1]]){
   const joint=mesh(cup,new T.SphereGeometry(.023,18,12),china,u,v,0);joint.scale.set(.86,1.18,1);joint.userData.live=true
  }
  // Procedural espresso, a crema ring, small bubbles and a poured milk rosetta.
  let top=glaze(0x773b1c,.29);
  if(typeof document!=='undefined'){
   const tile=document.createElement('canvas');tile.width=tile.height=384;
   const g=tile.getContext('2d');g.translate(192,192);
   const grad=g.createRadialGradient(-13,10,9,0,0,192);
   for(const [t,col] of [[0,'#bf743a'],[.69,'#984616'],[.84,'#75340f'],[.936,'#a14b1b'],[.963,'#d99b58'],[1,'#622913']])grad.addColorStop(t,col);
   g.fillStyle=grad;g.fillRect(-192,-192,384,384);
   for(let i=0;i<120;i++){
    const a=rand()*6.28,r=154+rand()*30;
    g.beginPath();g.arc(Math.cos(a)*r,Math.sin(a)*r,.45+3*rand()**3,0,Math.PI*2);g.fillStyle=i%3?'#ffe9b782':'#552908a3';g.fill()
   }
   g.rotate(-.53);
   for(const dir of [-1,1]){
    g.save();g.scale(dir,1);
    for(let j=0;j<6;j++){
     const y=76-j*24,w=107-3.1*j*j;
     g.beginPath();g.moveTo(0,y);
     g.bezierCurveTo(.47*w,y+21,1.38*w,y-20,w*.87,y-59);
     g.bezierCurveTo(.72*w,y-25,.52*w,y-14,0,y-8);g.closePath();
     g.fillStyle='#ffedc8';g.fill()
    }
    g.beginPath();g.moveTo(0,-54);g.bezierCurveTo(8,-49,55,-86,32,-103);g.bezierCurveTo(16,-116,1,-101,0,-94);
    g.fillStyle='#fff0ce';g.fill();g.restore()
   }
   g.beginPath();g.moveTo(-2,120);g.quadraticCurveTo(-15,12,-2,-88);g.quadraticCurveTo(7,-38,-2,120);g.fill();
   const map=new T.CanvasTexture(tile);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;top.map=map;top.color.set(0xffffff)
  }
  const liquid=mesh(cup,new T.CircleGeometry(.144,72),top,0,.239,0);
  liquid.name='Latte';liquid.rotation.x=-Math.PI*.5;liquid.userData.live=true;liquid.castShadow=false;
  return cup
 }
 function notebook(p,x,y,z,k,angle,color){
  const b=group(p,x,y,z);b.scale.setScalar(k);b.rotation.y=angle;
  for(const a of [0,.068])pad(b,color,0,a,0,.64,.455,.009,.017);
  box(b,0xf2dda4,.604,.061,.423,0,.039,0);
  box(b,color,.039,.08,.455,-.307,.04,0);
  for(let j=-1;j<2;j++)box(b,brass,.034,.002,.014,-.303,.079,j*.157);
  for(let d of [-1,1])box(b,brass,.464,.002,.004,.024,.079,d*.15);
  for(let d of [-1,1])box(b,brass,.004,.002,.30,.024+d*.232,.079,0);
  const mark=box(b,brass,.053,.002,.053,.024,.079,0);mark.rotation.y=Math.PI/4;
  return b
 }
 function pen(p,x,y,z,k,angle,col=pine){
  const b=group(p,x,y,z);b.scale.setScalar(k);b.rotation.y=angle;
  for(const [c,r,h,z,tip] of [[col,.019,.53,0,1],[brass,.019,.099,-.314,.064],[brass,.021,.027,-.241,1],[brass,.021,.011,.106,1],[brass,.022,.03,.256,1],[enamel,.019,.012,.279,.7]]){
   disc(b,c,r,h,0,.022,z,12,tip).rotation.x=-Math.PI/2
  }
  box(b,brass,.009,.009,.124,0,.044,.199);return b
 }
 return {brass,pine,enamel,ivory,red,woods,pad,ring,herb,lantern,readingLamp,coffee,notebook,pen}
}

// An open breezeway looks directly out onto the animated bay. Fixed carpentry
// is baked once with the rest of the world. The hanging prints remain pickable.
// A travelling gust moves from left to right, driven by the session clock.
export function seaBreeze(time,place=0){
 const t=time-.176*place;
 return (.74+.22*Math.sin(t*.694+.61))*Math.sin(1.81*t+.7)+.21*Math.sin(2.94*t-.56)+.087*Math.sin(4.29*t+.088*place)
}
export function veranda(p,h){
 const {group,mesh,box,disc,pipe,beam}=h;
 const {brass,pine,enamel,ivory,woods,herb}=coastalMill(h);
 const edge=0x613d29,teal=0x2d7770;
 const line=x=>6.16+.013*x*x, bays=[];
 const shell=group(p);
 shell.name='Seaward veranda';
 // Wide deck boards run under a waist-high railing.
 for(let i=0;i<20;i++)box(shell,woods[[2,1,0,3][i%4]],34,.13,.756,0,-.067,-4.91+i*.76);
 box(shell,teal,29,1.43,.31,0,.718,-1.62);
 for(let i=-23;i<=23;i++)box(shell,0x498578,.558,1.19,.065,i*.591,.708,-1.44);
 box(shell,woods[4],32,.128,.44,0,1.47,-1.6);
 for(let i=-18;i<=18;i++)box(shell,ivory,.062,.61,.082,.508*i,1.82,-1.58);
 box(shell,ivory,33,.08,.18,0,2.117,-1.58);
 box(shell,woods[1],32,.084,.269,0,2.18,-1.58);
 for(let i=-9;i<=9;i++){
  const x=i*1.092;
  box(shell,woods[4],.149,.24,7,x,7.93,.7);
 }
 for(let i=0;i<11;i++)box(shell,woods[i%2?0:4],34,.138,.755,0,8.096,-2.61+i*.756);
 for(const side of [-1,1]){
  const casing=group(shell);
  const X=side*6.02;
  box(casing,pine,.404,8.12,.574,X,4,-.79);
  box(casing,teal,.29,7.73,.039,X,3.98,-.49);
  for(const z of [.38,1.77,6.8,7.41]){
   box(casing,woods[4],.50,.17,.69,X,z,-.79);
   box(casing,brass,.489,.035,.68,X,z+.09,-.79)
  }
  // Japanese-style timber knee braces and a cream reveal.
  const brace=box(casing,woods[0],1.61,.21,.23,side*5.36,6.866,-.67);brace.rotation.z=-side*.76;
  for(let j=0;j<2;j++)disc(casing,brass,.055,.041,side*(4.97+j*.79),7.25-j*.753,-.527,12).rotation.x=Math.PI/2;
  for(let i=0;i<18;i++)box(casing,ivory,.452,8,.198,side*(6.43+.467*i),4.05,-1.03);
  // Shutters have angled slats and raised rails.
  box(casing,enamel,1.7,5.3,.24,side*7.26,4.41,-.779);
  for(let i=0;i<22;i++)box(casing,teal,1.46,.163,.16,side*7.26,2.12+i*.211,-.61).rotation.x=-.44;
  for(let sign of [-1,1])box(casing,pine,.136,5.37,.182,side*7.26+sign*.789,4.41,-.57);
  for(let y of [1.86,4.295,6.976])box(casing,pine,1.68,.17,.174,side*7.26,y,-.55);
  // A pleated drape tied at the side of the opening.
  const cloth=new T.MeshStandardMaterial({color:0xffe6bc,side:T.DoubleSide,roughness:1});
  const geo=new T.PlaneGeometry(1,1,42,18),pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
   const u=pos.getX(i)+.5,v=pos.getY(i)+.5;
   const b=Math.abs(v-.39),t=.24+2.01*b**1.25;
   pos.setXYZ(i,side*(5.79-t*(1-u)+.087*Math.sin(v*5)),1.02+6.305*v+.069*Math.cos(u*22)*(1-v)**6,
    -.158+(.032+t*.052)*Math.cos(29*u)+.054*Math.sin(v*5))
  }
  geo.computeVertexNormals();const curtain=mesh(casing,geo,cloth,0,0,0);curtain.userData.live=true;curtain.name='Linen drape';
  const rest=pos.array.slice(),falloff=[];
  // The rod and the tie at the waist are pinned. The hem catches most wind.
  for(let i=0;i<pos.count;i++){
   const h=(pos.getY(i)-1.02)/6.305;
   falloff.push(h<.40?Math.min(1,Math.pow((.40-h)/.40,1.58)):.13*Math.sin(Math.PI*(h-.40)/.60)**2)
  }
  bays.push({side,casing,flow(time){
   const wind=seaBreeze(time,side*4.63);
   for(let i=0;i<pos.count;i++){
    const x=rest[i*3],y=rest[i*3+1],z=rest[i*3+2],w=falloff[i];
    const wave=wind+.26*Math.sin(3.43*time+3.99*x+2.7*y);
    pos.setXYZ(i,x+w*.234*wave,y+w*.113*wave*wave,z+w*(.319+.264*wave+.069*Math.sin(2.74*time+9*x-2*y)))
   }
   pos.needsUpdate=true;geo.computeVertexNormals()
  }});
  disc(casing,brass,.208,.113,side*5.77,3.542,-.127,16);
  herb(shell,side*5.61,0,1.18,2.01,side===1?1:0);
  herb(shell,side*6.64,0,1.78,2.47,side===1?0:1);
 }
 box(shell,woods[5],32,.588,.61,0,7.636,-.73);
 box(shell,woods[2],32,.119,.681,0,7.39,-.73);
 box(shell,pine,31,.14,.68,0,7.238,-.73);
 // The cornice hides the upper selvedge of each gathered curtain.
 box(shell,pine,32,.519,.693,0,7.295,-.145);
 box(shell,woods[2],32,.041,.067,0,7.079,.209);
 const arch=(x,span,lift)=>6.16+lift+(line(x)-6.16)*(span<3?.39:span<5?.89:1);
 const bulb=new T.MeshBasicMaterial({color:0xffe9ad});
 const wire=group(shell);
 pipe(wire,edge,.021,Array.from({length:25},(_,j)=>{const x=(j-12)*.5;return [x,line(x),.049]}));
 for(let side of [-1,1]){
  disc(wire,brass,.085,.594,6*side,line(6),-.21,16).rotation.x=Math.PI/2
 }
 const lights=[];
 for(let i=-7;i<7;i++){
  const fitting=group(shell);fitting.name="Pendant bulb";lights.push(fitting);
  disc(fitting,brass,.049,.142,0,-.055,0,10);
  const a=mesh(fitting,new T.SphereGeometry(.093,12,9),bulb,0,-.183,0);a.scale.y=1.24;a.castShadow=false
 }
 // The two cats share one bare wooden surface, deep enough to stretch.
 const table=group(shell,0,0,2.33),legs=[];
 const front=1.96;
 for(let i=0;i<15;i++)box(table,woods[[0,1,3,1][i%4]],9.51,.153,.342,0,1.193,front-i*.345);
 box(table,woods[4],9.5,.251,.144,0,1.075,front+.044);
 box(table,brass,9.5,.025,.048,0,1.109,front+.12);
 for(let side of [-1,1]){
  for(let z of [-1.76,front-.20])legs.push(box(table,enamel,.16,1.15,.16,4.293*side,.581,z));
  box(table,pine,4.15,.35,.09,side*2.08,.858,front-.21);
  disc(table,brass,.066,.094,side*2.08,.85,front-.15,16).rotation.x=Math.PI/2
 }
 const tools=group(table,0,1.27,0);
 tools.name='Villa cats';
 const companions=verandaCats(tools,h);
 let lastSpan;
 function fit(span,lift){
  if(span===lastSpan)return;
  lastSpan=span;companions.fit(span);
  for(const {side,casing} of bays)casing.position.x=side*(span-6);
  wire.scale.set(span/6,span<3?.39:span<5?.89:1,1);
  wire.position.y=lift+6.16*(1-wire.scale.y);
  const count=span<3?6:span<5?8:14;
  lights.forEach((f,i)=>{
   f.visible=i<count;
   const x=(i-(count-1)*.5)*(count===8?9.04:9.92)/count;
   f.position.set(x*span/6,arch(x,span,lift),.049);
   f.scale.setScalar(span<3?.69:span<5?.84:1)
  });
  const k=span<3?.377:span<5?.595:1;
  tools.scale.setScalar(k);const elevation=span<3?0:span<5?.82:.66;
  table.position.y=elevation;
  for(const leg of legs){leg.scale.y=1.15+elevation;leg.position.y=.581-elevation*.5}
 }
 // Layout, pets and wind belong to the room, even without any hanging prints.
 let narrow,mid,span,lift,printCount=0;
 function tick(aspect,time){
  narrow=aspect<.685;mid=aspect<1.135;
  span=narrow?2.798:mid?4.058:6;lift=narrow?.628:mid?.51:.34;
  fit(span,lift);companions.tick(time);
  for(const bay of bays)bay.flow(time);
  for(const f of lights)if(f.visible){
   const x=f.position.x;
   f.rotation.z=.137*seaBreeze(time-.09,x);
   f.rotation.x=.075*seaBreeze(time-.41,x)
  }
 }
 function attach(j,book){
  printCount++;
  const cord=beam(p,edge,.012,[0,1,0],[0,2,0]);cord.userData.live=true;cord.name='Print line '+j;
  book.name='Hanging print '+j;
  const clip=group(book,0,1.115,.115);
  box(clip,woods[0],.139,.325,.111,0,0,0);
  box(clip,woods[1],.136,.343,.043,0,.021,.063).rotation.x=.125;
  disc(clip,brass,.039,.155,0,.026,.024,12).rotation.z=Math.PI/2;
  box(clip,brass,.14,.035,.019,0,.008,.087);
  const axis=new T.Vector3(0,1,0),end=new T.Vector3(),v=new T.Vector3();
  return (time,progress)=>{
   // Leave the first title clear even at the high point of a stretch.
   const columns=narrow?2:mid?(printCount===4?2:3):5,row=Math.floor(j/columns);
   const size=narrow?.698:mid?(row?.709:.816):.799;
   const count=Math.min(columns,printCount-row*columns);
   const spacing=narrow?1.733:mid?(row?1.65:2.036):Math.min(3.65,7.96/Math.max(1,count-1));
   const x=(j%columns-(count-1)*.5)*spacing+(mid&&!narrow&&row&&count===2?.322:0);
   let y=narrow?5.665-row*1.92:mid?(row?2.904:5.108):5.26+.095*Math.cos(j*3.41)-.56*ease(j,1,4);
   if(!narrow&&j===0&&x<-1.5)y+=mid?.307:.256;
   const u=ease(progress,0,.72),hold=1-u,baseAngle=.046*Math.sin(j*3.97+.39);
   const startX=x,sy=arch(startX*6/span,span,lift),sz=.049;
   y=Math.min(y,sy-1.212*size-.14);
   // Route the longer cords behind the upper prints.
   const height=sy-y-1.212*size,z0=.26-.255*row+.077*size-sz;
   const length=Math.hypot(height,z0);
   // Derive the hanging pose from the pin. Short and long leads respond
   // at different times but all drift with the same gust.
   const wave=seaBreeze(time-.094*length,startX);
   const curl=seaBreeze(time-.34-.13*length,startX);
   const amp=narrow?.69:mid?.86:1;
   const dx=Math.min(.11,height*.102)*amp*wave;
   const dz=z0+Math.min(.091,.10*height)*amp*curl;
   const drop=Math.sqrt(Math.max(.001,length*length-dx*dx-dz*dz));
   const bank=amp*(baseAngle+.065*wave+.011*Math.sin(time*2.15+.84*j));
   book.scale.setScalar(mix(size,1,u));
   book.rotation.set(-.070*curl*amp*hold,.32*Math.sin(u*Math.PI)+(.086*curl+.028*Math.sin(time+j))*hold,bank*hold,'YXZ');
   end.set(startX+dx,sy-drop,sz+dz);
   v.set(0,1.212,.077).multiplyScalar(size).applyEuler(book.rotation);
   book.position.copy(end).sub(v).multiplyScalar(hold);
   book.position.y+=3.67*u+.27*Math.sin(u*Math.PI);
   book.position.z+=3.12*u;
   v.set(startX,sy,sz).sub(end);
   cord.scale.y=v.length();cord.position.copy(end).addScaledVector(v,.5);
   cord.quaternion.setFromUnitVectors(axis,v.normalize());cord.visible=u<.025
  }
 }
 return {attach,tick,lighting(s){bulb.color.setRGB(1,.889-.18*s.lamps,.585-.31*s.lamps)}}
}
