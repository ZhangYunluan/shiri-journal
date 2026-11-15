/** Renders the 0.8.8 chat panel directly, with synthetic records and no cloud login. */
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {assistantPanel} from '../src/views.mjs';
import {localDate,addDays} from '../src/core.mjs';
process.env.PORT='4204';process.env.HOST='127.0.0.1';await import('../preview-server.mjs');
import {launchBrowser} from './browser-test-runtime.mjs';
const origin='http://127.0.0.1:4204',out='releases/ui-0.8.8';
await mkdir(out,{recursive:true});
const today=localDate();
const records=[
 {id:'a',date:today,time:'18:20',kind:'moment',status:'confirmed',excluded:false,title:'河边散步',note:'风有点凉，走了一圈才回来。',categoryId:'daily',mood:4,reflection:'highlight'},
 {id:'b',date:addDays(today,-1),time:'09:10',kind:'moment',status:'confirmed',excluded:false,title:'读完一章书',note:'做了几页笔记。',categoryId:'learning',mood:null,reflection:''},
 {id:'c',date:addDays(today,-2),time:'20:00',kind:'moment',status:'confirmed',excluded:false,title:'和朋友吃饭',note:'聊了很久。',categoryId:'daily',mood:5,reflection:''},
 {id:'private',date:today,time:'21:00',kind:'diary',status:'confirmed',excluded:false,title:'私人日记不该出现',note:'',categoryId:'daily'},
];
const base={assistantOpen:true,assistantReady:true,assistantConsent:false,assistantIncludeRecords:true,assistantPlusOpen:false,assistantBusy:false,assistantQuestion:'',assistantGoals:'',assistantError:'',data:{records,categories:[]},assistantHistory:[]};
const css=await readFile('life.css','utf8');
const html=inner=>`<!doctype html><html lang="zh-CN" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div class="workspace"><main id="main">${inner}</main></div></body></html>`;
const browser=await launchBrowser();
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const show=async(name,state,prepare)=>{
  await page.setContent(html(assistantPanel(state)),{waitUntil:'load'});
  await page.addStyleTag({content:css});
  await page.waitForTimeout(120);
  if(prepare)await prepare();
  assert.equal(await page.locator('[data-action="assistant-plus"]').count(),1,'plus button '+name);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow '+name);
  const area=await page.locator('.chat-messages').boundingBox();
  assert.ok(area.height>=120,'message area keeps its height '+name);
  await page.screenshot({path:out+'/'+name+'.png'});
  return area;
 };
 await show('1-first-visit',base);
 assert.equal(await page.locator('.chat-consent-banner').count(),1);
 assert.equal(await page.locator('.assistant-records, .chat-context').count(),0);
 await show('2-consented',{...base,assistantConsent:true});
 assert.equal(await page.locator('.chat-consent-banner').count(),0);
 assert.equal(await page.locator('[data-action="assistant-consent-revoke"]').count(),1);
 assert.equal(await page.locator('[data-action="assistant-prompt"]').count(),2);
 await show('3-plus-open',{...base,assistantConsent:true,assistantPlusOpen:true},async()=>{await page.locator('.assistant-preview summary').click();});
 assert.match(await page.locator('.chat-scope').innerText(),/已参考最近 3 条片刻/);
 assert.match(await page.locator('.assistant-summary').innerText(),/河边散步/);
 assert.doesNotMatch(await page.locator('.assistant-summary').innerText(),/私人日记不该出现/);
 assert.equal(await page.locator('[data-assistant-include]').isChecked(),true);
 await show('4-conversation',{...base,assistantConsent:true,assistantHistory:[{role:'user',content:'帮我看看这一周'},{role:'assistant',content:'这周你留下了三次片刻：河边散步、读完一章书、和朋友吃饭。想先从哪一件聊起？'}]});
 assert.equal(await page.locator('[data-action="assistant-prompt"]').count(),0);
 assert.equal(await page.locator('.chat-consent-banner').count(),0);
 for(const width of [320,390,430]){
  await page.setViewportSize({width,height:844});await page.waitForTimeout(80);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no overflow at '+width);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS 0.8.8 chat UI: plus entry, one-shot consent, automatic context (private diary excluded), quick prompts, 4 states, 3 widths.');
}finally{await browser.close();}process.exit(0);
