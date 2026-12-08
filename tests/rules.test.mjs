import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {captureTime,challengeFor,fixedStep,runRandom} from '../rules.js';
import {sanitizeProfile} from '../profile.js';
import {buildGrid,pool} from '../sim.js';

const data=JSON.parse(readFileSync(new URL('../data.json',import.meta.url)));

test('capture duration distinguishes watchtowers from mines',()=>{
  assert.equal(captureTime(true,'mound',data.timing),5);
  assert.equal(captureTime(true,'iron',data.timing),8);
  assert.equal(captureTime(false,'spring',data.timing),8);
});

test('saved values migrate without aliasing and invalid choices reset',()=>{
  const saved={civilization:99,leaders:[8,1],maps:[9],gold:-3,buildings:[99,-2,1]};
  const profile=sanitizeProfile(saved,data);
  assert.equal(profile.v,2);
  assert.equal(profile.civilization,0);
  assert.equal(profile.leaders[0],0);
  assert.equal(profile.maps[0],0);
  assert.equal(profile.gold,0);
  assert.deepEqual(profile.buildings,[8,0,1,0,0]);
  assert.deepEqual(saved.buildings,[99,-2,1]);
  assert.equal(sanitizeProfile({v:2,civilization:1,buildings:[1,0,2],glory:140},data).civilization,0);
  assert.equal(sanitizeProfile({civilization:1,buildings:[1,0,2],glory:140},data).civilization,1);
});

test('combat draws do not change seeded drafts or arrivals',()=>{
  const first=runRandom(1234),second=runRandom(1234);
  for(let i=0;i<60;i++)first.combat();
  for(let i=0;i<10;i++){
    assert.equal(first.spawn(),second.spawn());
    assert.equal(first.draft(),second.draft());
  }
  const sunday=new Date('2026-12-06T23:59:00Z');
  const monday=new Date('2026-12-07T00:00:00Z');
  assert.equal(challengeFor('weekly',sunday).day,'2026-11-30');
  assert.equal(challengeFor('weekly',monday).day,'2026-12-07');
  assert.notEqual(challengeFor('daily',monday).seed,challengeFor('weekly',monday).seed);
});

test('fixed steps agree across 30 Hz and 60 Hz and reset on pause',()=>{
  function frames(hz){
    let ticks=0;
    const loop=fixedStep(()=>ticks++);
    for(let i=0;i<hz;i++)loop.update(1/hz,()=>true);
    return ticks;
  }
  assert.equal(frames(30),60);
  assert.equal(frames(60),60);
  let ticks=0;
  const loop=fixedStep(()=>ticks++);
  loop.update(.1,()=>false);
  loop.update(.01,()=>true);
  assert.equal(ticks,0);
});

test('gameplay storage can expand without visual storage and grid queries ignore released entries',()=>{
  const visuals=pool(1,()=>({}));
  const game=pool(1,()=>({x:0,y:0,next:-1}),true);
  visuals.take();
  assert.equal(visuals.take(),undefined);
  const first=game.take();
  const second=game.take();
  assert.equal(second.index,1);
  const grid=buildGrid(game.objects,2100);
  grid.rebuild();
  game.release(first);
  const hits=[];
  grid.query(0,0,30,enemy=>hits.push(enemy.index));
  assert.deepEqual(hits,[1]);
});
