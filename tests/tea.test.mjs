import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/three-r165.module.js';
import {build} from '../src/world.mjs';
import {bySection} from '../src/catalog.mjs';
import {deskFrame} from '../src/desk.mjs';
import {studioSet} from '../src/studio.mjs';

test('Brewing tea keeps the desk, book and hit areas fixed throughout the pour',()=>{
 const world=build(true,{},bySection(1).slice(0,1),true),studio=studioSet(world.rooms.furniture);
 let scene;
 const r={shadowMap:{},clearDepth(){},render(o){o.updateMatrixWorld(true);scene=o}};
 const get=n=>scene.getObjectByName(n);
 const b=studio.cafe,cam=studio.camera;
 for(const [w,h] of [[2048,1185],[1024,768],[390,844],[320,568],[810,390]]){
  const f=deskFrame(w,h),draw=clock=>studio.draw(r,f,w,h,{clock});
  draw(0);
  const view=cam.projectionMatrix.clone(),pose=cam.matrixWorld.clone(),bounds=studio.bounds;
  for(const level of [1,0]){
   b.drink='latte';b.level=level;b.press('tea',0);
   const duration=b.action.seconds;
   for(let i=0;i<=100;i++){
    draw(i/100*duration);
    assert.ok(view.equals(cam.projectionMatrix)&&pose.equals(cam.matrixWorld),w+'×'+h+' at '+i+'%');
    assert.deepEqual(studio.bounds,bounds);
    if(i===20||i===43||i===68){
     const pot=get('Porcelain teapot'),p=pot.getWorldPosition(new T.Vector3()).project(cam);
     assert.ok(pot.visible);
     if(i===43)assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1&&get('Hot water').count>0);
     else assert.ok(p.x>1,'The pot should enter and leave at the right edge')
    }
   }
   assert.ok(get('Lemon tea').visible&&get('Lemon slice').visible);
   assert.ok(!b.action&&!get('Porcelain teapot').visible)
  }
 }
 studio.dispose();world.release()
});
