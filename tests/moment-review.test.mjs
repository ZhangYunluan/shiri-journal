import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewBatch,savedMoment,isSyncable} from '../src/moment-review.mjs';
import {cleanOcr} from '../src/ocr-filter.mjs';

test('80 candidates: exclude 50, persist/restore, confirm 30 without rerunning models',()=>{
  const records=Array.from({length:80},(_,i)=>({id:'p'+i,assetId:'a'+i,status:'review',analysis:{labels:['existing'],ocr:''}}));
  const excluded=reviewBatch(records,records.slice(0,50).map(r=>r.id),'exclude');
  assert.equal(excluded.filter(r=>r.excluded).length,50);
  const reloaded=JSON.parse(JSON.stringify(excluded));
  const confirmed=reviewBatch(reloaded,reloaded.filter(r=>!r.excluded).map(r=>r.id),'confirm');
  assert.equal(confirmed.filter(r=>r.status==='confirmed').length,30);assert.equal(confirmed.filter(r=>r.excluded).length,50);
  assert.ok(confirmed.every(r=>r.assetId&&r.analysis.labels[0]==='existing'));
  assert.equal(reviewBatch(confirmed,['p0'],'restore').find(r=>r.id==='p0').excluded,false);
  assert.equal(reviewBatch(confirmed,['p1'],'confirm').find(r=>r.id==='p1').status,'review');
});
test('every saved moment is local-only and never qualifies for sync',()=>{
  assert.equal(isSyncable({status:'confirmed'}),false);
  assert.equal(isSyncable(savedMoment({id:'self'},'self')),false);
  assert.equal(isSyncable({...savedMoment({id:'review'}),status:'review'}),false);
  assert.equal(isSyncable({...savedMoment({id:'excluded'}),excluded:true}),false);
});
test('OCR rejects low confidence, gibberish and repetitions, keeps reliable receipt words',()=>{
  assert.equal(cleanOcr({text:'自拍乱字',confidence:12}), '');
  assert.equal(cleanOcr({text:'没有置信度的未知片段'}), '');
  assert.equal(cleanOcr({confidence:99,text:'???? |||| aaaaaaaa'}),'');
  assert.equal(cleanOcr({words:[{text:'总计',confidence:95},{text:'58.00',confidence:90},{text:'乱',confidence:12}],confidence:80}), '总计 58.00');
  assert.equal(cleanOcr({words:[{text:'ABCABCABCABCABC',confidence:99}],confidence:99}),'');
});
