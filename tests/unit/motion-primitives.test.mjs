import test from 'node:test';
import assert from 'node:assert/strict';
import {boundedDelay,countAt,playEntrance,MOTION} from '../../lib/motion-primitives.mjs';
test('bounded stagger and monotonic counter interpolation',()=>{assert.equal(boundedDelay(-2),0);assert.equal(boundedDelay(100),240);assert.equal(boundedDelay(NaN),0);assert.equal(countAt(5,20,0),5);assert.equal(countAt(5,20,1),20);assert.equal(countAt(20,5,1),5);assert.ok(countAt(5,20,.7)>=countAt(5,20,.3));assert.equal(countAt(5,20,2),20)});
test('native entrance respects reduced motion and missing WAAPI',()=>{let calls=0;const node={animate(frames,options){calls++;assert.equal(frames.at(-1).opacity,1);assert.equal(options.duration,MOTION.normal);assert.equal(options.fill,'none');return {cancel(){}}}};assert.equal(playEntrance(node,{reduced:true}),null);assert.equal(playEntrance({},{}),null);assert.equal(calls,0);assert.ok(playEntrance(node,{kind:'page'}));assert.equal(calls,1)});
