import test from 'node:test';
import assert from 'node:assert/strict';
import {validate,digestId,persistCounts} from '../cloudbase/functions/shiri-telemetry/index.js';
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

test('digestId requires salt and yields non-reversible 32-hex digests',()=>{
 const saved=process.env.SHIRI_METRIC_SALT;
 process.env.SHIRI_METRIC_SALT='';assert.equal(digestId('user-1'),'');
 process.env.SHIRI_METRIC_SALT='w1-salt';
 const a=digestId('user-1'),b=digestId('user-2');
 assert.ok(/^[0-9a-f]{32}$/.test(a));assert.ok(/^[0-9a-f]{32}$/.test(b));assert.notEqual(a,b);
 if(saved===undefined)delete process.env.SHIRI_METRIC_SALT;else process.env.SHIRI_METRIC_SALT=saved;
});
test('persistCounts makes one rpc call and skips when salt or key is missing',async()=>{
 const posts=[];const log=[];
 const config={authOrigin:'https://env.api.tcloudbasegateway.com',serviceKey:'svc-key'};
 const data={version:'0.8.4',events:[{name:'app_open',day:'2026-11-10',count:2}]};
 await persistCounts(async(url,options)=>{posts.push([url,options]);return {ok:true};},config,'a'.repeat(32),data,m=>log.push(m));
 assert.equal(posts.length,1);assert.ok(posts[0][0].endsWith('/v1/rdb/rest/rpc/shiri_metric_upsert'));
 assert.deepEqual(JSON.parse(posts[0][1].body),{p_h:'a'.repeat(32),p_events:data.events,p_v:'0.8.4'});
 assert.equal(posts[0][1].headers.Authorization,'Bearer svc-key');
 await persistCounts(async()=>{posts.push(['sent']);},{...config,serviceKey:''},'a'.repeat(32),data,m=>log.push(m));
 await persistCounts(async()=>{posts.push(['sent']);},config,'',data,m=>log.push(m));
 assert.equal(posts.length,1);assert.ok(log.some(x=>x==='metrics-db-unavailable'));
});
