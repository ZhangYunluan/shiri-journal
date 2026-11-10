import test from 'node:test';
import assert from 'node:assert/strict';
import {validate} from '../cloudbase/functions/shiri-telemetry/index.js';
const NOW=Date.parse('2026-11-10T00:00:00Z');
const ok=()=>({version:'0.8.4',events:[{name:'app_open',day:'2026-11-10',count:1},{name:'first_save',day:'2026-11-09',count:2}]});
test('validate accepts allowlisted events inside the 31-day window',()=>{
 const out=validate(ok(),NOW);
 assert.equal(out.type,'shiri_beta_counts');
 assert.deepEqual(out.events,ok().events);
});
test('validate rejects unknown event names, malformed days, out-of-window dates and bad counts',()=>{
 for(const mutate of [
  p=>{p.events[0].name='page_view';},
  p=>{p.events[0].day='2026-11-1';},
  p=>{p.events[0].day='2026-01-01';},   // 超过 31 天窗口
  p=>{p.events[0].count=0;},
  p=>{p.events[0].count=10001;},
  p=>{p.extra=1;},
  p=>{p.events=[];},
 ]){const p=ok();mutate(p);assert.throws(()=>validate(p,NOW));}
});
test('validate rejects payloads with unexpected top-level keys',()=>{
 const p=ok();p.uid='someone';assert.throws(()=>validate(p,NOW));
});
