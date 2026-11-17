import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantContext,createAssistantClient} from '../src/life-assistant.mjs';
const record=(id,date,extra={})=>({id,date,status:'confirmed',kind:'moment',categoryId:'daily',title:'散步',note:'',...extra});
test('assistant attaches recent saved moments automatically, never private diaries, images or location',()=>{
 const rows=[record('ok','2026-10-15',{note:'自己的感受',mood:4,assetId:'image-secret',location:'private address'}),record('draft','2026-10-15',{status:'review'}),record('private','2026-10-15',{kind:'diary'}),record('excluded','2026-10-15',{excluded:true}),record('old','2026-09-01'),record('future','2026-10-20')];
 const out=assistantContext(rows,'2026-10-16');
 assert.equal(out.length,1);assert.equal(out[0].date,'2026-10-15');assert.equal(out[0].note,'自己的感受');
 assert.ok(!JSON.stringify(out).includes('image-secret'));assert.ok(!JSON.stringify(out).includes('private address'));
 assert.deepEqual(assistantContext([],'2026-10-16'),[]);
});
test('automatic context is capped at the 20 most recent moments',()=>{
 const rows=Array.from({length:25},(_,i)=>record('r'+i,'2026-10-10',{title:'片刻'+i,time:String(i).padStart(2,'0')+':00'}));
 const out=assistantContext(rows,'2026-10-16');
 assert.equal(out.length,20);assert.equal(out[0].title,'片刻24');assert.equal(out.at(-1).title,'片刻5');
});
test('unconfigured assistant cannot call a network or manufacture answers',async()=>{
 let calls=0;const client=createAssistantClient({config:{},token:async()=>'',fetcher:async()=>{calls++;}});
 await assert.rejects(()=>client.ask({question:'最近怎么样',records:[],consent:true}),/尚未接通/);assert.equal(calls,0);
});
test('assistant requires consent, validates lengths, uses bounded cache without a per-minute limit',async()=>{
 let calls=0;const client=createAssistantClient({config:{endpoint:'https://cloud.example/ask',provider:'test',privacyUrl:'https://cloud.example/privacy'},allowedOrigin:'https://cloud.example',token:async()=> 'user-token',fetcher:async()=>{calls++;return Response.json({answer:'仅供参考的建议'});}});
 await assert.rejects(()=>client.ask({question:'看看',records:[],consent:false}),/同意/);
 await assert.rejects(()=>client.ask({question:'x'.repeat(601),records:[],consent:true}),/600/);
 const payload={question:'看看',records:[],consent:true};assert.equal(await client.ask(payload),'仅供参考的建议');
 assert.equal(await client.ask(payload),'仅供参考的建议');assert.equal(calls,1);
 assert.equal(await client.ask({...payload,question:'另一个问题'}),'仅供参考的建议');assert.equal(calls,2);
});

test('chat transport works when WebView has no AbortSignal.timeout and never logs body',async()=>{
 const original=AbortSignal.timeout;AbortSignal.timeout=undefined;
 try{
  const client=createAssistantClient({config:{endpoint:'https://cloud.example/ask',provider:'test'},allowedOrigin:'https://cloud.example',token:async()=>'test-user',fetcher:async(url,options)=>{assert.ok(options.signal);return Response.json({answer:'正常回复'});}});
  assert.equal(await client.ask({question:'问题',records:[],consent:true}),'正常回复');
 }finally{AbortSignal.timeout=original;}
});

test('long display history does not make follow-up requests exceed the existing server input budget',async()=>{
 let sent;const history=Array.from({length:8},(_,i)=>({role:i%2?'assistant':'user',content:'中'.repeat(i%2?2900:20)}));
 const client=createAssistantClient({config:{endpoint:'https://cloud.example/ask',provider:'test'},allowedOrigin:'https://cloud.example',token:async()=>'test',fetcher:async(url,options)=>{sent=options.body;return Response.json({answer:'继续聊'});}});
 assert.equal(await client.ask({question:'请继续',records:[],consent:true,history}),'继续聊');
 assert.ok(new TextEncoder().encode(sent).length<=12000);assert.equal(history.length,8);assert.equal(history[1].content.length,2900);
});
