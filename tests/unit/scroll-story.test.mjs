import test from 'node:test';
import assert from 'node:assert/strict';
import {STORY_SCENES,STORY_MOTION,storyProgress,storyIndex,STORY_QUERY} from '../../lib/scroll-story.mjs';
test('scroll progress and chapter mapping are bounded',()=>{assert.equal(storyProgress(-1),0);assert.equal(storyProgress(Infinity),0);assert.equal(storyProgress(2),1);assert.equal(storyIndex(0),0);assert.equal(storyIndex(.4),1);assert.equal(storyIndex(.8),2);assert.equal(storyIndex(1),2)});
test('one bounded decorative timeline and three real navigation destinations',()=>{assert.ok(STORY_MOTION.sky<STORY_MOTION.mountains&&STORY_MOTION.mountains<STORY_MOTION.foreground&&STORY_MOTION.foreground<=64);assert.ok(STORY_QUERY.includes('prefers-reduced-motion: no-preference'));assert.deepEqual(STORY_SCENES.map(s=>s.href),['/search','/explore-live?area=Igatpuri','/ai-assistant'])});
