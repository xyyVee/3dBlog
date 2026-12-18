import * as T from './three-r165.module.js'
import {clamp,ease,mix} from './motion.mjs'

export const period=48;
const moments={day:0,dusk:.25,night:.5};
export class IslandClock{
 constructor(){this.mode='auto';this.phase=0;this.mark=0;this.fade=null}
 read(now,reduced=false){
  const dt=Math.max(0,now-this.mark);this.mark=now;
  if(this.fade){
   const f=this.fade,u=reduced?1:clamp((now-f.start)/1.45);
   this.phase=mix(f.from,f.to,ease(u));
   if(u===1)this.fade=null
  }else if(!reduced&&this.mode==='auto')this.phase+=dt/period;
  return this.phase
 }
 choose(mode,now,reduced=false){
  this.read(now,reduced);this.mode=mode;this.fade=null;
  if(mode==='auto')return;
  const from=this.phase,to=moments[mode]+Math.round(from-moments[mode]);
  if(reduced)this.phase=to;
  else this.fade={from,to,start:now}
 }
}
export function skyAt(phase){
 const r=phase*Math.PI*2;
 const h=Math.cos(r),wind=Math.sin(r);
 const day=ease(h,.11,.82),night=1-ease(h,-.7,-.018),dusk=1-day-night;
 const sunY=.105+.072*h-.191*Math.max(0,-h);
 const moonY=.19*(-h)-.033;
 return {day,dusk,night,wind,sunY,moonY,sunX:.058+.105*wind,moonX:.082-.134*wind,
  lamps:1-ease(h,-.31,.45),phase}
}
// Soft discs are drawn in 3D space so the lighthouse and dock can occlude them.
export function halo(p,x,y,z,width,color){
 const mat=new T.ShaderMaterial({
  uniforms:{glowColor:{value:new T.Color(color)},power:{value:1},span:{value:width}},
  side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`uniform float span;varying vec2 q;
   void main(){q=uv-.5;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);v.xy+=q*span;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`uniform vec3 glowColor;uniform float power;varying vec2 q;
   void main(){float r=dot(q,q)*4.;
    gl_FragColor=vec4(glowColor,power*(.27*exp(-r*4.7)+.63*exp(-r*25.)+.85*exp(-r*130.))*(1.-smoothstep(.72,1.,r)));
    #include <colorspace_fragment>
   }`
 });
 const g=new T.Mesh(new T.PlaneGeometry(1,1),mat);p.add(g);g.position.set(x,y,z);
 g.frustumCulled=false;g.renderOrder=25;
 return value=>{g.visible=value>.008;mat.uniforms.power.value=value}
}
export function beacon(lantern){
 // A rotating Fresnel lens with a feathered fan of light through sea mist.
 const material=new T.ShaderMaterial({
  uniforms:{strength:{value:0}},side:T.FrontSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying float u;varying vec3 N;varying vec3 eye;
   void main(){u=uv.y;N=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform float strength;varying float u;varying vec3 N;varying vec3 eye;
   void main(){float edge=pow(clamp(dot(normalize(N),normalize(eye)),0.,1.),.59);
    float fog=pow(1.-u,1.38)*(.5+.5*exp(-u*7.));
    gl_FragColor=vec4(1.,.876,.572,strength*(.78*edge+.50*pow(edge,11.))*fog);
   }`
 });
 const cone=new T.Mesh(new T.CylinderGeometry(21,2.52,173,48,1,true),material);
 cone.rotation.x=Math.PI/2+.116;cone.position.set(0,-10.5,90.8);
 cone.renderOrder=20;cone.frustumCulled=false;lantern.add(cone);
 const near=halo(lantern,0,0,5.75,47,0xffd073);
 const core=halo(lantern,0,0,5,16,0xfff0ae);
 return (time,sky)=>{
  const a=-1.24+time*2*Math.PI/8.4;
  lantern.rotation.y=a;
  const face=Math.pow(Math.max(0,Math.cos(a+.35)),12);
  near(.42+sky.lamps*.62+face*.54);core(.74+sky.lamps*.68);
  material.uniforms.strength.value=.43+.36*sky.dusk+.56*sky.night;
 }
}
const atmosphereUniforms=`
uniform float clock;
uniform vec3 cycle;uniform vec3 sol;uniform vec3 luna;uniform vec2 beaconDir;
#define DAY cycle.x
#define DUSK cycle.y
#define NIGHT cycle.z
float hash21(vec2 a){vec3 p=fract(a.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec2 p){vec2 h=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash21(h),hash21(h+vec2(1.,0.)),f.x),mix(hash21(h+vec2(0.,1.)),hash21(h+1.),f.x),f.y);}
float cloud(vec2 p){return noise(p)*.54+noise(p*2.15)*.27+noise(p*4.4)*.13+noise(p*9.)*.06;}
`
const firmament=atmosphereUniforms+`
varying vec3 ray;
float stars(vec2 p,float cut){
 vec2 cell=floor(p);float n=hash21(cell);
 vec2 scatter=vec2(hash21(cell+12.),hash21(cell+34.))*.61+.2;
 float r=distance(fract(p),scatter)*20.;
 float f=.76+.24*sin(n*375.+clock*(1.+n)*1.3);
 return step(cut,n)*f*(1.-smoothstep(.11,1.35+.63*sin(n*270.),r));
}
void main(){
 vec3 n=normalize(ray);float y=max(.001,n.y);
 vec3 a=mix(vec3(.516,.817,.988),vec3(.068,.409,.849),smoothstep(-.044,.249,y));
 a=mix(a,vec3(.013,.161,.528),smoothstep(.17,.70,y));
 vec3 b=mix(vec3(1.,.475,.147),vec3(.634,.19,.207),smoothstep(0.,.21,y));
 b=mix(b,vec3(.086,.076,.24),smoothstep(.10,.39,y));
 vec3 c=mix(vec3(.048,.108,.216),vec3(.0026,.007,.044),smoothstep(.0,.32,y));
 c=mix(c,vec3(.001,.002,.013),smoothstep(.23,.74,y));
 vec3 col=a*DAY+b*DUSK+c*NIGHT;
 float S=distance(n,sol),M=distance(n,luna);
 vec2 st=n.xy/(1.22-n.z)*vec2(118.,118.)+vec2(clock*.013,0.);
 float fleck=(stars(st,.91)+.6*stars(st*1.72,.942))*smoothstep(.026,.18,y);
 col+=vec3(.73,.894,1.)*fleck*NIGHT;
 col+=vec3(1.,.854,.45)*exp(-9.*S)*(DAY*.125+DUSK*.81);
 col+=vec3(1.,.60,.19)*exp(-28.*S)*(DAY*.30+DUSK*1.88);
 col+=vec3(.176,.299,.54)*exp(-18.*M)*NIGHT;
 vec2 p=1.09*n.xz/(y+.09)+vec2(clock*.043,clock*.0047);
 float q=cloud(p*vec2(1.33,2.84));
 float cloudMask=smoothstep(.475,.711,q)*smoothstep(.02,.104,y);
 vec3 vapor=mix(vec3(.644,.806,.964),vec3(1.,.986,.947),smoothstep(.48,.65,q))*DAY+
  mix(vec3(1.,.50,.187),vec3(.38,.112,.175),smoothstep(.48,.68,q))*DUSK+
  vec3(.064,.091,.171)*NIGHT;
 col=mix(col,vapor,cloudMask*(1.-NIGHT*.73));
 float cover=smoothstep(.0,.06,n.y)*(.98-.41*cloudMask);
 col=mix(col,vec3(1.,.997,.785),cover*(1.-NIGHT)*(1.-smoothstep(.027,.029,S)));
 float d=1.-smoothstep(.023,.024,M);
 col=mix(col,vec3(.85,.935,1.)*(.92+.08*noise(n.xy*279.)),d*NIGHT*cover);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
const tidalWater=atmosphereUniforms+`
varying vec3 wp;
uniform float dayScale;
uniform vec3 entryWave;
void main(){
 vec2 p=wp.xz;vec3 view=cameraPosition-wp;float d=length(view),f=1.-normalize(view).y;
 // Localized capillary waves from a single water entry. Warp reflections
 // with the wave slope, then scatter a little broken foam along each crest.
 float crestLight=0.,hollow=0.,spindrift=0.;
 if(entryWave.z>=0.){
  vec2 rel=p-entryWave.xy;
  float t=entryWave.z,dist=length(rel);
  if(dist<6.){
   vec2 radial=rel/max(.001,dist);
   float flecks=noise(p*9.+clock*.43);
   float swell=dist+.084*(noise(rel*2.7+t*.2)-.5)+.026*sin(rel.x*9.+rel.y*8.+t);
   float fade=smoothstep(.0,.13,t)*(1.-smoothstep(1.37,2.25,t));
   float slope=0.;
   for(int i=0;i<4;i++){
    float age=t-float(i)*.235;
    float radius=.51+2.03*age-.166*age*age;
    float power=fade*smoothstep(-.05,.11,age)/(1.+.55*float(i)+max(age,0.)*.32);
    float v=(swell-radius)/(.072+.063*max(age,0.));
    float high=exp(-v*v);
    float low=exp(-.63*(v+1.64)*(v+1.64));
    crestLight+=power*high;hollow+=power*low;
    slope+=power*(high-low);
    spindrift+=high*power*smoothstep(.45,.72,flecks)*(1.-smoothstep(.2,1.22,age));
   }
   p+=radial*slope*.23;
  }
 }

 float deep=noise(p*.016+noise(p*.012)); float coast=noise(p*vec2(.036,.105)+clock*.035);
 float wharf=deep*.83+coast*.28;
 vec3 day=mix(vec3(.004,.111,.275),vec3(.034,.535,.531),wharf);
 vec3 sunset=mix(vec3(.057,.063,.151),vec3(.32,.147,.206),wharf);
 vec3 night=mix(vec3(.001,.009,.038),vec3(.006,.069,.124),wharf);
 vec3 col=day*DAY+sunset*DUSK+night*NIGHT;
 vec2 u=p*vec2(.25,1.6)+vec2(.13,.5)*clock;
 float a=noise(u+noise(.19*u-clock*.32));
 float b=noise(p*vec2(.14,.87)+vec2(clock*.15,-clock*.39)+a*.35);
 float wave=.55*a+.45*b;
 col+=vec3(.055,.108,.103)*smoothstep(.42,.91,a)*(DAY+DUSK*.55+NIGHT*.148);
 vec3 farCol=vec3(.191,.529,.737)*DAY+vec3(.74,.254,.198)*DUSK+vec3(.036,.068,.142)*NIGHT;
 col=mix(col,farCol,pow(f,3.2+DAY*2.7));
 float spark=smoothstep(.794,.94,a)*smoothstep(.38,.69,noise(p*.14-clock*.06));
 col+=vec3(1.,.965,.74)*spark*(1.-smoothstep(220.,690.,d))*(DAY+DUSK*.47+NIGHT*.21);
 vec2 dir=-normalize(view.xz);
 float s=length(dir-normalize(sol.xz)),m=length(dir-normalize(luna.xz));
 float ripple=(wave-.53)*.39;
 float r=exp(-19.*abs(s+ripple))*(.2+.63*b+smoothstep(.56,.82,wave)*1.31);
 col+=(vec3(.65,.591,.36)*DAY*.55+vec3(1.42,.563,.132)*DUSK)*r;
 col+=vec3(.315,.62,.97)*NIGHT*exp(-21.*abs(m+ripple))*(.25*b+smoothstep(.46,.85,wave));
 vec2 delta=p-vec2(185.,-87.);
 float sweep=pow(max(0.,dot(normalize(delta),beaconDir)),94.);
 float wr=exp(-.073*abs(delta.x+delta.y*.38+12.*ripple))*exp(-.013*abs(delta.y));
 float house=exp(-.093*abs(p.x-246.+(p.y+90.)*.68+24.*ripple))*exp(-.018*abs(p.y+90.));
 float beam=sweep*exp(-.012*length(delta));
 col+=vec3(1.,.542,.137)*(beam*.88+wr*.74+house*.65)*(.14+smoothstep(.36,.8,wave))*(.064+.59*DUSK+NIGHT);
 col*=1.-.52*hollow;
 col+=mix(vec3(.48,.78,.85),vec3(.99,.78,.58),DUSK)*((.26+.2*a)*crestLight+.66*spindrift)*(1.-.51*NIGHT);
 float opticalDepth=mix(.00000192,.00000093*dayScale*dayScale,DAY);
 col=mix(col,farCol,1.-exp(-opticalDepth*d*d));gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
export function skyAndSea(outside){
 const u={entryWave:{value:new T.Vector3(0,0,-1)},clock:{value:0},dayScale:{value:1},cycle:{value:new T.Vector3()},sol:{value:new T.Vector3()},luna:{value:new T.Vector3()},beaconDir:{value:new T.Vector2()}};
 const dome=new T.Mesh(new T.SphereGeometry(1600,44,22),new T.ShaderMaterial({
  uniforms:u,side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:firmament
 }));dome.renderOrder=10;outside.add(dome);
 const sea=new T.Mesh(new T.PlaneGeometry(3400,3400),new T.ShaderMaterial({
  uniforms:u,vertexShader:'varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}',
  fragmentShader:tidalWater
 }));sea.rotation.x=-Math.PI/2;sea.position.y=-1.85;outside.add(sea);
 return {dome,sea,update(t,s,angle,dayScale=1){
  u.dayScale.value=dayScale;
  u.clock.value=t;u.cycle.value.set(s.day,s.dusk,s.night);
  u.sol.value.set(s.sunX,s.sunY,-1).normalize();u.luna.value.set(s.moonX,s.moonY,-1).normalize();
  u.beaconDir.value.set(Math.sin(angle),Math.cos(angle))
 }};
}
