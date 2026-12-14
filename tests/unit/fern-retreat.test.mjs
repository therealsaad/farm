import test from 'node:test';
import assert from 'node:assert/strict';
import {fernState} from '../../lib/fern-state.mjs';
import {camera,projectScene,MODEL_FACES} from '../../lib/retreat-model.mjs';
test('character reflects voice lifecycle, not fabricated microphone data',()=>{assert.equal(fernState('idle',true,false),'thinking');assert.equal(fernState('speaking',true,false),'speaking');assert.equal(fernState('listening',false,false),'listening');assert.equal(fernState('idle',false,true),'error');assert.equal(fernState('idle',false,false),'idle')});
test('bounded camera, finite geometry, depth sorting and rotation',()=>{assert.deepEqual(camera(900,-1,8),{yaw:180,pitch:20,zoom:1.35});assert.deepEqual(camera(NaN,Infinity,NaN),{yaw:35,pitch:38,zoom:1});const a=projectScene(35,38,1),b=projectScene(-90,38,1);assert.equal(a.length,MODEL_FACES.length);assert.ok(a.length<150);assert.ok(a.every((f,i)=>Number.isFinite(f.depth)&&!f.points.includes('NaN')&&(i===0||f.depth>=a[i-1].depth)));assert.notDeepEqual(a,b);assert.deepEqual(a,projectScene(35,38,1))});
