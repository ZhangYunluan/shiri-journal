import * as db from './db.mjs';

/** Phase-one safety boundary: previous automatic private upload is retired.
 * Existing local settings/records stay untouched; no photos upload here.
 * Phase three connects explicit confirmed sharing to PG private storage.
 */
export function assertShareable(record){
  if(record?.status!=='confirmed'||record.shareApproved!==true)throw Error('照片必须先确认内容，并逐张明确确认分享');
}
export async function uploadPrivateRecord(record){
  assertShareable(record);throw Error('CloudBase 照片共享阶段尚未完成验收，照片仍保留本机');
}
export function createPrivateCloud({getData,changed,toast,confirm,reviewed=()=>{}}){
  return {
    panel:()=>'<section class="panel settings-section"><h2>只属于你的隐私</h2><p>照片、日记、复盘和所有片刻只保存在这台手机，不会上传到任何服务器，也没有好友或分享。你可以随时在设置里导出完整备份。</p></section>',
    sync:async()=>{},start:async()=>{},remove:async()=>{},clear:async()=>{}
  };
}
