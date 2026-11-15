import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../src/core.mjs';
const {makeReport,DEFAULT_CATEGORIES}=core;
const row=(id,date,extra={})=>({id,date,time:'18:00',status:'confirmed',categoryId:'daily',title:id,note:'',tags:[],...extra});
// 0.8.8 removed the deterministic "生活建议" engine; planning is user-written plus the AI chat.
test('local rule suggestion engine is gone',()=>{
 assert.equal(core.planningReview,undefined);
 assert.equal(core.suggestPlans,undefined);
});
test('reports still admit sparse evidence instead of inventing a trend',()=>{
 const text=makeReport([],DEFAULT_CATEGORIES,'week','2026-10-16','deep');
 assert.match(text,/这个周期还没有记录/);assert.doesNotMatch(text,/情绪稳定|占用了什么|均值从/);
});
test('deep report anchors prompts in actual latest records and admits sparse evidence',()=>{
 const text=makeReport([row('公园散步','2026-10-14')],DEFAULT_CATEGORIES,'week','2026-10-16','deep');
 assert.match(text,/最近保存的是 2026-10-14 的「公园散步」/);assert.match(text,/记录天数较少/);assert.match(text,/1 条记录/);assert.doesNotMatch(text,/情绪稳定|占用了什么/);
});
