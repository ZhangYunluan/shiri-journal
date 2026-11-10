'use strict';
// Read-only aggregation for the project owner. Event-function, invoked from the
// CloudBase console ("云函数测试") or the CLI. Never exposed over HTTP, never
// called by the app. Reads only the metrics_counts collection written by
// shiri-telemetry; contains no user identifiers and no record content.
const EVENT_WINDOW_DAYS=7;
const COUNT_EVENTS=['first_save','subsequent_save','report_view','friend_view','sync_error','app_open','auth_set'];

function dayString(offsetDays,now=Date.now()){
  return new Date(now-offsetDays*86400000).toISOString().slice(0,10);
}

async function loadRows(db,command,days){
  const rows=[];
  let skip=0;
  for(;;){
    const page=await db.collection('metrics_counts').where({d:command.in(days)}).skip(skip).limit(1000).get();
    rows=rows.concat(page.data);
    if(page.data.length<1000)return rows;
    skip+=1000;
  }
}

function aggregate(rows,days){
  const activeDaysByUser={};
  const usersByEvent={};
  for(const row of rows){
    if(!COUNT_EVENTS.includes(row.n))continue;
    if(row.n==='app_open'){
      (activeDaysByUser[row.h]??=new Set()).add(row.d);
    }
    (usersByEvent[row.n]??=new Set()).add(row.h);
  }
  const activeUsers=Object.keys(activeDaysByUser);
  const usersWith3Days=activeUsers.filter(user=>activeDaysByUser[user].size>=3).length;
  const savers=new Set([...(usersByEvent.first_save||[]),...(usersByEvent.subsequent_save||[])]).size;
  return {
    window:days,
    wau:activeUsers.length,
    wau3:usersWith3Days,
    h1_wau3Rate:activeUsers.length?+(usersWith3Days/activeUsers.length*100).toFixed(1):null,
    savers,
    reporters:(usersByEvent.report_view||new Set()).size,
    friendViewers:(usersByEvent.friend_view||new Set()).size,
    authSetters:(usersByEvent.auth_set||new Set()).size,
    syncErrorUsers:(usersByEvent.sync_error||new Set()).size,
  };
}

async function createStatsHandler({env=process.env.SHIRI_ENV_ID,now=Date.now}={}){
  const CloudBase=require('@cloudbase/node-sdk');
  const app=CloudBase.init({env});
  const db=app.database();
  const command=db.command;
  const days=[];
  for(let i=0;i<EVENT_WINDOW_DAYS;i++)days.push(dayString(i,now()));
  const rows=await loadRows(db,command,days);
  const result=aggregate(rows,days);
  result.note='H1 = h1_wau3Rate（近7日 app_open 天数≥3 的账号占比，按哈希去重，不可反查）。分母是活跃账号，与看板 A/B 分层口径不同，抄数时标注数据来源。';
  result.generatedAt=new Date(now()).toISOString();
  return result;
}

async function main(){
  return createStatsHandler();
}

module.exports={main,aggregate,dayString,EVENT_WINDOW_DAYS};

if(require.main===module){
  main().then(result=>{console.log(JSON.stringify(result,null,2));}).catch(err=>{console.error(err.message);process.exitCode=1;});
}
