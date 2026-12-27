/*!
 * 语文小书房 · 班级云同步（跨浏览器 / 跨电脑）
 * - 只负责和云端键值存储通信，界面逻辑在 app.js。
 * - 班级码既是“房间号”也是加密密钥来源：云端只存密文，不知道班级码无法读取。
 * - 兼容旧版明文键（yw_<房间> / yw_<房间>_s_<学号>），首次成功写入后自动迁移删除旧键。
 */
window.YWCloud=(function(){
  'use strict';
  /* 默认公共云端（零配置试用）。可在老师端“高级：使用自己的云端存储”里换成自建/自己的存储，
     也可在部署时改 window.YW_CLOUD_BASE（见 README 与 server.js）。接口兼容 kvdb 风格：GET 根路径列键、GET/PUT/DELETE 键。 */
  const DEFAULT_BASE='https://kvdb.io/F2rfsR44EZJAuJBbXwJyNf/';
  const SK='yw_sync';
  const SALT='yw-xiaoshufang-v2-2026';
  const ITER=120000;

  function state(){
    try{return JSON.parse(localStorage.getItem(SK)||'{}')||{};}catch(e){return {};}
  }
  function setState(p){
    const s=Object.assign({},state(),p||{});
    try{localStorage.setItem(SK,JSON.stringify(s));}catch(e){}
    return s;
  }
  /* 校验并规整云端地址：只允许 https，或本机调试用的 http://localhost / 127.0.0.1；非法返回空串 */
  function normBase(v){
    let s=String(v||'').trim();
    if(!s)return '';
    if(!/^https:\/\//i.test(s)&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(s))return '';
    try{const u=new URL(s);if(!u.hostname)return '';}catch(e){return '';}
    return s.endsWith('/')?s:s+'/';
  }
  function base(){
    const own=normBase(state().base)||normBase(typeof window!=='undefined'&&window.YW_CLOUD_BASE);
    return own||DEFAULT_BASE;
  }
  function isOn(){
    const s=state();
    return !!(s.room&&s.auto);
  }
  function normRoom(v){
    return String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
  }

  /* ---------- 编码 / 哈希 / 加密 ---------- */
  const te=new TextEncoder(), td=new TextDecoder();
  function bytesToB64(u8){
    let bin='';const CH=0x8000;
    for(let i=0;i<u8.length;i+=CH)bin+=String.fromCharCode.apply(null,u8.subarray(i,i+CH));
    return btoa(bin);
  }
  function b64ToBytes(b64){
    const bin=atob(String(b64||''));const u8=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
    return u8;
  }
  async function shaHex(str){
    const buf=await crypto.subtle.digest('SHA-256',te.encode(str));
    return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
  }
  let keyCache={};
  async function deriveKey(room){
    if(keyCache[room])return keyCache[room];
    const base=await crypto.subtle.importKey('raw',te.encode(room),'PBKDF2',false,['deriveKey']);
    const key=await crypto.subtle.deriveKey(
      {name:'PBKDF2',salt:te.encode(SALT),iterations:ITER,hash:'SHA-256'},
      base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    keyCache[room]=key;
    return key;
  }
  async function gzipBytes(bytes){
    if(typeof CompressionStream==='undefined')return null;
    try{
      const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }catch(e){return null;}
  }
  async function gunzipBytes(bytes){
    if(typeof DecompressionStream==='undefined')return bytes;
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  /* 返回可直接 PUT 的字符串：{v:2,z,iv,d}；极端环境不支持 subtle 时降级为 v:1 编码 */
  async function encrypt(room,obj){
    const json=JSON.stringify(obj);
    if(!(crypto&&crypto.subtle)){
      return JSON.stringify({v:1,z:0,iv:'',d:bytesToB64(te.encode(json))});
    }
    let payload=te.encode(json),z=0;
    const gz=await gzipBytes(payload);
    if(gz&&gz.length<payload.length){payload=gz;z=1;}
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const ct=await crypto.subtle.encrypt(
      {name:'AES-GCM',iv,additionalData:te.encode('yw2:'+room)},
      await deriveKey(room),payload);
    return JSON.stringify({v:2,z,iv:bytesToB64(iv),d:bytesToB64(new Uint8Array(ct))});
  }
  async function decrypt(room,text){
    let env;
    try{env=JSON.parse(text);}catch(e){return null;}
    if(!env||typeof env!=='object')return null;
    if(env.v===1){ // 降级编码（非加密）
      try{return JSON.parse(td.decode(b64ToBytes(env.d)));}catch(e){return null;}
    }
    if(env.v!==2||!env.d||!env.iv)return null;
    const plain=await crypto.subtle.decrypt(
      {name:'AES-GCM',iv:b64ToBytes(env.iv),additionalData:te.encode('yw2:'+room)},
      await deriveKey(room),b64ToBytes(env.d));
    let bytes=new Uint8Array(plain);
    if(env.z)bytes=await gunzipBytes(bytes);
    return JSON.parse(td.decode(bytes));
  }

  /* 键名不直接暴露班级码：yw2_<房间哈希32> [_<学号哈希32>] */
  async function names(room,sid){
    const rh=(await shaHex('room:'+room)).slice(0,32);
    const cKey='yw2_'+rh;
    const sKey=sid?cKey+'_'+(await shaHex('sid:'+sid)).slice(0,32):'';
    return {rh,cKey,sKey,ping:cKey+'_ping',
      oldC:'yw_'+room, oldPre:'yw_'+room+'_s_', oldS:sid?'yw_'+room+'_s_'+sid:''};
  }

  /* ---------- HTTP：超时 + 失败重试 ---------- */
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  async function raw(method,url,body,ms){
    let lastErr=null;
    for(let attempt=0;attempt<3;attempt++){
      const ctl=typeof AbortController!=='undefined'?new AbortController():null;
      const timer=setTimeout(()=>{if(ctl)ctl.abort();},ms||10000);
      try{
        const opt={method,cache:'no-store',signal:ctl?ctl.signal:undefined};
        if(method!=='GET'&&method!=='DELETE'){
          opt.headers={'Content-Type':'text/plain'};
          opt.body=(typeof body==='string')?body:JSON.stringify(body);
        }
        const r=await fetch(url,opt);
        const txt=await r.text();
        if((r.status===429||r.status>=500)&&attempt<2){clearTimeout(timer);await wait(600*(attempt+1));continue;}
        return {ok:r.ok,status:r.status,text:txt};
      }catch(e){
        lastErr=e;clearTimeout(timer);
        if(attempt<2){await wait(600*(attempt+1));continue;}
        throw new Error(e&&e.name==='AbortError'?'连接云端超时，请检查网络后重试':'网络连接失败，请稍后重试');
      }finally{clearTimeout(timer);}
    }
    throw lastErr||new Error('网络错误');
  }
  async function shaOf(obj){return shaHex(JSON.stringify(obj||null));}

  /* ---------- 业务接口 ---------- */

  /* 老师读取班级数据；新键没有时回退旧版明文键 */
  async function pullClass(room){
    room=normRoom(room);if(!room)return null;
    const n=await names(room);
    const r=await raw('GET',base()+n.cKey+'?_='+Date.now());
    if(r.status===404){
      const old=await raw('GET',base()+n.oldC+'?_='+Date.now());
      if(old.status===404)return null;
      if(!old.ok)throw new Error('云端读取失败 HTTP '+old.status);
      try{return JSON.parse(old.text);}catch(e){return null;}
    }
    if(!r.ok)throw new Error('云端读取失败 HTTP '+r.status);
    try{return await decrypt(room,r.text);}
    catch(e){throw new Error('班级码不正确，或云端数据无法解密');}
  }

  /* 老师上传整份班级数据；内容没变化且非强制时跳过写入 */
  async function pushClass(room,doc,opts){
    room=normRoom(room);if(!room)throw new Error('没有班级码');
    opts=opts||{};
    const payload=Object.assign({},doc);
    const hash=await shaOf(payload);
    const s=state();
    if(!opts.force&&s.room===room&&s.hashClass===hash)return {skipped:true};
    payload.at=Date.now();
    const n=await names(room);
    const body=await encrypt(room,payload);
    const r=await raw('PUT',base()+n.cKey,body);
    if(!r.ok)throw new Error('云端保存失败 HTTP '+r.status);
    setState({room,lastPush:Date.now(),lastErr:'',hashClass:hash});
    /* 迁移成功后删除旧版明文班级键（失败不影响使用） */
    raw('DELETE',base()+n.oldC,null,6000).catch(()=>{});
    return {skipped:false};
  }

  /* 学生上报个人记录；每名学生一个独立键 */
  async function pushStudent(room,sid,rec,opts){
    room=normRoom(room);if(!room||!sid)throw new Error('没有班级码');
    opts=opts||{};
    const payload=Object.assign({},rec,{sid});
    const hash=await shaOf(payload);
    const s=state();
    if(!opts.force&&s.room===room&&s.sid===sid&&s.hashStu===hash)return {skipped:true};
    payload.at=Date.now();
    const n=await names(room,sid);
    const body=await encrypt(room,payload);
    const r=await raw('PUT',base()+n.sKey,body);
    if(!r.ok)throw new Error('上报失败 HTTP '+r.status);
    setState({room,sid,lastPush:Date.now(),lastErr:'',hashStu:hash});
    raw('DELETE',base()+n.oldS,null,6000).catch(()=>{});
    return {skipped:false};
  }

  /* 老师列出全班学生：扫描新版哈希前缀 + 旧版明文前缀 */
  async function listStudents(room){
    room=normRoom(room);if(!room)return [];
    const n=await names(room);
    const r=await raw('GET',base()+'?_='+Date.now());
    if(!r.ok)throw new Error('云端读取失败 HTTP '+r.status);
    const all=r.text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    const newPre=n.cKey+'_';
    const keys=all.filter(k=>k.indexOf(newPre)===0&&k!==n.ping);
    const oldKeys=all.filter(k=>k.indexOf(n.oldPre)===0);
    const out=[];
    for(const k of keys){
      try{
        const g=await raw('GET',base()+k+'?_='+Date.now());
        if(g.ok&&g.text){const o=await decrypt(room,g.text);if(o&&o.sid)out.push(o);}
      }catch(e){/* 单个学生键损坏不影响全班列表 */}
    }
    for(const k of oldKeys){
      try{
        const g=await raw('GET',base()+k+'?_='+Date.now());
        if(g.ok&&g.text){const o=JSON.parse(g.text);if(o&&o.sid)out.push(o);}
      }catch(e){}
    }
    /* 同一学生新旧两键都存在时，按 at 去重保留最新 */
    const bySid=new Map();
    for(const o of out){
      const old=bySid.get(o.sid);
      if(!old||(o.at||0)>=(old.at||0))bySid.set(o.sid,o);
    }
    return [...bySid.values()].sort((a,b)=>(b.at||0)-(a.at||0));
  }

  /* 学生删除自己的云端记录 */
  async function deleteStudent(room,sid){
    room=normRoom(room);if(!room||!sid)return false;
    const n=await names(room,sid);
    await raw('DELETE',base()+n.sKey,null,7000).catch(()=>{});
    await raw('DELETE',base()+n.oldS,null,7000).catch(()=>{});
    /* 一并删除该学生的录音分片 */
    try{
      const pre=n.cKey+'_a_'+(await shaHex('sid:'+sid)).slice(0,32)+'_';
      const r=await raw('GET',base()+'?_='+Date.now());
      if(r.ok){
        const keys=r.text.split(/\r?\n/).map(s=>s.trim()).filter(k=>k.indexOf(pre)===0);
        for(const k of keys){await raw('DELETE',base()+k,null,6000).catch(()=>{});}
      }
    }catch(e){}
    return true;
  }

  /* ---------- 背诵录音：分片加密上传（实测单值上限约 1MB） ---------- */
  const AUDIO_CHUNK=480000;            /* 单分片 base64 字符数，留足余量 */
  async function audioBase(room,sid,recId){
    return (await names(room,sid)).cKey+'_a_'+(await shaHex('sid:'+sid)).slice(0,32)+'_'+recId;
  }
  /* b64 为纯 base64（不含 data: 前缀）；返回 {parts,type} */
  async function pushAudio(room,sid,recId,b64,mime){
    room=normRoom(room);if(!room||!sid||!recId)throw new Error('缺少参数');
    const ab=await audioBase(room,sid,recId);
    const total=Math.max(1,Math.ceil(b64.length/AUDIO_CHUNK));
    for(let i=0;i<total;i++){
      const part=b64.slice(i*AUDIO_CHUNK,(i+1)*AUDIO_CHUNK);
      const body=await encrypt(room,{i,total,d:part});
      const r=await raw('PUT',base()+ab+'_'+i,body,20000);
      if(!r.ok)throw new Error('录音上传失败 HTTP '+r.status+'（第 '+(i+1)+'/'+total+' 片）');
    }
    await raw('PUT',base()+ab+'_meta',await encrypt(room,{total,type:mime||'audio/webm',size:b64.length,at:Date.now()}),12000);
    return {parts:total,type:mime||'audio/webm'};
  }
  /* 老师取回录音：返回 {type,blob,size} */
  async function pullAudio(room,sid,recId){
    room=normRoom(room);
    const ab=await audioBase(room,sid,recId);
    const m=await raw('GET',base()+ab+'_meta?_='+Date.now(),null,12000);
    if(!m.ok)throw new Error('云端没有这段录音（可能已被清理，或在别的班级码下上传）');
    const meta=await decrypt(room,m.text);
    if(!meta||!meta.total)throw new Error('录音信息损坏');
    let b64='';
    for(let i=0;i<meta.total;i++){
      const g=await raw('GET',base()+ab+'_'+i+'?_='+Date.now(),null,20000);
      if(!g.ok)throw new Error('第 '+(i+1)+' 片读取失败');
      const part=await decrypt(room,g.text);
      if(!part||typeof part.d!=='string')throw new Error('录音分片损坏');
      b64+=part.d;
    }
    const u8=b64ToBytes(b64);
    return {type:meta.type||'audio/webm',blob:new Blob([u8],{type:meta.type||'audio/webm'}),size:u8.length};
  }
  async function deleteAudio(room,sid,recId){
    room=normRoom(room);if(!room||!sid||!recId)return false;
    const ab=await audioBase(room,sid,recId);
    const m=await raw('GET',base()+ab+'_meta?_='+Date.now(),null,10000).catch(()=>null);
    let total=1;
    if(m&&m.ok){try{const meta=await decrypt(room,m.text);if(meta&&meta.total)total=meta.total;}catch(e){}}
    for(let i=0;i<total;i++){await raw('DELETE',base()+ab+'_'+i,null,8000).catch(()=>{});}
    await raw('DELETE',base()+ab+'_meta',null,8000).catch(()=>{});
    return true;
  }

  /* 老师清空整个云端班级（班级键 + 全部学生键 + 录音 + ping + 旧键） */
  async function deleteClass(room){
    room=normRoom(room);if(!room)return 0;
    const n=await names(room);
    const r=await raw('GET',base()+'?_='+Date.now());
    let keys=[];
    if(r.ok){
      keys=r.text.split(/\r?\n/).map(s=>s.trim()).filter(k=>
        k===n.cKey||k===n.ping||k.indexOf(n.cKey+'_')===0||
        k===n.oldC||k.indexOf(n.oldPre)===0);
    }
    if(!keys.includes(n.cKey))keys.push(n.cKey);
    let done=0;
    for(const k of keys){
      try{const d=await raw('DELETE',base()+k,null,7000);if(d.ok||d.status===202||d.status===204)done++;}catch(e){}
    }
    setState({room:'',auto:false,hashClass:'',hashStu:'',removed:[]});
    return done;
  }

  /* 老师端自动清理：删除超过保留期（默认 7 天）没有更新的学生记录，以及已经找不到主人的旧录音分片 */
  async function cleanupCloud(room,cutoff){
    room=normRoom(room);if(!room)return {students:0,audios:0,keys:0};
    cutoff=cutoff||(Date.now()-7*86400000);
    const n=await names(room);
    const r=await raw('GET',base()+'?_='+Date.now());
    if(!r.ok)throw new Error('云端读取失败 HTTP '+r.status);
    const all=r.text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    const stuKeys=all.filter(k=>k.indexOf(n.cKey+'_')===0&&k!==n.ping&&k.indexOf(n.cKey+'_a_')!==0);
    const keptHashes=new Set(),removed=new Set(),orphanHashes=new Set();
    let students=0,keys=0;
    const del=async k=>{
      if(removed.has(k))return;
      removed.add(k);
      try{const d=await raw('DELETE',base()+k,null,7000);if(d.ok||d.status===202||d.status===204)keys++;}catch(e){}
    };
    /* 1. 学生记录：最后上报时间超过保留期 → 学生记录 + 他的全部录音分片一起删除 */
    for(const k of stuKeys){
      let o=null;
      try{
        const g=await raw('GET',base()+k+'?_='+Date.now());
        if(!g.ok||!g.text)continue;
        o=await decrypt(room,g.text);
      }catch(e){continue;}
      if(!o||!o.sid)continue;
      const sidHash=(await shaHex('sid:'+o.sid)).slice(0,32);
      if((o.at||0)<cutoff){
        await del(k);
        const pre=n.cKey+'_a_'+sidHash+'_';
        for(const ak of all.filter(x=>x.indexOf(pre)===0))await del(ak);
        students++;
      }else{
        keptHashes.add(sidHash);
      }
    }
    /* 2. 录音分片：所属学生记录已经不在（手动删除或清理中断残留）→ 一并清掉 */
    const aPre=n.cKey+'_a_';
    for(const k of all){
      if(k.indexOf(aPre)!==0||removed.has(k))continue;
      const h=k.slice(aPre.length,aPre.length+32);
      if(h.length<32||keptHashes.has(h))continue;
      await del(k);
      orphanHashes.add(h);
    }
    return {students,audios:orphanHashes.size,keys,at:Date.now()};
  }

  /* 连通性测试 */
  async function ping(room){
    room=normRoom(room)||'PING';
    const n=await names(room);
    const a=await raw('PUT',base()+n.ping,{t:Date.now()},7000);
    if(!a.ok)throw new Error('HTTP '+a.status);
    raw('DELETE',base()+n.ping,null,7000).catch(()=>{});
    return true;
  }

  return {state,setState,isOn,normRoom,normBase,getBase:base,
    pullClass,pushClass,pushStudent,listStudents,
    deleteStudent,deleteClass,cleanupCloud,ping,pushAudio,pullAudio,deleteAudio};
})();
