import {CLOUDBASE} from './cloudbase-config.mjs';
import {createCloudbaseAuth,localCloudSpace} from './cloudbase-auth.mjs';
import {createAuthVault} from './auth-vault.mjs';
import {spaceId,databaseName} from './space.mjs';
import {esc} from './ui.mjs';
import * as db from './db.mjs';

/**
 * Account gate for a private, local-first journal.
 * Login exists only to isolate this device's data space and to authorize the
 * optional AI assistant and beta counters. No records ever leave the device.
 */
export function createSocial({toast,confirm,redraw,isBusy=()=>false}){
  const auth=createCloudbaseAuth({config:CLOUDBASE,vault:createAuthVault()});
  let restoring=true,busy=false,message='',email='',challenge=false,editingName=false,nicknameDraft='',restoreFlight,accessVerified=false;
  const localFirst=()=>{try{return localStorage.getItem('shiri-local-first')==='1';}catch{return false;}};
  // Local-first: a device without a verified cloud session can still keep a
  // private journal. Cloud login only guards the AI and beta counters.
  const canUseLocal=()=>accessVerified&&(
    (!!auth.localSession&&localCloudSpace(auth.localSession.user.id)===spaceId())||
    (localFirst()&&spaceId()==='guest'&&!auth.localSession)
  );
  const loginHeading='<div class="page-heading"><div><div class="eyebrow">拾日 · 私人生活日志</div><h1>日子先记在这里。</h1><p>照片、日记和复盘只存在这台手机。需要 AI 帮忙或跨设备找回空间时，再登录账号。</p></div></div>';
  const localStartPanel=()=>`<section class="panel settings-section local-start"><h2>只在这台手机上记录</h2><p class="small muted">不用邮箱，也不用联网。记录存在本机，随时可以在设置里导出备份。</p><button class="button primary" data-cloud-auth="local-start">直接开始 →</button></section>`;
  function loginPanelHtml(){
    const later=accountPanel().replace(loginHeading,'').replace(heading,'');
    return loginHeading+localStartPanel()+`<details class="panel settings-section later-login"><summary>以后需要 AI 帮忙，再登录</summary>${later}</details>`;
  }
  const heading='<div class="page-heading"><div><div class="eyebrow">CLOSE, AT YOUR PACE</div><h1>账号与隐私</h1></div></div>';
  const privacy='<div class="notice">拾日不上传你的照片、日记或复盘。账号只用于区分本机数据空间，以及在你明确同意后启用 AI 问答。没有好友、没有关注、没有分享。</div>';
  function accountPanel(){
    if(!auth.configured)return heading+'<section class="panel settings-section"><h2>CloudBase 连接尚未配置</h2><p>需要 shiri-dev 的实际环境 ID 和 Publishable Key。应用不会使用模拟账号冒充登录成功。</p><p>连接恢复并登录后即可使用 AI，本地记录仍保留。</p></section>'+privacy;
    if(restoring)return heading+'<section class="panel settings-section"><p role="status">正在恢复你的本机记录权限…</p></section>'+privacy;
    if(auth.offline)return heading+`<section class="panel settings-section"><h2>${esc(auth.localSession.user.nickname)}</h2><p role="status">离线记录模式：你已登录过此账号。本机记录可继续使用，联网后即可恢复 AI 功能。</p><div class="settings-buttons"><button class="button" data-cloud-auth="restore">联网恢复登录</button><button class="button" data-cloud-auth="logout">退出登录</button></div><p class="muted">${esc(message)}</p></section>`+privacy;
    if(auth.session)return heading+`<details class="panel settings-section account-details" ${editingName?'open':''}><summary>${esc(auth.session.user.nickname)} · 账号与昵称</summary><div class="settings-buttons"><button class="button ghost" data-cloud-auth="edit-name">修改昵称</button></div>${editingName?`<form data-cloud-form="nickname"><label class="field">显示昵称<input name="nickname" value="${esc(nicknameDraft)}" required maxlength="96" autocomplete="nickname" aria-describedby="nickname-help"></label><p id="nickname-help" class="small muted">2–48 个字，支持中文。</p><div class="settings-buttons"><button class="button primary" ${busy?'disabled':''}>保存昵称</button><button type="button" class="button ghost" data-cloud-auth="cancel-name">取消</button></div></form>`:''}<p>邮箱：${esc(auth.session.user.email)}</p><p>账号 ID（固定）：<strong>${esc(auth.session.user.id)}</strong></p><p class="small muted">昵称仅你自己可见，改昵称不会改变账号 ID，也不会移动或删除本地日记。</p><div class="settings-buttons"><button class="button" data-cloud-auth="copy">复制 ID</button><button class="button" data-cloud-auth="refresh">刷新会话</button><button class="button" data-cloud-auth="logout">退出登录</button></div><p role="status" class="muted">${esc(message||'已通过 CloudBase 验证。你的本机记录保持私密。')}</p></details>`;
    return heading+`<section class="panel settings-section"><h2>邮箱验证码登录 / 注册</h2><form data-cloud-form="send"><label class="field">邮箱<input type="email" name="email" maxlength="254" required autocomplete="email" value="${esc(email)}" ${challenge?'readonly':''}></label><button class="button" ${busy?'disabled':''}>发送验证码</button>${challenge?'<button type="button" class="button ghost" data-cloud-auth="change">更换邮箱</button>':''}</form>${challenge?'<form data-cloud-form="verify"><label class="field">邮箱验证码<input name="code" required inputmode="numeric" pattern="[0-9]{4,8}" minlength="4" maxlength="8" autocomplete="one-time-code"></label><button class="button primary">验证并登录</button></form>':''}<p class="small muted">验证码由腾讯云发送。新邮箱经验证后注册；已有邮箱登录原账号。不设置拾日独立密码。</p><p class="muted" role="status">${esc(message)}</p><button class="button ghost" data-cloud-auth="restore">重试恢复登录</button></section>`+privacy;
  }
  function panel(){return accountPanel();}
  async function stopCollection(){
    if(isBusy())throw Error('照片正在处理，请完成后再切换账号');
    await window.shiriNative?.photos?.configure({enabled:false,time:'22:00'});
  }
  async function enter(session){
    const owner=localCloudSpace(session.user.id);
    if(owner===spaceId())return;
    await stopCollection();
    // Records written before login live in the guest database. Copy them into
    // the account space first, otherwise switching owner hides them silently.
    if(spaceId()==='guest'){
      try{await db.migrateSpace(databaseName({getItem:()=>owner}));}
      catch(error){throw Error('未能把本机记录迁入账号空间：'+error.message+'。记录仍留在本机，请稍后重试或先导出备份。');}
    }
    localStorage.setItem('shiri-space-owner',owner);location.reload();
  }
  function restore(){
    if(restoreFlight)return restoreFlight;
    restoreFlight=(async()=>{
      restoring=true;redraw();
      try{const session=await auth.restore({allowOffline:true});accessVerified=true;if(session)await enter(session);message=auth.offline?'已恢复本机记录权限；联网后再验证。':session?'已恢复并验证云端会话。':'本机空间已就绪；尚未登录邮箱账号。';}
      catch(error){accessVerified=true;message=error.message;}
      finally{restoring=false;redraw();}
    })().finally(()=>{restoreFlight=null;});
    return restoreFlight;
  }
  document.addEventListener('submit',async event=>{
    const form=event.target.closest('[data-cloud-form]');if(!form)return;event.preventDefault();if(busy)return;
    busy=true;const values=Object.fromEntries(new FormData(form));
    try{
      if(form.dataset.cloudForm==='nickname'){nicknameDraft=values.nickname;await auth.updateNickname(nicknameDraft);editingName=false;message='昵称已保存。';toast(message);}
      else if(isBusy())throw Error('照片正在处理，请完成后再登录');
      else if(form.dataset.cloudForm==='send'){
        const sent = await auth.sendCode(values.email);
        email = sent.email;
        challenge=true;message='验证码已发送，请在邮箱中查看；不要把验证码发在聊天里。';
      }
      else{const session=await auth.verifyCode(values.code.trim());accessVerified=true;message='CloudBase 已验证登录。';await enter(session);}
    }catch(error){message=error.message;toast(message);}finally{busy=false;redraw();}
  });
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-cloud-auth]');if(!button)return;event.preventDefault();if(busy)return;
    busy=true;button.disabled=true;
    try{
      const action=button.dataset.cloudAuth;
      if(action==='local-start'){
        localStorage.setItem('shiri-local-first','1');
        message='已进入本机空间。';
      }
      if(action==='edit-name'){editingName=true;nicknameDraft=auth.session.user.nickname;}
      if(action==='cancel-name'){editingName=false;nicknameDraft='';}
      if(action==='change'){challenge=false;message='重新发送需等待一分钟。';}
      if(action==='copy'){await navigator.clipboard.writeText(auth.session.user.id);toast('已复制 CloudBase 用户 ID');}
      if(action==='refresh'){await auth.refresh();await restore();}
      if(action==='restore')await restore();
      if(action==='logout'){
        await stopCollection();
        try{await auth.logout();}catch(error){
          if(!await confirm('离线退出本机',error.message+'。当前无法撤销云端会话，是否仅清除本机凭据？本地照片和日记保留。'))return;
          await auth.logout({localOnly:true});
        }
        localStorage.removeItem('shiri-space-owner');location.reload();
      }
    }catch(error){message=error.message;toast(message);}finally{busy=false;button.disabled=false;redraw();}
  });
  // Analytics must never require or trigger a login. A missing session is a normal
  // local-first state: return null, keep counters on the device, retry after sign-in.
  return {panel,assistantToken:()=>{if(!auth.session)throw Error('请联网恢复登录后再使用 AI');return auth.accessToken();},analyticsToken:()=>auth.session?auth.accessToken():null,get analyticsAvailable(){return !!auth.session;},get canUseLocal(){return canUseLocal();},loginPanel:loginPanelHtml,start:async()=>{
    await restore();
    window.addEventListener('online',async()=>{await restore();});
    document.addEventListener('visibilitychange',async()=>{if(!document.hidden&&auth.localSession)await restore();redraw();});
  }};
}
