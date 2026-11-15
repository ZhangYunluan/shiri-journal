import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantPanel} from '../src/views.mjs';
import {localDate} from '../src/core.mjs';
const state={assistantOpen:true,assistantReady:true,assistantConsent:false,assistantIncludeRecords:true,assistantPlusOpen:false,data:{records:[],categories:[]},assistantHistory:[{role:'user',content:'我的问题'},{role:'assistant',content:'服务返回的回答'}]};
test('conversation appears before composer, without a hidden transcript or duplicate answer',()=>{
 const html=assistantPanel({...state,assistantAnswer:'服务返回的回答'});
 assert.ok(html.indexOf('chat-messages')<html.indexOf('name="question"'));
 assert.equal(html.split('服务返回的回答').length-1,1);
 assert.match(html,/data-action="assistant-plus"/);
 assert.match(html,/data-action="assistant-consent"/);
 assert.doesNotMatch(html,/class="chat-context"|data-assistant-record/);
 assert.doesNotMatch(html,/<summary>本次对话/);
});
test('consent collapses to one revoke line and the plus panel holds the settings',()=>{
 const html=assistantPanel({...state,assistantConsent:true,assistantPlusOpen:true});
 assert.doesNotMatch(html,/data-action="assistant-consent"/);
 assert.match(html,/data-action="assistant-consent-revoke"/);
 assert.match(html,/已授权本次数据处理/);
 assert.match(html,/data-assistant-include/);
 assert.match(html,/name="goals"/);
 assert.match(html,/数据处理说明/);
});
test('saved moments are attached automatically, with no manual selection list',()=>{
 const today=localDate();
 const records=[{id:'a',date:today,time:'18:00',kind:'moment',status:'confirmed',excluded:false,title:'河边散步',note:'风有点凉',categoryId:'daily'}];
 const html=assistantPanel({...state,assistantPlusOpen:true,data:{records,categories:[]}});
 assert.match(html,/已参考最近 1 条片刻/);
 assert.match(html,/河边散步/);
 assert.doesNotMatch(html,/data-assistant-record/);
});
test('unconfigured service is explicit and message content is escaped',()=>{
 const html=assistantPanel({...state,assistantReady:false,assistantHistory:[{role:'user',content:'<img src=x onerror=alert(1)>'}]});
 assert.match(html,/服务未接通/);assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img src=x/);
});
