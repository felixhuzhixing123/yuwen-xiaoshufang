/* ============================================================
   语文小书房 app.js  v1.0.0  2026-12-25
   纯前端本地应用：身份流 / 四种题型 / 录音 / 拍照 / PDF / 老师端
   默认老师口令：8888（可在老师设置中修改）
   ============================================================ */
(function(){
'use strict';

/* ===== 1. 工具函数 ===== */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=p=>p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const todayStr=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fmtDate=ts=>{const d=new Date(ts);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const fmtTime=sec=>`${String(Math.floor(sec/60)).padStart(2,'0')}:${String(Math.floor(sec%60)).padStart(2,'0')}`;
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const sample=(a,n)=>shuffle(a).slice(0,Math.min(n,a.length));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const norm=s=>String(s||'').replace(/[\s，。？！、；：“”‘’《》〈〉,.?!;:'"()（）\-—…·]/g,'').toLowerCase();
const debounce=(fn,ms=300)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms);};};
/* 动画工具：系统开启“减弱动态效果”时少动；支持 View Transition 的浏览器页面切换更顺滑 */
function motionReduced(){try{return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){return false;}}
function pageSwap(fn){
  if(!document.startViewTransition||motionReduced()){fn();return;}
  const root=document.documentElement;root.classList.add('vt');
  let t;
  try{t=document.startViewTransition(()=>{fn();});}
  catch(e){root.classList.remove('vt');fn();return;}
  const clean=()=>root.classList.remove('vt');
  if(t&&t.finished&&t.finished.then)t.finished.then(clean,clean);else setTimeout(clean,650);
}
/* 点击涟漪：在落点处扩散一圈淡入淡出的光斑 */
document.addEventListener('pointerdown',e=>{
  if(e.button!==0||motionReduced())return;
  const host=e.target&&e.target.closest&&e.target.closest('.btn,.opt,.icon-btn,.quick,.module-card,.hw-card,.t-nav,.bottomnav button');
  if(!host||host.disabled||host.classList.contains('locked')||host.classList.contains('is-loading'))return;
  const r=host.getBoundingClientRect();
  const size=Math.max(r.width,r.height)*1.7;
  const sp=document.createElement('span');
  sp.className='tap-ripple';
  sp.style.width=sp.style.height=size+'px';
  sp.style.left=(e.clientX-r.left-size/2)+'px';
  sp.style.top=(e.clientY-r.top-size/2)+'px';
  host.appendChild(sp);
  sp.addEventListener('animationend',()=>sp.remove(),{once:true});
  setTimeout(()=>{if(sp.parentNode)sp.remove();},800);
},{passive:true});

function toast(msg,type=''){
  const root=$('#toast-root');const el=document.createElement('div');
  el.className='toast '+type;el.setAttribute('role','status');el.textContent=msg;
  root.appendChild(el);
  setTimeout(()=>{el.classList.add('out');setTimeout(()=>el.remove(),320);},2600);
}
function modal({title='',body='',okText='确定',cancelText='取消',wide=false,hideOk=false,onOk=null}={}){
  return new Promise(resolve=>{
    const root=$('#modal-root');
    root.innerHTML=`<div class="modal-mask">
      <div class="modal-box ${wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <button class="modal-close" aria-label="关闭">${ICONS.x}</button>
        ${title?`<h3>${esc(title)}</h3>`:''}
        <div class="modal-body">${body}</div>
        <div class="row" style="justify-content:flex-end;margin-top:20px;gap:10px">
          ${cancelText?`<button class="btn btn-ghost" data-act="cancel">${esc(cancelText)}</button>`:''}
          ${hideOk?'':`<button class="btn btn-primary" data-act="ok">${esc(okText)}</button>`}
        </div>
      </div></div>`;
    let closed=false;
    const close=v=>{
      if(closed)return;closed=true;
      const mask=root.querySelector('.modal-mask');
      if(mask&&!motionReduced()){mask.classList.add('closing');setTimeout(()=>{root.innerHTML='';resolve(v);},170);}
      else{root.innerHTML='';resolve(v);}
    };
    root.querySelector('.modal-close').onclick=()=>close(null);
    const cancel=root.querySelector('[data-act=cancel]');if(cancel)cancel.onclick=()=>close(null);
    const ok=root.querySelector('[data-act=ok]');
    if(ok)ok.onclick=async()=>{const r=onOk?await onOk(root):true;if(r!==false)close(r===undefined?true:r);};
    root.querySelector('.modal-mask').addEventListener('click',e=>{if(e.target.classList.contains('modal-mask'))close(null);});
    const first=root.querySelector('input,select,textarea,button');if(first)setTimeout(()=>first.focus(),60);
  });
}
async function confirmDialog(title,text,needType=''){
  const body=`<p style="color:var(--ink-2);line-height:1.8">${text}</p>
    ${needType?`<div class="field" style="margin-top:14px"><label>请输入「${needType}」以确认</label>
    <input type="text" id="confirm-input" autocomplete="off"></div>`:''}`;
  return modal({title,body,okText:'确认',okClass:'btn-red',onOk:root=>{
    if(needType){const v=$('#confirm-input',root).value.trim();if(v!==needType){toast('输入内容不一致','bad');return false;}}
    return true;
  }});
}

/* ===== 2. 本地存储 ===== */
const PREFIX='yw_';
const store={
  get(k,def){try{const v=localStorage.getItem(PREFIX+k);return v==null?def:JSON.parse(v);}catch(e){return def;}},
  set(k,v){try{localStorage.setItem(PREFIX+k,JSON.stringify(v));}catch(e){toast('本地存储已满，录音/照片可能过多','bad');}},
  del(k){localStorage.removeItem(PREFIX+k);}
};
const KEYS=['user','settings','attempts','wrong','stars','sessions','recordings','checkins','assignments','announcement','customQ','passlock','reports','lastBackupAt'];
function migrate(){
  if(!store.get('version')){
    const init={settings:{passcode:'8888',theme:'light',soundOn:true,classCode:'1234'},
      attempts:[],wrong:{},stars:0,sessions:[],recordings:[],checkins:{},assignments:[],
      announcement:null,customQ:[],reports:[]};
    Object.entries(init).forEach(([k,v])=>{if(store.get(k)==null)store.set(k,v);});
    store.set('version',1);
  }
}
migrate();
function applyTheme(){document.documentElement.dataset.theme=store.get('settings',{}).theme||'light';}
applyTheme();

/* ===== 3. IndexedDB（录音 / 照片 Blob） ===== */
let _idb=null;
function idb(){
  return new Promise((res,rej)=>{
    if(_idb)return res(_idb);
    const r=indexedDB.open('yw_media',1);
    r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains('blobs'))db.createObjectStore('blobs');};
    r.onsuccess=()=>{_idb=r.result;res(_idb);};
    r.onerror=()=>rej(r.error);
  });
}
async function blobPut(id,blob){const db=await idb();return new Promise((res,rej)=>{const tx=db.transaction('blobs','readwrite');tx.objectStore('blobs').put(blob,id);tx.oncomplete=res;tx.onerror=rej;});}
async function blobGet(id){const db=await idb();return new Promise((res,rej)=>{const rq=db.transaction('blobs').objectStore('blobs').get(id);rq.onsuccess=()=>res(rq.result);rq.onerror=rej;});}
async function blobDel(id){const db=await idb();return new Promise((res,rej)=>{const tx=db.transaction('blobs','readwrite');tx.objectStore('blobs').delete(id);tx.oncomplete=res;tx.onerror=rej;});}
const blobUrlCache={};
async function blobUrl(id){if(blobUrlCache[id])return blobUrlCache[id];const b=await blobGet(id);if(!b)return '';const u=URL.createObjectURL(b);blobUrlCache[id]=u;return u;}

/* ===== 4. SVG 图标 ===== */
const ICONS={
  home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
  book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  mic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4M8 21h8"/></svg>',
  camera:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  star:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/></svg>',
  chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/></svg>',
  users:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  download:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/></svg>',
  upload:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/></svg>',
  lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  refresh:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
  stop:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>',
  award:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.5 13 17 22l-5-3-5 3 1.5-9"/></svg>',
  logout:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/></svg>',
  menu:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  book2:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
  target:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>',
  send:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/></svg>',
  folder:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/></svg>'
};
const AVATAR_COLORS=['#14B8A6','#E4572E','#F2B544','#6366f1','#ec4899','#22C55E','#0ea5e9','#f97316'];
function avatarSVG(i){
  const c=AVATAR_COLORS[i%8];const acc=['cat','bunny','cap','leaf','star','none','glasses','bow'][i%8];
  let extra='';
  if(acc==='cat')extra=`<path d="M30 26l6-12 8 9zM70 26l-6-12-8 9z" fill="${c}"/>`;
  if(acc==='bunny')extra=`<ellipse cx="38" cy="16" rx="5" ry="13" fill="${c}"/><ellipse cx="62" cy="16" rx="5" ry="13" fill="${c}"/>`;
  if(acc==='cap')extra=`<path d="M28 34a22 16 0 0 1 64 0z" fill="${c}"/><rect x="26" y="32" width="68" height="7" rx="3.5" fill="${c}"/>`;
  if(acc==='leaf')extra=`<path d="M50 14c8-10 20-8 22-6-2 10-12 14-22 6z" fill="#22C55E"/>`;
  if(acc==='star')extra=`<path d="M50 8l3 7 7 .8-5.3 4.7 1.5 7L50 24l-6.2 3.5 1.5-7L40 15.8l7-.8z" fill="#F2B544"/>`;
  if(acc==='glasses')extra=`<circle cx="40" cy="52" r="8" fill="none" stroke="#1E3A5F" stroke-width="3"/><circle cx="60" cy="52" r="8" fill="none" stroke="#1E3A5F" stroke-width="3"/><path d="M48 52h4" stroke="#1E3A5F" stroke-width="3"/>`;
  if(acc==='bow')extra=`<path d="M50 20 34 12v16zM50 20l16-8v16z" fill="#ec4899"/><circle cx="50" cy="20" r="4" fill="#db2777"/>`;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="50" r="48" fill="${c}" opacity=".16"/>
    ${extra}
    <circle cx="50" cy="54" r="26" fill="#ffd9b3"/>
    <circle cx="41" cy="52" r="3" fill="#1E3A5F"/><circle cx="59" cy="52" r="3" fill="#1E3A5F"/>
    <path d="M42 62q8 7 16 0" stroke="#b45309" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="35" cy="59" r="3.4" fill="#fb923c" opacity=".45"/><circle cx="65" cy="59" r="3.4" fill="#fb923c" opacity=".45"/>
  </svg>`;
}

/* ===== 5. 语文内容（古诗原文以统编版为准；不确定的篇目仅保留作者信息） ===== *//* lines: 按短句切分，用于生成默写/连线题 */
const POEMS={
1:[
 {t:'咏鹅',a:'骆宾王',d:'唐',lines:['鹅鹅鹅','曲项向天歌','白毛浮绿水','红掌拨清波']},
 {t:'江南',a:'汉乐府',d:'汉',lines:['江南可采莲','莲叶何田田','鱼戏莲叶间']},
 {t:'画',a:'佚名',d:'唐',lines:['远看山有色','近听水无声','春去花还在','人来鸟不惊']},
 {t:'悯农（其二）',a:'李绅',d:'唐',lines:['锄禾日当午','汗滴禾下土','谁知盘中餐','粒粒皆辛苦']},
 {t:'古朗月行（节选）',a:'李白',d:'唐',lines:['小时不识月','呼作白玉盘','又疑瑶台镜','飞在青云端']},
 {t:'风',a:'李峤',d:'唐',lines:['解落三秋叶','能开二月花','过江千尺浪','入竹万竿斜']}
],
2:[
 {t:'春晓',a:'孟浩然',d:'唐',lines:['春眠不觉晓','处处闻啼鸟','夜来风雨声','花落知多少']},
 {t:'赠汪伦',a:'李白',d:'唐',lines:['李白乘舟将欲行','忽闻岸上踏歌声','桃花潭水深千尺','不及汪伦送我情']},
 {t:'静夜思',a:'李白',d:'唐',lines:['床前明月光','疑是地上霜','举头望明月','低头思故乡']},
 {t:'寻隐者不遇',a:'贾岛',d:'唐',lines:['松下问童子','言师采药去','只在此山中','云深不知处']},
 {t:'池上',a:'白居易',d:'唐',lines:['小娃撑小艇','偷采白莲回','不解藏踪迹','浮萍一道开']},
 {t:'小池',a:'杨万里',d:'宋',lines:['泉眼无声惜细流','树阴照水爱晴柔','小荷才露尖尖角','早有蜻蜓立上头']}
],
3:[
 {t:'梅花',a:'王安石',d:'宋',lines:['墙角数枝梅','凌寒独自开','遥知不是雪','为有暗香来']},
 {t:'小儿垂钓',a:'胡令能',d:'唐',lines:['蓬头稚子学垂纶','侧坐莓苔草映身','路人借问遥招手','怕得鱼惊不应人']},
 {t:'登鹳雀楼',a:'王之涣',d:'唐',lines:['白日依山尽','黄河入海流','欲穷千里目','更上一层楼']},
 {t:'望庐山瀑布',a:'李白',d:'唐',lines:['日照香炉生紫烟','遥看瀑布挂前川','飞流直下三千尺','疑是银河落九天']},
 {t:'江雪',a:'柳宗元',d:'唐',lines:['千山鸟飞绝','万径人踪灭','孤舟蓑笠翁','独钓寒江雪']},
 {t:'夜宿山寺',a:'李白',d:'唐',lines:['危楼高百尺','手可摘星辰','不敢高声语','恐惊天上人']},
 {t:'敕勒歌',a:'北朝民歌',d:'南北朝',lines:['敕勒川阴山下','天似穹庐笼盖四野','天苍苍野茫茫','风吹草低见牛羊']}
],
4:[
 {t:'村居',a:'高鼎',d:'清',lines:['草长莺飞二月天','拂堤杨柳醉春烟','儿童散学归来早','忙趁东风放纸鸢']},
 {t:'咏柳',a:'贺知章',d:'唐',lines:['碧玉妆成一树高','万条垂下绿丝绦','不知细叶谁裁出','二月春风似剪刀']},
 {t:'赋得古原草送别（节选）',a:'白居易',d:'唐',lines:['离离原上草','一岁一枯荣','野火烧不尽','春风吹又生']},
 {t:'晓出净慈寺送林子方',a:'杨万里',d:'宋',lines:['毕竟西湖六月中','风光不与四时同','接天莲叶无穷碧','映日荷花别样红']},
 {t:'绝句',a:'杜甫',d:'唐',lines:['迟日江山丽','春风花草香','泥融飞燕子','沙暖睡鸳鸯']},
 {t:'悯农（其一）',a:'李绅',d:'唐',lines:['春种一粒粟','秋收万颗子','四海无闲田','农夫犹饿死']},
 {t:'舟夜书所见',a:'查慎行',d:'清',lines:['月黑见渔灯','孤光一点萤','微微风簇浪','散作满河星']}
],
5:[
 {t:'山行',a:'杜牧',d:'唐',lines:['远上寒山石径斜','白云生处有人家','停车坐爱枫林晚','霜叶红于二月花']},
 {t:'赠刘景文',a:'苏轼',d:'宋',lines:['荷尽已无擎雨盖','菊残犹有傲霜枝','一年好景君须记','最是橙黄橘绿时']},
 {t:'夜书所见',a:'叶绍翁',d:'宋',lines:['萧萧梧叶送寒声','江上秋风动客情','知有儿童挑促织','夜深篱落一灯明']},
 {t:'望天门山',a:'李白',d:'唐',lines:['天门中断楚江开','碧水东流至此回','两岸青山相对出','孤帆一片日边来']},
 {t:'饮湖上初晴后雨',a:'苏轼',d:'宋',lines:['水光潋滟晴方好','山色空蒙雨亦奇','欲把西湖比西子','淡妆浓抹总相宜']},
 {t:'望洞庭',a:'刘禹锡',d:'唐',lines:['湖光秋月两相和','潭面无风镜未磨','遥望洞庭山水翠','白银盘里一青螺']},
 {t:'早发白帝城',a:'李白',d:'唐',lines:['朝辞白帝彩云间','千里江陵一日还','两岸猿声啼不住','轻舟已过万重山']}
],
6:[
 {t:'惠崇春江晚景',a:'苏轼',d:'宋',lines:['竹外桃花三两枝','春江水暖鸭先知','蒌蒿满地芦芽短','正是河豚欲上时']},
 {t:'三衢道中',a:'曾几',d:'宋',lines:['梅子黄时日日晴','小溪泛尽却山行','绿阴不减来时路','添得黄鹂四五声']},
 {t:'元日',a:'王安石',d:'宋',lines:['爆竹声中一岁除','春风送暖入屠苏','千门万户曈曈日','总把新桃换旧符']},
 {t:'清明',a:'杜牧',d:'唐',lines:['清明时节雨纷纷','路上行人欲断魂','借问酒家何处有','牧童遥指杏花村']},
 {t:'九月九日忆山东兄弟',a:'王维',d:'唐',lines:['独在异乡为异客','每逢佳节倍思亲','遥知兄弟登高处','遍插茱萸少一人']},
 {t:'忆江南',a:'白居易',d:'唐',lines:['江南好风景旧曾谙','日出江花红胜火','春来江水绿如蓝','能不忆江南']}
],
7:[
 {t:'暮江吟',a:'白居易',d:'唐',lines:['一道残阳铺水中','半江瑟瑟半江红','可怜九月初三夜','露似真珠月似弓']},
 {t:'题西林壁',a:'苏轼',d:'宋',lines:['横看成岭侧成峰','远近高低各不同','不识庐山真面目','只缘身在此山中']},
 {t:'雪梅',a:'卢钺',d:'宋',lines:['梅雪争春未肯降','骚人搁笔费评章','梅须逊雪三分白','雪却输梅一段香']},
 {t:'出塞',a:'王昌龄',d:'唐',lines:['秦时明月汉时关','万里长征人未还','但使龙城飞将在','不教胡马度阴山']},
 {t:'凉州词',a:'王翰',d:'唐',lines:['葡萄美酒夜光杯','欲饮琵琶马上催','醉卧沙场君莫笑','古来征战几人回']},
 {t:'夏日绝句',a:'李清照',d:'宋',lines:['生当作人杰','死亦为鬼雄','至今思项羽','不肯过江东']},
 {t:'别董大',a:'高适',d:'唐',lines:['千里黄云白日曛','北风吹雁雪纷纷','莫愁前路无知己','天下谁人不识君']}
],
8:[
 {t:'宿新市徐公店',a:'杨万里',d:'宋',lines:['篱落疏疏一径深','树头新绿未成阴','儿童急走追黄蝶','飞入菜花无处寻']},
 {t:'四时田园杂兴（其二十五）',a:'范成大',d:'宋',lines:['梅子金黄杏子肥','麦花雪白菜花稀','日长篱落无人过','惟有蜻蜓蛱蝶飞']},
 {t:'清平乐·村居',a:'辛弃疾',d:'宋',lines:['茅檐低小溪上青青草','醉里吴音相媚好','大儿锄豆溪东','中儿正织鸡笼','最喜小儿亡赖','溪头卧剥莲蓬']},
 {t:'芙蓉楼送辛渐',a:'王昌龄',d:'唐',lines:['寒雨连江夜入吴','平明送客楚山孤','洛阳亲友如相问','一片冰心在玉壶']},
 {t:'塞下曲',a:'卢纶',d:'唐',lines:['月黑雁飞高','单于夜遁逃','欲将轻骑逐','大雪满弓刀']},
 {t:'墨梅',a:'王冕',d:'元',lines:['我家洗砚池头树','朵朵花开淡墨痕','不要人夸好颜色','只留清气满乾坤']}
],
9:[
 {t:'示儿',a:'陆游',d:'宋',lines:['死去元知万事空','但悲不见九州同','王师北定中原日','家祭无忘告乃翁']},
 {t:'题临安邸',a:'林升',d:'宋',lines:['山外青山楼外楼','西湖歌舞几时休','暖风熏得游人醉','直把杭州作汴州']},
 {t:'己亥杂诗',a:'龚自珍',d:'清',lines:['九州生气恃风雷','万马齐喑究可哀','我劝天公重抖擞','不拘一格降人材']},
 {t:'山居秋暝',a:'王维',d:'唐',lines:['空山新雨后','天气晚来秋','明月松间照','清泉石上流']},
 {t:'枫桥夜泊',a:'张继',d:'唐',lines:['月落乌啼霜满天','江枫渔火对愁眠','姑苏城外寒山寺','夜半钟声到客船']},
 {t:'长相思',a:'纳兰性德',d:'清',lines:['山一程水一程','身向榆关那畔行','夜深千帐灯','风一更雪一更','聒碎乡心梦不成','故园无此声']},
 {t:'蝉',a:'虞世南',d:'唐',lines:['垂緌饮清露','流响出疏桐','居高声自远','非是藉秋风']}
],
10:[
 {t:'四时田园杂兴（其三十一）',a:'范成大',d:'宋',lines:['昼出耘田夜绩麻','村庄儿女各当家','童孙未解供耕织','也傍桑阴学种瓜']},
 {t:'稚子弄冰',a:'杨万里',d:'宋',lines:['稚子金盆脱晓冰','彩丝穿取当银钲','敲成玉磬穿林响','忽作玻璃碎地声']},
 {t:'村晚',a:'雷震',d:'宋',lines:['草满池塘水满陂','山衔落日浸寒漪','牧童归去横牛背','短笛无腔信口吹']},
 {t:'从军行',a:'王昌龄',d:'唐',lines:['青海长云暗雪山','孤城遥望玉门关','黄沙百战穿金甲','不破楼兰终不还']},
 {t:'秋夜将晓出篱门迎凉有感',a:'陆游',d:'宋',lines:['三万里河东入海','五千仞岳上摩天','遗民泪尽胡尘里','南望王师又一年']},
 {t:'闻官军收河南河北',a:'杜甫',d:'唐',lines:['剑外忽传收蓟北','初闻涕泪满衣裳','却看妻子愁何在','漫卷诗书喜欲狂']},
 {t:'游子吟',a:'孟郊',d:'唐',lines:['慈母手中线','游子身上衣','临行密密缝','意恐迟迟归','谁言寸草心','报得三春晖']}
],
11:[
 {t:'宿建德江',a:'孟浩然',d:'唐',lines:['移舟泊烟渚','日暮客愁新','野旷天低树','江清月近人']},
 {t:'六月二十七日望湖楼醉书',a:'苏轼',d:'宋',lines:['黑云翻墨未遮山','白雨跳珠乱入船','卷地风来忽吹散','望湖楼下水如天']},
 {t:'西江月·夜行黄沙道中',a:'辛弃疾',d:'宋',lines:['明月别枝惊鹊','清风半夜鸣蝉','稻花香里说丰年','听取蛙声一片']},
 {t:'浪淘沙（其一）',a:'刘禹锡',d:'唐',lines:['九曲黄河万里沙','浪淘风簸自天涯','如今直上银河去','同到牵牛织女家']},
 {t:'江南春',a:'杜牧',d:'唐',lines:['千里莺啼绿映红','水村山郭酒旗风','南朝四百八十寺','多少楼台烟雨中']},
 {t:'书湖阴先生壁',a:'王安石',d:'宋',lines:['茅檐长扫净无苔','花木成畦手自栽','一水护田将绿绕','两山排闼送青来']}
],
12:[
 {t:'寒食',a:'韩翃',d:'唐',lines:['春城无处不飞花','寒食东风御柳斜','日暮汉宫传蜡烛','轻烟散入五侯家']},
 {t:'十五夜望月',a:'王建',d:'唐',lines:['中庭地白树栖鸦','冷露无声湿桂花','今夜月明人尽望','不知秋思落谁家']},
 {t:'马诗',a:'李贺',d:'唐',lines:['大漠沙如雪','燕山月似钩','何当金络脑','快走踏清秋']},
 {t:'石灰吟',a:'于谦',d:'明',lines:['千锤万凿出深山','烈火焚烧若等闲','粉骨碎身浑不怕','要留清白在人间']},
 {t:'竹石',a:'郑燮',d:'清',lines:['咬定青山不放松','立根原在破岩中','千磨万击还坚劲','任尔东西南北风']},
 {t:'泊船瓜洲',a:'王安石',d:'宋',lines:['京口瓜洲一水间','钟山只隔数重山','春风又绿江南岸','明月何时照我还']},
 {t:'游园不值',a:'叶绍翁',d:'宋',lines:['应怜屐齿印苍苔','小扣柴扉久不开','春色满园关不住','一枝红杏出墙来']}
]
};
/* 上面键 1-12 对应 1上…6下；grade 由 ceil(k/2) 得到，term 由奇偶得到 */
function gradeOfKey(k){return Math.ceil(k/2);}

/* 非古诗模块的精编题（字词 / 课文要点 / 日积月累 / 必背段落） */
const CURATED={
1:[
 {m:'课文要点',type:'single',diff:1,stem:'《小蝌蚪找妈妈》中，小蝌蚪生长变化的顺序是？',
  options:['先长后腿，再长前腿，尾巴变短','先长前腿，再长后腿，尾巴变长','直接变成小鱼','先长出翅膀'],answer:'A',analysis:'小蝌蚪先长后腿，再长前腿，尾巴逐渐变短，最后变成青蛙。',source:'《小蝌蚪找妈妈》'},
 {m:'日积月累',type:'fill',diff:1,stem:'补全名言：“一年之计在于春，一日之计在于＿＿。”',answers:[['晨']],analysis:'出自《增广贤文》，提醒人珍惜春光与早晨的时光。',source:'一年级日积月累'},
 {m:'字词',type:'single',diff:1,stem:'“一片两片三四片”中“片”是量词，下面哪个词里的“片”也是量词？',
  options:['一片树叶','片子','片头','片面'],answer:'A',analysis:'“一片树叶”中的“片”用于薄而成片的东西，是量词。',source:'一年级字词'},
 {m:'必背段落',type:'fill',diff:2,stem:'《江南》：“鱼戏莲叶南，鱼戏莲叶＿＿。”',answers:[['北']],analysis:'东西南北四句反复咏唱，写鱼儿在莲叶间自在游动。',source:'《江南》汉乐府'}
],
2:[
 {m:'字词',type:'single',diff:1,stem:'“粗心”的反义词是？',options:['马虎','细心','大意','着急'],answer:'B',analysis:'粗心指不细心，反义词是细心、仔细。',source:'二年级字词'},
 {m:'课文要点',type:'single',diff:2,stem:'《曹冲称象》中，曹冲称象的办法是用什么替换大象的重量？',
  options:['石头','木头','水','士兵'],answer:'A',analysis:'先赶象上船看水痕，再装石头到同样水痕，称石头就知道象的重量。',source:'《曹冲称象》'},
 {m:'日积月累',type:'fill',diff:1,stem:'补全谚语：“予人玫瑰，手有余＿＿。”',answers:[['香']],analysis:'帮助别人，自己也会收获快乐。',source:'二年级日积月累'},
 {m:'日积月累',type:'fill',diff:2,stem:'“平时肯帮人，急时有人＿＿。”',answers:[['帮']],analysis:'平时乐于助人，自己遇到困难时也会有人帮忙。',source:'二年级日积月累'}
],
3:[
 {m:'课文要点',type:'single',diff:2,stem:'《秋天的雨》一文的线索是？',options:['秋风','秋雨','落叶','菊花'],answer:'B',analysis:'课文以秋雨为线索，写了秋天的颜色、气味和声音。',source:'《秋天的雨》'},
 {m:'字词',type:'single',diff:2,stem:'“放假”中“假”的正确读音是？',options:['jiǎ','jià','jiā','xiá'],answer:'B',analysis:'表示按照规定休息的时间时读 jià，如假期、放假。',source:'三年级多音字'},
 {m:'日积月累',type:'fill',diff:2,stem:'“灯不拨不亮，理不＿＿不明。”',answers:[['辩','辨']],analysis:'道理要经过辩论才能明白；“辩”是言字旁。',source:'三年级日积月累'},
 {m:'课文要点',type:'single',diff:2,stem:'《卖火柴的小女孩》的作者是？',options:['安徒生','格林兄弟','叶圣陶','老舍'],answer:'A',analysis:'这是丹麦作家安徒生的童话。',source:'《卖火柴的小女孩》'}
],
4:[
 {m:'课文要点',type:'single',diff:2,stem:'《爬山虎的脚》的作者是？',options:['老舍','叶圣陶','丰子恺','巴金'],answer:'B',analysis:'作者叶圣陶，文章细致观察了爬山虎脚的位置、形状和爬的过程。',source:'《爬山虎的脚》'},
 {m:'字词',type:'single',diff:1,stem:'“暮色”中的“暮”指的是？',options:['清晨','傍晚','深夜','中午'],answer:'B',analysis:'暮指傍晚、太阳落山的时候。',source:'四年级字词'},
 {m:'日积月累',type:'fill',diff:2,stem:'“尺有所＿＿，寸有所长。”',answers:[['短']],analysis:'比喻人或事物各有长处和短处。',source:'四年级日积月累'},
 {m:'课文要点',type:'single',diff:2,stem:'《普罗米修斯》中，普罗米修斯为人类做了什么？',options:['盗取火种','造房子','治洪水','发明文字'],answer:'A',analysis:'他为人类盗取天火，因此受到宙斯严厉惩罚。',source:'《普罗米修斯》'}
],
5:[
 {m:'课文要点',type:'single',diff:2,stem:'《落花生》一文借花生说明的道理是？',
  options:['花生最好吃','人要做有用的人，不要做只讲体面而对别人没有好处的人','花生比苹果好看','要多种花生'],answer:'B',analysis:'作者许地山借花生朴实有用的特点讲做人的道理。',source:'《落花生》'},
 {m:'字词',type:'single',diff:3,stem:'“间隔”中“间”的正确读音是？',options:['jiān','jiàn','jiǎn','xián'],answer:'B',analysis:'表示隔开、空隙时读 jiàn，如间隔、间断。',source:'五年级多音字'},
 {m:'日积月累',type:'fill',diff:2,stem:'“少年易老学难成，一寸光阴不可＿＿。”',answers:[['轻']],analysis:'出自朱熹《劝学诗》，劝人珍惜年少时光。',source:'五年级日积月累'},
 {m:'课文要点',type:'single',diff:3,stem:'《将相和》中“将”和“相”分别指？',options:['廉颇和蔺相如','蔺相如和廉颇','赵王和秦王','廉颇和赵王'],answer:'A',analysis:'“将”是大将军廉颇，“相”是上卿蔺相如，二人由不和到和好。',source:'《将相和》'}
],
6:[
 {m:'课文要点',type:'fill',diff:3,stem:'老舍《草原》的中心句：“蒙汉情深何忍别，天涯碧草话＿＿。”',answers:[['斜阳']],analysis:'结尾诗句集中表达了蒙汉两族人民的深厚情谊。',source:'《草原》'},
 {m:'字词',type:'single',diff:3,stem:'“咀嚼”的正确读音是？',options:['jǔ jué','zǔ jiáo','jǔ jiáo','zǔ jué'],answer:'A',analysis:'咀嚼读 jǔ jué，比喻对事物反复体会。',source:'六年级字词'},
 {m:'日积月累',type:'fill',diff:3,stem:'“祖宗疆土，当以死守，不可以尺寸与＿＿。”',answers:[['人']],analysis:'出自李纲，表达誓死保卫国土的决心。',source:'六年级日积月累'},
 {m:'课文要点',type:'single',diff:2,stem:'《少年闰土》选自鲁迅的哪部小说？',options:['《呐喊》','《故乡》','《朝花夕拾》','《彷徨》'],answer:'B',analysis:'《少年闰土》节选自鲁迅小说《故乡》。',source:'《少年闰土》'}
]
};

/* ===== 6. 题库生成（古诗元数据 + 诗句自动出题；老师自定义题合并） ===== */
let BANK=null;
function buildBank(){
  const qs=[];let seq=0;
  const add=q=>{
    if(Array.isArray(q.options)&&typeof q.options[0]==='string'){
      q.options=q.options.map((t,i)=>({key:String.fromCharCode(65+i),text:t}));
    }
    q.id=q.id||('g'+q.grade+'-'+q.module.slice(0,1)+'-'+(++seq));q.difficulty=q.difficulty||2;qs.push(q);
  };
  for(let k=1;k<=12;k++){
    const grade=gradeOfKey(k);const list=POEMS[k]||[];
    const dynastyPool=[...new Set(['唐','宋','元','明','清','汉','南北朝',...list.map(p=>p.d)])];
    list.forEach((p,pi)=>{
      /* 作者单选 */
      const authors=[...new Set([p.a,...sample(POEMS[k].filter(x=>x.a!==p.a).map(x=>x.a),3),...sample(Object.values(POEMS).flat().map(x=>x.a),3)])].slice(0,4);
      while(authors.length<4)authors.push(['李白','杜甫','苏轼','王安石'][authors.length]);
      const ai=shuffle(authors);
      add({grade,module:'古诗',type:'single',difficulty:1,
        stem:`《${p.t}》的作者是？`,options:ai.map(x=>({key:String.fromCharCode(65+ai.indexOf(x)),text:x})),
        answer:String.fromCharCode(65+ai.indexOf(p.a)),analysis:`《${p.t}》作者是${p.d}代${p.a}。`,source:`《${p.t}》${p.a}`});
      /* 朝代单选 */
      const ds=shuffle([...new Set([p.d,...sample(dynastyPool.filter(x=>x!==p.d),3)])].slice(0,4));
      add({grade,module:'古诗',type:'single',difficulty:1,
        stem:`《${p.t}》的作者所处朝代是？`,options:ds.map(x=>({key:String.fromCharCode(65+ds.indexOf(x)),text:x})),
        answer:String.fromCharCode(65+ds.indexOf(p.d)),analysis:`${p.a}是${p.d}代诗人。`,source:`《${p.t}》`});
      /* 诗句识别单选 */
      const clauses=(p.lines||[]).filter(x=>x.length>=4);
      if(clauses.length){
        const right=sample(clauses,1)[0];
        const wrongs=sample(Object.entries(POEMS).flatMap(([kk,arr])=>arr.flatMap(x=>(x.lines||[]).filter(l=>l.length>=4&&l!==right&&gradeOfKey(+kk)===grade))),3);
        const opts=shuffle([right,...wrongs]);
        add({grade,module:'古诗',type:'single',difficulty:2,
          stem:`下面哪一句出自《${p.t}》？`,options:opts.map(x=>({key:String.fromCharCode(65+opts.indexOf(x)),text:x})),
          answer:String.fromCharCode(65+opts.indexOf(right)),analysis:`“${right}”出自${p.a}《${p.t}》。`,source:`《${p.t}》`});
        /* 默写填空：以上句接下句 */
        for(let i=1;i<p.lines.length;i++){
          const prev=p.lines[i-1],cur=p.lines[i];
          if(cur.length<3||prev.length<3)continue;
          add({grade,module:'古诗',type:'fill',difficulty:2,
            stem:`《${p.t}》：“${prev}，＿＿。”`,answers:[[cur]],
            analysis:`下句为“${cur}”。`,source:`《${p.t}》${p.a}`});
        }
      }
    });
    /* 连线：诗名—作者（每5首一组） */
    for(let i=0;i<list.length;i+=5){
      const grp=list.slice(i,i+5);if(grp.length<3)continue;
      const right=shuffle(grp.map(p=>p.a));
      add({grade,module:'古诗',type:'match',difficulty:1,
        stem:'把诗名和对应的作者连起来。',
        left:grp.map(p=>p.t),right,
        pairs:grp.map(p=>[grp.indexOf(p),right.indexOf(p.a)]),
        analysis:'连线依据为诗名与作者的对应关系。',source:'古诗作者'});
    }
    /* 连线：上句—下句 */
    const pairs=[];
    list.forEach(p=>{(p.lines||[]).forEach((l,i)=>{if(i<p.lines.length-1&&l.length>=4&&p.lines[i+1].length>=4)pairs.push([l,p.lines[i+1],p.t]);});});
    for(let i=0;i<pairs.length;i+=5){
      const grp=pairs.slice(i,i+5);if(grp.length<3)continue;
      const right=shuffle(grp.map(x=>x[1]));
      add({grade,module:'古诗',type:'match',difficulty:2,
        stem:'把诗句的上句和下句连起来。',
        left:grp.map(x=>x[0]),right,
        pairs:grp.map(x=>[grp.indexOf(x),right.indexOf(x[1])]),
        analysis:'注意诗句的对仗与押韵。',source:'古诗接龙'});
    }
  }
  /* 按整年级生成多选题与精编题（每年级只生成一次） */
  for(let g=1;g<=6;g++){
    const all=[...(POEMS[g*2-1]||[]),...(POEMS[g*2]||[])];
    const optOf=(opts,x)=>String.fromCharCode(65+opts.indexOf(x));
    /* 多选：同一作者的作品 */
    const byAuthor={};
    all.forEach(p=>{(byAuthor[p.a]=byAuthor[p.a]||[]).push(p.t);});
    Object.entries(byAuthor).forEach(([a,titles0])=>{
      const titles=[...new Set(titles0)];
      if(titles.length<2)return;
      const others=sample([...new Set(all.filter(p=>p.a!==a).map(p=>p.t))],3);
      if(others.length<2)return;
      const opts=shuffle([...titles,...others]);
      add({grade:g,module:'古诗',type:'multi',difficulty:2,
        stem:`下面哪些是${a}的作品？（多选）`,
        options:opts.map(x=>({key:optOf(opts,x),text:x})),
        answer:titles.map(t=>optOf(opts,t)),
        analysis:`${a}的作品有${titles.map(t=>'《'+t+'》').join('、')}。`,source:'古诗常识'});
    });
    /* 多选：同一朝代的作品 */
    const byDynasty={};
    all.forEach(p=>{(byDynasty[p.d]=byDynasty[p.d]||[]).push(p.t);});
    Object.entries(byDynasty).forEach(([d,titles0])=>{
      const titles=[...new Set(titles0)];
      if(titles.length<3)return;
      const correct=sample(titles,3);
      const wrong=sample([...new Set(all.filter(p=>p.d!==d).map(p=>p.t))],2);
      if(wrong.length<2)return;
      const opts=shuffle([...correct,...wrong]);
      add({grade:g,module:'古诗',type:'multi',difficulty:2,
        stem:`下面哪些是${d}代的作品？（多选）`,
        options:opts.map(x=>({key:optOf(opts,x),text:x})),
        answer:correct.map(t=>optOf(opts,t)),
        analysis:`${d}代作品包括${correct.map(t=>'《'+t+'》').join('、')}等。`,source:'朝代常识'});
    });
    /* 精编题（CURATED 中用 m 表示模块） */
    (CURATED[g]||[]).forEach(q=>{const {m,...rest}=q;add(Object.assign({grade:g,module:m},rest));});
  }
  /* 老师自定义题 */
  (store.get('customQ',[])||[]).forEach(q=>{if(q&&q.stem)add(Object.assign({source:'老师自定义'},q));});
  const disabled=store.get('disabledQ',[])||[];
  return qs.filter(q=>!disabled.includes(q.id));
}
function bank(){if(!BANK)BANK=buildBank();return BANK;}
function questionsBy(filter={}){
  let qs=bank();
  if(filter.grade)qs=qs.filter(q=>q.grade===filter.grade);
  if(filter.module)qs=qs.filter(q=>q.module===filter.module);
  if(filter.type)qs=qs.filter(q=>q.type===filter.type);
  if(filter.ids)qs=qs.filter(q=>filter.ids.includes(q.id));
  return qs;
}
function bankStats(){
  const qs=bank();const by={};
  for(let g=1;g<=6;g++)by[g]=qs.filter(q=>q.grade===g).length;
  return by;
}

/* ===== 7. 年级意象 SVG ===== */
function gradeArt(g){
  const c=['#14B8A6','#22C55E','#0ea5e9','#F2B544','#8b5cf6','#E4572E'][g-1];
  const wrap=inner=>`<svg class="g-art" viewBox="0 0 64 64" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const arts=[
    wrap('<rect x="8" y="24" width="40" height="20" rx="5"/><path d="M48 30h6l4 6v8H48"/><circle cx="20" cy="48" r="5"/><circle cx="44" cy="48" r="5"/><path d="M16 18c0-4 4-4 4-8M26 18c0-4 4-4 4-8"/>'),
    wrap('<path d="M12 14h16a6 6 0 0 1 6 6v32a5 5 0 0 0-5-5H12z"/><path d="M52 14H36a6 6 0 0 0-6 6v32a5 5 0 0 1 5-5h17z"/>'),
    wrap('<path d="M6 50h52"/><path d="M10 50 26 24l10 15 6-9 12 20z"/><circle cx="46" cy="16" r="5"/>'),
    wrap('<path d="M10 30 32 12l22 18"/><path d="M16 28v24h32V28"/><path d="M27 52V40h10v12"/>'),
    wrap('<path d="M40 10a18 18 0 1 0 14 28A15 15 0 0 1 40 10z"/><path d="M48 12l1.6 3.4L53 17l-3.4 1.6L48 22l-1.6-3.4L43 17l3.4-1.6z"/>'),
    wrap('<path d="M32 8c8 6 12 16 12 28l6 8H14l6-8c0-12 4-22 12-28z"/><circle cx="32" cy="26" r="4"/><path d="M26 44l-4 10M38 44l4 10"/><path d="M10 58h44"/>')
  ];
  return arts[g-1];
}

/* ===== 8. 启动与身份流 ===== */
let draft={};
function boot(){
  applyTheme();
  const u=store.get('user');
  if(u&&u.role){if(u.role==='teacher')renderTeacher();else renderStudent('home');}
  else renderSplash();
}
function enterStudentEntry(){
  applyTheme();
  sessionStorage.removeItem('yw_teacher_ok');
  const current=store.get('user');
  if(current?.role==='teacher')store.set('teacherProfile',current);
  const student=current?.role==='student'?current:store.get('studentProfile');
  if(student?.role==='student'){store.set('user',student);renderStudent('home');}
  else{draft={role:'student'};renderStudentForm();}
}
function renderSplash(){
  $('#app').innerHTML=`<div class="auth-wrap"><div class="auth-card splash">
    <div class="logo">${logoSVG(56)}<div><h1>语文小书房</h1><div class="sub">背一篇 · 记一字 · 日拱一卒</div></div></div>
    <svg class="splash-art" viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="40" y="60" width="220" height="110" rx="10" fill="#fff" stroke="#1E3A5F" stroke-width="3"/>
      <path d="M150 60v110" stroke="#1E3A5F" stroke-width="3"/>
      <path d="M58 84h70M58 102h70M58 120h48" stroke="#14B8A6" stroke-width="5" stroke-linecap="round"/>
      <path d="M172 84h70M172 102h70M172 120h58" stroke="#F2B544" stroke-width="5" stroke-linecap="round"/>
      <path d="M120 40q30-22 60 0" fill="none" stroke="#E4572E" stroke-width="4" stroke-linecap="round"/>
    </svg>
    <h2>从今天起，把语文学扎实</h2>
    <p>字词 · 课文要点 · 古诗背诵 · 打卡报告，一间装在浏览器里的小书房。</p>
    <button class="btn btn-primary btn-lg" id="start-btn">开始学习 <span class="arrow">→</span></button>
    <div class="small muted" style="margin-top:18px">数据只保存在这台设备上，无需注册</div>
  </div></div>`;
  $('#start-btn').onclick=()=>{draft={role:'student'};renderStudentForm();};
}
function logoSVG(s=44){
  return `<svg class="logo-mark" width="${s}" height="${s}" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect x="4" y="8" width="40" height="32" rx="7" fill="#14B8A6"/>
    <path d="M24 14v22" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M10 15h10a4 4 0 0 1 4 4M38 15H28a4 4 0 0 0-4 4" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M12 34h8M28 34h8" stroke="#F2B544" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`;
}
function renderRole(){
  draft={};
  $('#app').innerHTML=`<div class="auth-wrap"><div class="auth-card">
    <div class="logo">${logoSVG()}<div><h1>语文小书房</h1><div class="sub">先告诉我你是谁</div></div></div>
    <div class="role-grid">
      <button class="role-card student" id="pick-student" aria-label="我是学生">
        <span class="page-corner"></span>
        <div class="emoji-svg">${avatarSVG(0)}</div>
        <h3>我是学生</h3><p>选年级、做练习、背古诗、打卡收报告</p>
      </button>
      <button class="role-card teacher" id="pick-teacher" aria-label="我是老师">
        <div class="emoji-svg">${avatarSVG(4)}</div>
        <h3>我是老师</h3><p>管题库、布置作业、批改录音、看全班数据</p>
      </button>
    </div>
    <div class="center"><button class="btn btn-ghost" id="back-splash">返回</button></div>
  </div></div>`;
  $('#pick-student').onclick=()=>renderStudentForm();
  $('#pick-teacher').onclick=()=>renderTeacherForm();
  $('#back-splash').onclick=renderSplash;
}
/* 当前学期默认册：9月–次年1月为上册，2–6月为下册 */
function defaultTerm(){
  const m=new Date().getMonth()+1;
  return (m>=9||m<=1)?'上':'下';
}
function termName(t){return (t==='下'?'下册':'上册');}
function gradeTermText(g,t){return (g?g+'年级':'')+ (t?termName(t):'');}
function gradeCardsHTML(selected,multi=false,selectedArr=[]){
  return `<div class="grade-grid" id="grade-grid">${[1,2,3,4,5,6].map(g=>{
    const on=multi?selectedArr.includes(g):selected===g;
    return `<button type="button" class="grade-card g${g} enter ${on?'sel':''}" data-g="${g}" aria-pressed="${on}">
      ${gradeArt(g)}<div class="g-name">${g} 年级</div><div class="g-en">GRADE ${g}</div>
      <span class="stamp">✓ 已选择</span></button>`;
  }).join('')}</div>`;
}
function renderStudentForm(){
  draft.role='student';draft.avatar=draft.avatar??0;draft.grade=draft.grade||null;
  draft.term=draft.term||defaultTerm();
  $('#app').innerHTML=`<div class="auth-wrap"><div class="auth-card">
    <div class="logo">${logoSVG()}<div><h1>学生信息</h1><div class="sub">填好后会按你的年级和册次准备内容</div></div></div>
    <div style="margin-top:24px">
      <div class="field"><label>姓名或昵称<span class="req">*</span></label>
        <input type="text" id="f-name" maxlength="8" placeholder="2–8 个字，例如：小明" value="${esc(draft.name||'')}">
        <div class="hint">会出现在报告上，可使用昵称</div></div>
      <div class="field"><label>年级<span class="req">*</span></label><div id="grade-slot">${gradeCardsHTML(draft.grade)}</div>
        <div id="grade-tip"></div></div>
      <div class="field"><label>上册 / 下册<span class="req">*</span></label>
        <div class="seg" id="f-term">${['上','下'].map(t=>`<button type="button" data-t="${t}" aria-pressed="${draft.term===t}">${termName(t)}</button>`).join('')}</div>
        <div class="hint">上册 = 秋季学期（9 月–次年 1 月），下册 = 春季学期（2 月–6 月）</div></div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:14px">
        <div class="field"><label>班级<span class="req">*</span></label><input type="text" id="f-class" placeholder="如：六年3班" value="${esc(draft.className||'')}"></div>
        <div class="field"><label>班级码（选填）</label><input type="text" id="f-code" inputmode="numeric" maxlength="4" placeholder="4 位数字" value="${esc(draft.classCode||'')}"></div>
      </div>
      <div class="field"><label>教材版本</label>
        <div class="seg" id="f-book">${['统编版（人教版）','苏教版','北师大版'].map((b,i)=>`<button type="button" data-b="${b}" aria-pressed="${(draft.textbook||'统编版（人教版）')===b}">${b}</button>`).join('')}</div></div>
      <div class="field"><label>选一个头像</label><div class="avatar-grid" id="f-avatar">
        ${Array.from({length:8},(_,i)=>`<button type="button" class="avatar-opt ${draft.avatar===i?'sel':''}" data-a="${i}" aria-label="头像${i+1}">${avatarSVG(i)}</button>`).join('')}
      </div></div>
      <p class="small muted" style="margin:6px 0 0;line-height:1.8">进入前请阅读
        <a href="用户协议.html" target="_blank" rel="noopener">《用户协议》</a> 和
        <a href="隐私政策.html" target="_blank" rel="noopener">《隐私政策》</a>；
        未成年人请在家长或老师指导下使用，班级和姓名仅用于老师识别。</p>
      <div class="row-between" style="margin-top:24px">
        <button class="btn btn-ghost" id="back-role">返回</button>
        <button class="btn btn-primary btn-lg" id="to-confirm">下一步 <span class="arrow">→</span></button>
      </div>
    </div>
  </div></div>`;
  bindGradeCards(false);
  $('#f-name').oninput=e=>draft.name=e.target.value.trim();
  $('#f-class').oninput=e=>draft.className=e.target.value.trim();
  $('#f-code').oninput=e=>draft.classCode=e.target.value.replace(/\D/g,'');
  $$('#f-book button').forEach(b=>b.onclick=()=>{draft.textbook=b.dataset.b;$$('#f-book button').forEach(x=>x.setAttribute('aria-pressed',x===b));});
  $$('#f-term button').forEach(b=>b.onclick=()=>{draft.term=b.dataset.t;$$('#f-term button').forEach(x=>x.setAttribute('aria-pressed',x===b));});
  $$('#f-avatar .avatar-opt').forEach(a=>a.onclick=()=>{draft.avatar=+a.dataset.a;$$('#f-avatar .avatar-opt').forEach(x=>x.classList.toggle('sel',x===a));});
  $('#back-role').onclick=renderRole;
  $('#to-confirm').onclick=()=>{
    draft.name=$('#f-name').value.trim();
    if(draft.name.length<2||draft.name.length>8){toast('姓名需要 2–8 个字','bad');$('#f-name').focus();return;}
    draft.className=$('#f-class').value.trim();
    if(draft.className.length<2||draft.className.length>12){toast('请填写班级，例如“六年3班”（2–12 个字）','bad');$('#f-class').focus();return;}
    if(!draft.grade){const slot=$('#grade-slot');slot.classList.add('shake-x');setTimeout(()=>slot.classList.remove('shake-x'),450);
      $('#grade-tip').innerHTML='<span class="bubble-tip">先选一个年级哦</span>';return;}
    draft.classCode=$('#f-code').value.trim();
    draft.textbook=draft.textbook||'统编版（人教版）';
    renderConfirm();
  };
}
function bindGradeCards(multi){
  $$('#grade-grid .grade-card').forEach(card=>{
    card.onclick=()=>{
      const g=+card.dataset.g;
      if(multi){draft.grades=draft.grades||[];const i=draft.grades.indexOf(g);
        if(i>=0)draft.grades.splice(i,1);else draft.grades.push(g);
        card.classList.toggle('sel');card.setAttribute('aria-pressed',card.classList.contains('sel'));
      }else{
        draft.grade=g;draft.grades=[g];
        $$('#grade-grid .grade-card').forEach(x=>{x.classList.toggle('sel',x===card);x.setAttribute('aria-pressed',x===card);});
      }
    };
  });
}
function renderTeacherForm(){
  draft.role='teacher';draft.grades=draft.grades||[];
  const settings=store.get('settings',{});
  $('#app').innerHTML=`<div class="auth-wrap"><div class="auth-card">
    <div class="logo">${logoSVG()}<div><h1>老师信息</h1><div class="sub">老师端拥有题库、作业与批改权限</div></div></div>
    <div style="margin-top:24px">
      <div class="field"><label>老师称呼<span class="req">*</span></label><input type="text" id="t-name" maxlength="8" placeholder="如：王老师" value="${esc(draft.name||'')}"></div>
      <div class="field"><label>任教年级（可多选）<span class="req">*</span></label><div id="grade-slot">${gradeCardsHTML(null,true,draft.grades)}</div><div id="grade-tip"></div></div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:14px">
        <div class="field"><label>班级名称</label><input type="text" id="t-class" placeholder="如：六年3班" value="${esc(draft.className||'')}"></div>
        <div class="field"><label>老师口令</label><input type="text" id="t-pass" inputmode="numeric" maxlength="8" value="${esc(settings.passcode||'8888')}"><div class="hint">默认 8888，可自行修改</div></div>
      </div>
      <div class="row-between" style="margin-top:20px">
        <button class="btn btn-ghost" id="back-role">返回</button>
        <button class="btn btn-primary btn-lg" id="to-confirm">下一步 <span class="arrow">→</span></button>
      </div>
    </div>
  </div></div>`;
  bindGradeCards(true);
  $('#back-role').onclick=renderRole;
  $('#to-confirm').onclick=()=>{
    draft.name=$('#t-name').value.trim();
    if(draft.name.length<2){toast('请填写老师称呼','bad');return;}
    if(!draft.grades.length){const slot=$('#grade-slot');slot.classList.add('shake-x');setTimeout(()=>slot.classList.remove('shake-x'),450);
      $('#grade-tip').innerHTML='<span class="bubble-tip">至少选择一个任教年级</span>';return;}
    draft.className=$('#t-class').value.trim();
    const pass=$('#t-pass').value.trim()||'8888';
    const st=store.get('settings',{});st.passcode=pass;store.set('settings',st);
    renderConfirm();
  };
}
function renderConfirm(){
  const isT=draft.role==='teacher';
  const rows=isT?[
    ['身份','老师'],['称呼',draft.name],['任教年级',draft.grades.map(g=>g+'年级').join('、')],['班级',draft.className||'未填写'],['口令','已设置（可在老师设置中修改）']
  ]:[
    ['身份','学生'],['姓名',draft.name],['年级',draft.grade+'年级 '+termName(draft.term)],['班级',draft.className||'未填写'],
    ['教材',draft.textbook],['班级码',draft.classCode||'未填写'],['头像','已选择']
  ];
  $('#app').innerHTML=`<div class="auth-wrap"><div class="auth-card" style="max-width:560px">
    <div class="logo">${logoSVG()}<div><h1>确认信息</h1><div class="sub">进入后仍可切换身份</div></div></div>
    <div class="confirm-list"><dl>${rows.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
    <div class="row-between">
      <button class="btn btn-ghost" id="back-edit">返回修改</button>
      <button class="btn btn-primary btn-lg" id="enter-app">进入书房 <span class="arrow">→</span></button>
    </div>
  </div></div>`;
  $('#back-edit').onclick=()=>isT?renderTeacherForm():renderStudentForm();
  $('#enter-app').onclick=()=>{
    const oldUser=store.get('user');
    if(!isT&&oldUser?.role==='teacher')store.set('teacherProfile',oldUser);
    const u=Object.assign({stars:0,createdAt:Date.now()},draft);
    if(!isT){u.grade=draft.grade;u.term=draft.term||defaultTerm();}
    store.set('user',u);
    store.set(isT?'teacherProfile':'studentProfile',u);
    toast(isT?'老师端已进入':'欢迎来到语文小书房，'+draft.name,'good');
    if(isT){sessionStorage.removeItem('yw_teacher_ok');renderTeacher();}
    else{sessionStorage.removeItem('yw_teacher_ok');renderStudent('home');}
  };
}

/* ===== 9. 主题切换 / 身份切换 ===== */
function toggleTheme(ev){
  const st=store.get('settings',{});
  st.theme=(st.theme==='dark'?'light':'dark');store.set('settings',st);
  const x=ev?.clientX||innerWidth/2,y=ev?.clientY||0;
  const c=document.createElement('span');c.className='ripple-circle';
  c.style.left=x+'px';c.style.top=y+'px';c.style.width=c.style.height='20px';
  document.body.appendChild(c);
  requestAnimationFrame(()=>{c.style.animation='themeRipple .55s var(--e-out)';});
  setTimeout(()=>{c.remove();applyTheme();},120);
  applyTheme();
}
async function switchIdentity(){
  const ok=await confirmDialog('切换学生信息','可以修改姓名、年级和班级。你的答题、录音和打卡数据都会保留在这台设备上。');
  if(!ok)return;
  draft=Object.assign({},store.get('studentProfile')||store.get('user')||{},{role:'student'});
  store.del('user');renderStudentForm();
}

/* ===== 10. 学生端框架与路由 ===== */
const STUDENT_NAV=[
  {k:'home',n:'首页',i:'home'},{k:'homework',n:'作业',i:'send'},{k:'review',n:'复习',i:'book2'},
  {k:'checkin',n:'打卡',i:'mic'},{k:'me',n:'我的',i:'users'}
];
let currentView='home';
function renderStudent(view='home',params={}){
  currentView=view;const u=store.get('user');const stars=store.get('stars',0);
  $('#app').innerHTML=`<div class="app-shell">
    <aside class="sidebar">
      <div class="logo">${logoSVG(40)}<div><h1>语文小书房</h1><div class="sub">日拱一卒</div></div></div>
      ${STUDENT_NAV.map(n=>`<button class="nav-item ${view===n.k?'active':''}" data-nav="${n.k}">${ICONS[n.i]}<span>${n.n}</span></button>`).join('')}
      <div class="spacer"></div>
      <button class="nav-item" id="theme-btn">${ICONS.refresh}<span>切换深浅色</span></button>
      <button class="nav-item" id="switch-btn">${ICONS.logout}<span>切换学生信息</span></button>
      <div class="side-foot">数据仅存本机<br>v1.0</div>
    </aside>
    <div class="main-col">
      <header class="topbar">
        <div class="who"><span class="av">${avatarSVG(u.avatar||0)}</span>
          <div><div class="nm">${esc(u.name)} · ${u.grade}年级${u.term?termName(u.term):""}</div><div class="meta">${esc(u.className||'语文复习中')}</div></div></div>
        <div class="spacer"></div>
        <span class="star-pill" id="star-pill">${ICONS.star}<span class="num" id="star-num">${stars}</span></span>
        <button class="icon-btn" id="theme-btn-m" aria-label="切换主题">${ICONS.refresh}</button>
        <button class="icon-btn" id="switch-btn-m" aria-label="切换学生信息">${ICONS.logout}</button>
      </header>
      <main class="content" id="view"></main>
    </div>
    <nav class="bottomnav">${STUDENT_NAV.map(n=>`<button class="${view===n.k?'active':''}" data-nav="${n.k}">${ICONS[n.i]}<span>${n.n}</span></button>`).join('')}</nav>
  </div>`;
  $$('[data-nav]').forEach(b=>b.onclick=()=>go(b.dataset.nav));
  ['theme-btn','theme-btn-m'].forEach(id=>{const el=$('#'+id);if(el)el.onclick=toggleTheme;});
  ['switch-btn','switch-btn-m'].forEach(id=>{const el=$('#'+id);if(el)el.onclick=switchIdentity;});
  const v=$('#view');
  ({home:renderHome,homework:renderHomework,assignment:renderAssignmentIntro,review:renderReview,checkin:renderCheckin,me:renderMe}[view]||renderHome)(v,params);
  ensureSyncTimer();
  if(syncOn()&&(view==='home'||view==='homework')){
    setTimeout(()=>cloudPullStudent(true),600);
    /* 每次打开页面报到一次，让老师知道这名学生最近 7 天还在使用 */
    if(touchedSid!==syncSid()){touchedSid=syncSid();setTimeout(()=>cloudTouch(),1200);}
  }
}
function go(view,params){
  if(store.get('user')?.role==='teacher')return;
  pageSwap(()=>{renderStudent(view,params);window.scrollTo({top:0});});
}
/* 同一浏览器里，老师在其他标签页发布作业时，学生端自动刷新列表 */
window.addEventListener('storage',e=>{
  if(!e.key||e.key.indexOf(PREFIX)!==0)return;
  const k=e.key.slice(PREFIX.length);
  if(k!=='assignments'&&k!=='announcement')return;
  const u=store.get('user');
  if(!u||u.role==='teacher')return;
  if(k==='assignments')toast('老师更新了作业，已刷新','good');
  if(currentView==='home'||currentView==='homework')renderStudent(currentView);
});
function bumpStars(delta=0){
  const s=store.get('stars',0)+delta;store.set('stars',s);
  const n=$('#star-num');if(n){animateNumber(n,s);const p=$('#star-pill');p.classList.remove('bump');void p.offsetWidth;p.classList.add('bump');}
}
function animateNumber(el,to,dur=600){
  if(motionReduced()){el.textContent=to;return;}
  const from=+el.textContent||0;const t0=performance.now();
  function tick(t){const p=clamp((t-t0)/dur,0,1);const e=1-Math.pow(1-p,3);
    el.textContent=Math.round(from+(to-from)*e);if(p<1)requestAnimationFrame(tick);}
  requestAnimationFrame(tick);
}

/* ===== 11. 首页 ===== */
function renderHome(v){
  const u=store.get('user');const qs=questionsBy({grade:u.grade});
  const wrong=Object.entries(store.get('wrong',{})).filter(([,w])=>w.streak<2).length;
  const checkins=store.get('checkins',{});const month=todayStr().slice(0,7);
  const monthDays=Object.keys(checkins).filter(d=>d.startsWith(month)).length;
  const recs=store.get('recordings',[]).filter(r=>r.grade===u.grade).length;
  const ann=store.get('announcement');
  const assigns=store.get('assignments',[]).filter(a=>a.published&&assignMatches(a,u.grade,u.term));
  v.innerHTML=`
    ${ann&&ann.active?`<div class="announce">${ICONS.send}<div class="marquee"><span>${esc(ann.text)}</span></div></div>`:''}
    <section class="hero">
      <h2>${greeting()}，${esc(u.name)}！</h2>
      <p>今天也来背一首古诗、练一组字词吧。完成练习会自动生成学习报告，错题会自动收进错题本。</p>
      <div class="hero-actions">
        <button class="btn" id="quick-start">${ICONS.target} 开始 10 题闯关</button>
        <button class="btn btn-ghost" id="quick-recite">${ICONS.mic} 背诵打卡</button>
      </div>
      <svg class="hero-art" viewBox="0 0 120 120" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round">
        <path d="M20 30h34a10 10 0 0 1 10 10v60a8 8 0 0 0-8-8H20z" fill="rgba(255,255,255,.15)"/>
        <path d="M100 30H66a10 10 0 0 0-10 10v60a8 8 0 0 1 8-8h36z" fill="rgba(255,255,255,.1)"/>
        <path d="M32 48h16M32 62h16M72 48h16M72 62h16"/>
      </svg>
    </section>

    <div class="stat-grid" style="margin-top:18px">
      ${statCard('题库题目',qs.length,'teal','book')}
      ${statCard('待攻克错题',wrong,'red','edit')}
      ${statCard('本月打卡',monthDays+' 天','gold','cal')}
      ${statCard('背诵录音',recs+' 条','green','mic')}
    </div>

    <h3 class="section-title">四大复习入口</h3>
    <div class="module-grid">
      ${moduleCard(1,'字词基础','字音字形 · 近反义词 · 日积月累','字词',['字词','日积月累'],'teal')}
      ${moduleCard(2,'课文要点','作者中心 · 关键句 · 写作手法','课文要点',['课文要点'],'#6366f1')}
      ${moduleCard(3,'古诗词','原文默写 · 作者朝代 · 诗意理解','古诗',['古诗'],'red')}
      ${moduleCard(4,'必背段落','课文背诵段落与名句','必背段落',['必背段落'],'gold')}
    </div>

    <h3 class="section-title">常用功能</h3>
    <div class="quick-grid">
      <button class="quick" id="q-wrong"><span class="q-ic" style="background:var(--red-soft);color:var(--red)">${ICONS.edit}</span>错题本${wrong?`（${wrong}）`:''}</button>
      <button class="quick" id="q-rec"><span class="q-ic" style="background:var(--teal-soft);color:var(--teal-d)">${ICONS.mic}</span>背诵录音</button>
      <button class="quick" id="q-cam"><span class="q-ic" style="background:var(--gold-soft);color:#8a5a00">${ICONS.camera}</span>拍照打卡</button>
      <button class="quick" id="q-report"><span class="q-ic" style="background:var(--green-soft);color:#15803d">${ICONS.download}</span>学习报告</button>
    </div>

    ${assigns.length?`<h3 class="section-title">老师布置的作业</h3><div class="list-cards">
      ${assigns.slice(0,3).map(a=>{const done=store.get('sessions',[]).some(s=>s.assignmentId===a.id);
        return `<div class="item-row hw-row" data-a="${a.id}">
          <span class="idx">${ICONS.send}</span>
          <div><div class="t">${esc(a.title||'语文练习')} · ${a.count} 题</div>
          <div class="d">截止 ${esc(a.deadline||'不限')} · 题型：${(a.types||[]).map(typeName).join('、')||'混合'}${a.content?' · 点击查看作业要求':''}</div></div>
          <span class="tag ${done?'green':'red'}">${done?'已完成':'待完成'}</span>
          <button class="btn btn-sm btn-primary">${done?'再做一次':'开始作业'}</button></div>`;}).join('')}
    </div>
    <div class="row" style="margin-top:12px"><button class="btn btn-ghost" id="all-hw">查看全部作业 →</button></div>`:''}
  `;
  $('#quick-start').onclick=()=>startQuiz({grade:u.grade,mode:'challenge',count:10,title:'闯关练习'});
  $('#quick-recite').onclick=()=>go('checkin');
  $('#q-wrong').onclick=()=>renderWrongBook();
  $('#q-rec').onclick=()=>go('checkin',{tab:'recite'});
  $('#q-cam').onclick=()=>go('checkin',{tab:'photo'});
  $('#q-report').onclick=()=>renderReportCenter();
  $$('.module-card').forEach(c=>c.onclick=()=>openQuizConfig({grade:u.grade,modules:c.dataset.modules.split(','),title:c.dataset.title}));
  $$('[data-a]').forEach(r=>r.onclick=()=>go('assignment',{id:r.dataset.a}));
  const allHw=$('#all-hw');if(allHw)allHw.onclick=()=>go('homework');
}

/* ===== 11.5 作业列表、作业内容与分组组卷 ===== */
/* 年级是否匹配：兼容 grade 存成字符串、grades 为空表示全年级；再按册次匹配 */
function assignMatches(a,grade,term){
  const g=+grade;
  const gs=(a.grades&&a.grades.length?a.grades:(a.grade?[a.grade]:[])).map(x=>+x);
  if(gs.length&&!gs.includes(g))return false;
  if(!a.term)return true;             /* 老师没指定册次 = 上下册都能收到 */
  if(!term)return true;               /* 老档案没选册 = 先不拦 */
  return a.term===term;
}
function assignGradeText(a){
  const gs=(a.grades&&a.grades.length?a.grades:(a.grade?[a.grade]:[])).map(x=>+x);
  const t=a.term?termName(a.term):'';
  if(!gs.length||gs.length>1)return '全年级'+(t?'('+t+')':'');
  return gs[0]+'年级'+t;
}
/* 跨浏览器 / 跨设备交接：把作业打包成一段文本“作业码” */
function packAssign(a){
  try{return 'YW1-'+btoa(encodeURIComponent(JSON.stringify(a))).replace(/=+$/,'');}catch(e){return '';}
}
function unpackAssign(code){
  const raw=String(code||'').replace(/\s+/g,'');
  if(!raw)return null;
  let s=raw.replace(/^YW1-/i,'').replace(/-/g,'+').replace(/_/g,'/');
  while(s.length%4)s+='=';
  try{
    const obj=JSON.parse(decodeURIComponent(atob(s)));
    if(!obj||!obj.title)return null;
    obj.id=obj.id||uid('as');obj.published=true;obj.count=+obj.count||10;
    obj.createdAt=+obj.createdAt||Date.now();
    if(!obj.grades||!obj.grades.length)obj.grades=obj.grade?[+obj.grade]:[];
    return obj;
  }catch(e){return null;}
}
function myAssignments(){
  const u=store.get('user');if(!u)return [];
  return store.get('assignments',[]).filter(a=>a.published&&assignMatches(a,u.grade,u.term))
    .sort((a,b)=>b.createdAt-a.createdAt);
}
/* 老师发过、但不是本年级的作业数，用于给学生解释“为什么看不到” */
function assignmentsOtherGrade(){
  const u=store.get('user');if(!u)return [];
  return store.get('assignments',[]).filter(a=>a.published&&!assignMatches(a,u.grade,u.term));
}
function assignmentSessions(id){
  const u=store.get('user');
  return store.get('sessions',[]).filter(s=>s.assignmentId===id&&s.grade===u.grade).sort((a,b)=>b.createdAt-a.createdAt);
}
function assignmentTypeOrder(a){
  const order=['single','multi','fill','match'];
  const types=(a.types&&a.types.length?a.types:order).filter(t=>order.includes(t));
  return [...new Set(types)];
}
function buildAssignmentGroups(a){
  const u=store.get('user');
  const order=assignmentTypeOrder(a);
  const pools={};
  order.forEach(t=>{
    let qs=bank().filter(q=>q.grade===u.grade&&q.type===t);
    if(a.modules&&a.modules.length)qs=qs.filter(q=>a.modules.includes(q.module));
    pools[t]=shuffle(qs);
  });
  const count=Math.max(1,a.count||10);
  const idx={};order.forEach(t=>idx[t]=0);
  const groups=order.map(t=>({type:t,qs:[]}));
  let added=true;
  while(groups.reduce((n,g)=>n+g.qs.length,0)<count&&added){
    added=false;
    for(let gi=0;gi<order.length;gi++){
      const t=order[gi];if(groups.reduce((n,g)=>n+g.qs.length,0)>=count)break;
      if(idx[t]<pools[t].length){groups[gi].qs.push(pools[t][idx[t]++]);added=true;}
    }
  }
  return groups.filter(g=>g.qs.length);
}
function renderHomework(v){
  const u=store.get('user')||{};
  const assigns=myAssignments();
  const others=assignmentsOtherGrade();
  v.innerHTML=`<div class="page-head"><h2>老师布置的作业</h2>
    <p>点开作业先看要求，再按题型一组一组完成；每组做完会自动进入下一组。</p></div>
    <div class="card sync-card" style="margin-bottom:14px">
      <div class="row-between wrap" style="gap:10px">
        <div class="grow"><b style="font-size:17px">班级云端同步</b>
          <div class="small muted" style="margin-top:4px">输入老师给的班级码：换浏览器、换电脑也能收到作业，成绩会自动回传给老师。</div></div>
        <span class="tag ${syncOn()?'green':'red'}">${syncOn()?'已连接 '+esc(syncRoom()):'未连接'}</span>
      </div>
      <div class="row wrap" style="gap:10px;margin-top:12px;align-items:center">
        <input id="sync-join" value="${esc(syncRoom())}" maxlength="8" placeholder="班级码，如 K7M2QP" style="max-width:220px">
        <button class="btn btn-primary" id="sync-join-btn">${syncOn()?'重新连接并同步':'连接班级'}</button>
        <button class="btn btn-ghost" id="sync-pull">现在同步</button>
        ${syncOn()?'<button class="btn btn-ghost" id="sync-leave">断开</button>':''}
      </div>
      <div class="small muted sync-status" style="margin-top:10px">${esc(syncStatusText())}</div>
      <div class="small muted" style="margin-top:4px">云端只保留最近 7 天的详细记录和录音音频，超期自动清理；本机记录不受影响。</div>
      <details class="sync-adv">
        <summary>高级：使用老师指定的云端存储（一般不用改）</summary>
        <div class="field" style="margin-top:8px;max-width:520px"><label>云端地址（留空 = 默认公共云端）</label>
          <input id="sync-base-join" value="${esc((CLOUD&&CLOUD.state().base)||'')}" placeholder="如 https://你的域名/kv/">
          <div class="hint">当前使用：${esc(syncBaseText())}。老师如果换了自建云端，把地址填在这里再点“连接班级”。</div></div>
      </details>
    </div>
    <div class="row-between wrap" style="margin-bottom:14px">
      <span class="small muted">当前学生：${esc(u.name||'')} · ${u.grade?u.grade+'年级':''}${u.term?termName(u.term):(u.grade?'':'未选年级')}</span>
      <button class="btn btn-sm btn-ghost" id="hw-import">${ICONS.download} 有作业码？点这里领取</button>
    </div>
    ${assigns.length?`<div class="hw-list">${assigns.map(a=>{
      const ss=assignmentSessions(a.id);const best=ss.length?Math.max(...ss.map(s=>s.pct)):null;
      return `<button class="card hw-card" data-a="${a.id}">
        <div class="hw-card-top">
          <span class="hw-ic">${ICONS.send}</span>
          <div class="grow">
            <h3>${esc(a.title||'语文作业')}</h3>
            <div class="hw-meta">${a.term?termName(a.term)+' · ':''}${a.count||10} 题 · ${(a.types||[]).length?a.types.map(typeName).join('、'):'混合题型'} · 截止 ${esc(a.deadline||'不限')}</div>
          </div>
          <span class="tag ${ss.length?'green':'red'}">${ss.length?'已完成':'待完成'}</span>
        </div>
        ${a.content?`<p class="hw-brief">${esc(a.content).slice(0,72)}${a.content.length>72?'…':''}</p>`:'<p class="hw-brief muted">点击查看作业内容并开始作答。</p>'}
        <div class="hw-card-foot">
          ${best!=null?`<span class="small muted">最好成绩 <b style="color:var(--teal-d)">${best}%</b> · 已做 ${ss.length} 次</span>`:'<span class="small muted">还没有作答记录</span>'}
          <span class="btn btn-sm btn-primary">${ss.length?'再做一次':'查看并开始'} →</span>
        </div>
      </button>`;}).join('')}</div>`
    :emptyHTML('暂时没有作业（'+gradeTermText(u.grade,u.term||defaultTerm())+'）',
        others.length
          ?`老师发布了 ${others.length} 份作业，但发给了${[...new Set(others.map(assignGradeText))].join('、')}，和你的“${gradeTermText(u.grade,u.term||defaultTerm())}”不一致，所以看不到。可以让老师改发给你，或找老师要一串“作业码”。`
          :'老师还没发布作业，或者发布时选的年级/册次和你不一样。也可以先用“作业码”领取老师发你的作业。','我有作业码','hw-import-empty')}`;
  $$('[data-a]').forEach(b=>b.onclick=()=>go('assignment',{id:b.dataset.a}));
  ['#hw-import','#hw-import-empty'].forEach(sel=>{const el=$(sel);if(el)el.onclick=()=>importAssignmentCode();});
  bindStudentSync();
}
/* 学生端：粘贴作业码领取作业 */
async function importAssignmentCode(){
  await modal({title:'领取老师发的作业',wide:true,okText:'领取并打开',cancelText:'取消',
    body:`<p style="color:var(--ink-2);line-height:1.8">把老师给你的“作业码”整段粘贴进来（以 YW1- 开头），领取后出现在作业列表里。</p>
      <div class="field" style="margin-top:12px"><textarea id="code-in" rows="5" placeholder="粘贴作业码…" style="font-size:12px"></textarea></div>`,
    onOk:async root=>{
      const code=$('#code-in',root).value;
      const a=unpackAssign(code);
      if(!a){toast('作业码不对，请整段重新复制','bad');return false;}
      const all=store.get('assignments',[]);
      const i=all.findIndex(x=>x.id===a.id);
      if(i>=0)all[i]=a;else all.push(a);
      store.set('assignments',all);
      toast('领取成功：'+a.title,'good');
      go('assignment',{id:a.id});
      return true;
    }});
}
function renderAssignmentIntro(v,params){
  const a=store.get('assignments',[]).find(x=>x.id===params.id);
  if(!a){v.innerHTML=emptyHTML('作业不存在','它可能已被老师删除。','返回作业列表','hw-back');
    $('#hw-back').onclick=()=>go('homework');return;}
  const ss=assignmentSessions(a.id);
  const groups=buildAssignmentGroups(a);
  const total=groups.reduce((n,g)=>n+g.qs.length,0);
  v.innerHTML=`<button class="btn btn-ghost btn-sm" id="hw-back" style="margin-bottom:14px">← 返回作业列表</button>
    <div class="card hw-intro">
      <div class="hw-intro-head">
        <span class="hw-ic lg">${ICONS.send}</span>
        <div class="grow"><h2>${esc(a.title||'语文作业')}</h2>
          <div class="hw-meta">${esc(a.deadline?('截止 '+a.deadline):'不限截止时间')} · 计划 ${a.count||10} 题 · 实际可组 ${total} 题</div></div>
        ${ss.length?`<span class="tag green">已完成 ${ss.length} 次</span>`:'<span class="tag red">待完成</span>'}
      </div>
      <div class="hw-section">
        <h4>作业内容</h4>
        <div class="hw-content">${a.content?esc(a.content).replace(/\n/g,'<br>'):'请完成本次语文练习。认真读题，写完后可查看解析和本次报告。'}</div>
      </div>
      <div class="hw-section">
        <h4>答题顺序</h4>
        <div class="hw-groups">
          ${groups.length?groups.map((g,i)=>`<span class="tag ${i===0?'teal':''}">第${i+1}组 · ${typeName(g.type)}（${g.qs.length}题）</span>`).join(''):'<span class="tag red">当前年级没有可用题目</span>'}
        </div>
        <p class="small muted" style="margin-top:10px">每组提交并查看解析后，点“下一题型”即可继续；最后一组完成后自动进入结算报告。</p>
      </div>
      ${ss.length?`<div class="hw-section"><h4>我的记录</h4><div class="list-cards">
        ${ss.slice(0,3).map(s=>`<div class="item-row"><span class="idx">${ICONS.chart}</span>
          <div><div class="t">${s.pct}% · ${s.score}/${s.maxScore} 分</div>
          <div class="d">${fmtDate(s.createdAt)} · 用时 ${fmtTime(s.duration)}</div></div>
          <button class="btn btn-sm" data-report="${s.id}">查看报告</button></div>`).join('')}
      </div></div>`:''}
      <div class="hw-start-row">
        <button class="btn btn-primary btn-lg" id="hw-start" ${total?'':'disabled'}>${ICONS.target} ${ss.length?'再做一次':'开始作业'}</button>
        <button class="btn btn-ghost" id="hw-wrong">先练错题</button>
      </div>
    </div>`;
  $('#hw-back').onclick=()=>go('homework');
  $('#hw-start').onclick=()=>startAssignment(a,groups);
  $('#hw-wrong').onclick=()=>startQuiz({wrongOnly:true,count:20,title:'错题重练'});
  $$('[data-report]').forEach(b=>b.onclick=()=>{const s=ss.find(x=>x.id===b.dataset.report);if(s)openReportProgress(s);});
}
function startAssignment(a,preparedGroups){
  const groups=preparedGroups||buildAssignmentGroups(a);
  if(!groups.length){toast('这个作业暂时没有可做的题','bad');return;}
  startQuiz({grade:store.get('user').grade,assignmentId:a.id,title:a.title||'老师作业',
    groupByType:true,groups,count:groups.reduce((n,g)=>n+g.qs.length,0)});
}
function greeting(){const h=new Date().getHours();return h<6?'夜深了':h<11?'早上好':h<14?'中午好':h<18?'下午好':'晚上好';}
function statCard(k,v,color,icon){
  const bg={teal:'var(--teal-soft)',red:'var(--red-soft)',gold:'var(--gold-soft)',green:'var(--green-soft)'}[color];
  const fg={teal:'var(--teal-d)',red:'var(--red)',gold:'#8a5a00',green:'#15803d'}[color];
  return `<div class="stat"><span class="s-ic" style="background:${bg};color:${fg}">${ICONS[icon]}</span>
    <div class="v num">${v}</div><div class="k">${k}</div></div>`;
}
function moduleCard(i,title,desc,key,modules,color){
  const bg={teal:'var(--teal-soft)',red:'var(--red-soft)',gold:'var(--gold-soft)',indigo:'#e0e7ff'}[color]||'var(--teal-soft)';
  const fg={teal:'var(--teal-d)',red:'var(--red)',gold:'#8a5a00',indigo:'#4f46e5'}[color]||'var(--teal-d)';
  const count=questionsBy({grade:store.get('user').grade,modules}).length;
  const ic=[ICONS.edit,ICONS.target,ICONS.book2,ICONS.book][i-1];
  return `<button class="module-card mc-${i}" data-modules="${modules.join(',')}" data-title="${title}">
    <span class="m-count">${count} 题</span>
    <span class="m-ic" style="background:${bg};color:${fg}">${ic}</span>
    <h3>${title}</h3><p>${desc}</p></button>`;
}
function typeName(t){return {single:'单选题',multi:'多选题',match:'连线题',fill:'填空题'}[t]||t;}

/* ===== 12. 复习页：组卷配置 + 古诗文浏览 ===== */
function renderReview(v){
  const u=store.get('user');
  v.innerHTML=`
    <div class="page-head"><h2>复习中心</h2><p>按模块专项练习，或翻开古诗文详情背诵打卡。</p></div>
    <div class="tabs" id="rv-tabs">
      <button class="active" data-t="practice">按模块练习</button>
      <button data-t="poems">古诗文浏览</button>
    </div>
    <div id="rv-body"></div>`;
  const body=$('#rv-body');
  const practice=()=>{
    body.innerHTML=`<div class="module-grid">
      ${moduleCard(1,'字词基础','字词 · 日积月累','字词',['字词','日积月累'],'teal')}
      ${moduleCard(2,'课文要点','理解与归纳','课文要点',['课文要点'],'indigo')}
      ${moduleCard(3,'古诗词','默写 · 常识 · 连线','古诗',['古诗'],'red')}
      ${moduleCard(4,'必背段落','经典段落填空','必背段落',['必背段落'],'gold')}
    </div>
    <h3 class="section-title">按题型专项</h3>
    <div class="quick-grid">
      ${['single','multi','match','fill'].map((t,i)=>`<button class="quick" data-type="${t}">
        <span class="q-ic" style="background:var(--teal-soft);color:var(--teal-d)">${[ICONS.check,ICONS.edit,ICONS.refresh,ICONS.book][i]}</span>${typeName(t)}</button>`).join('')}
    </div>`;
    $$('.module-card',body).forEach(c=>c.onclick=()=>openQuizConfig({grade:u.grade,modules:c.dataset.modules.split(','),title:c.dataset.title}));
    $$('[data-type]',body).forEach(b=>b.onclick=()=>openQuizConfig({grade:u.grade,type:b.dataset.type,title:typeName(b.dataset.type)+'专项'}));
  };
  const poems=()=>{
    const key=u.grade*2-1;
    const mine=u.term||defaultTerm();
    const all=[...(POEMS[key]||[]).map(p=>({...p,term:'上'})),...(POEMS[key+1]||[]).map(p=>({...p,term:'下'}))];
    let pick=mine;
    const render=()=>{
      const list=pick==='全'?all:all.filter(p=>p.term===pick);
      body.innerHTML=`<div class="row wrap" style="gap:10px;margin-bottom:12px;align-items:center">
          <div class="seg" id="poem-term">
            ${[['上','上册'],['下','下册'],['全','全部']].map(([k,n])=>`<button type="button" data-k="${k}" aria-pressed="${pick===k}">${n}</button>`).join('')}
          </div>
          <span class="small muted">你当前是 ${u.grade}年级${termName(mine)}，默认只显示本册古诗</span>
        </div>
        <div class="field"><input type="text" id="poem-search" placeholder="搜索诗名或作者…"></div>
        <div class="list-cards" id="poem-list">${list.length?list.map((p,i)=>`
          <div class="item-row" data-i="${i}"><span class="idx song">${esc(p.t[0])}</span>
          <div><div class="t song">${esc(p.t)}</div><div class="d">${esc(p.d)} · ${esc(p.a)} · ${u.grade}年级${termName(p.term)}</div></div>
          <span class="tag teal">背诵 / 练习</span></div>`).join(''):emptyHTML('这一册还没有收录古诗','换“全部”看看，或去练习里复习。')}</div>`;
      $$('#poem-term button').forEach(b=>b.onclick=()=>{pick=b.dataset.k;render();});
      $$('#poem-list .item-row').forEach(r=>r.onclick=()=>poemDetail(list[+r.dataset.i]));
      const se=$('#poem-search');
      if(se)se.oninput=e=>{const kw=e.target.value.trim();
        $$('#poem-list .item-row').forEach((r,i)=>{r.style.display=!kw||(list[i].t+list[i].a).includes(kw)?'':'none';});};
    };
    render();
  };
  $$('#rv-tabs button').forEach(b=>b.onclick=()=>{$$('#rv-tabs button').forEach(x=>x.classList.toggle('active',x===b));
    b.dataset.t==='practice'?practice():poems();});
  practice();
}
function poemDetail(p){
  const u=store.get('user');
  const related=bank().filter(q=>q.grade===u.grade&&q.source&&q.source.includes(p.t.replace(/（.*?）/g,'')));
  modal({title:p.t,wide:true,body:`
    <div class="poem-detail">
      <div class="poem-meta">${esc(p.d)} · ${esc(p.a)}</div>
      <div class="verse">${(p.lines||[]).map(esc).join('，')}。</div>
    </div>
    <div class="poem-note">本站收录该诗的默写、作者、朝代、连线等练习共 <b>${related.length}</b> 题。原文以统编版课本为准。</div>
    <div class="row" style="margin-top:18px;flex-wrap:wrap">
      <button class="btn btn-primary" id="pd-quiz" ${related.length?'':'disabled'}>${ICONS.target} 练这首诗（${related.length}题）</button>
      <button class="btn btn-red" id="pd-rec">${ICONS.mic} 我要背一遍</button>
    </div>`,cancelText:'关闭',okText:'',hideOk:true});
  const q=$('#pd-quiz');if(q)q.onclick=()=>{$('#modal-root').innerHTML='';
    startQuiz({grade:u.grade,ids:related.map(x=>x.id),count:Math.min(10,related.length),title:p.t+' 练习'});};
  $('#pd-rec').onclick=()=>{$('#modal-root').innerHTML='';openRecorder({contentId:'poem_'+p.t,title:p.t,grade:u.grade});};
}
function openQuizConfig(opt){
  const count=opt.count||10;
  modal({title:opt.title||'开始练习',body:`
    <div class="field"><label>选择模式</label>
      <div class="seg" id="qc-mode">
        <button data-m="challenge" aria-pressed="true">闯关 10 题（易→难混合）</button>
        <button data-m="special" aria-pressed="false">专项 20 题</button>
      </div></div>
    <div class="field"><label>题量 <b id="qc-count">${count}</b> 题</label>
      <input type="range" id="qc-range" min="5" max="30" step="5" value="${count}" style="width:100%"></div>
    <div class="hint">题目来自本年级题库，答完自动生成 PDF 报告。</div>`,okText:'开始答题',onOk:root=>{
      const mode=$('#qc-mode [aria-pressed=true]',root).dataset.m;
      const n=+$('#qc-range',root).value;
      startQuiz(Object.assign({},opt,{mode,count:n}));
    }});
  setTimeout(()=>{const r=$('#qc-range');if(r)r.oninput=()=>$('#qc-count').textContent=r.value;
    $$('#qc-mode button').forEach(b=>b.onclick=()=>{$$('#qc-mode button').forEach(x=>x.setAttribute('aria-pressed',x===b));
      const range=$('#qc-range');if(b.dataset.m==='challenge'){range.value=10;$('#qc-count').textContent=10;}else{range.value=20;$('#qc-count').textContent=20;}});},30);
}

/* ===== 13. 答题引擎 ===== */
let QZ=null;
function startQuiz(opt){
  const u=store.get('user');if(!u)return;
  let qs=[];
  let groups=null;
  if(opt.groups&&opt.groups.length){
    groups=opt.groups.map(g=>({type:g.type,qs:g.qs.slice()}));
    qs=groups.flatMap(g=>g.qs);
  }else if(opt.ids)qs=questionsBy({ids:opt.ids});
  else if(opt.wrongOnly){
    const ids=Object.entries(store.get('wrong',{})).filter(([,w])=>w.streak<2).map(([id])=>id);
    qs=questionsBy({ids});
  }else{
    qs=questionsBy({grade:opt.grade||u.grade,module:opt.module,type:opt.type});
    if(opt.modules)qs=bank().filter(q=>q.grade===(opt.grade||u.grade)&&opt.modules.includes(q.module));
    if(opt.types&&opt.types.length)qs=qs.filter(q=>opt.types.includes(q.type));
  }
  if(!groups){
    if(opt.mode==='challenge'){
      qs=qs.sort((a,b)=>a.difficulty-b.difficulty||Math.random()-.5);
      qs=qs.slice(0,opt.count||10);
    }else{
      qs=sample(qs,opt.count||20);
    }
  }
  if(!qs.length){toast('这个筛选下暂时没有题目，换个条件试试','gold');return;}
  let acc=0;
  if(groups){groups=groups.filter(g=>g.qs.length).map(g=>{
    const start=acc;acc+=g.qs.length;
    return {type:g.type,start,end:acc-1,count:g.qs.length};
  });}
  QZ={opt,qs,groups,i:0,score:0,correct:0,partial:0,wrong:0,combo:0,maxCombo:0,startAt:Date.now(),
    typeStats:{},modStats:{},details:[],locked:false,transitionTimer:null,showPct:0};
  renderQuiz();
}
function currentGroupIndex(i=QZ?.i){
  if(!QZ?.groups)return -1;
  return QZ.groups.findIndex(g=>i>=g.start&&i<=g.end);
}
function isGroupEnd(i=QZ?.i){
  const gi=currentGroupIndex(i);return gi>=0&&i===QZ.groups[gi].end&&gi<QZ.groups.length-1;
}
function qStat(bucket,key,ok){
  const s=QZ[bucket][key]||(QZ[bucket][key]={c:0,p:0,w:0,t:0});
  s.t++;if(ok==='correct')s.c++;else if(ok==='partial')s.p++;else s.w++;
}
function renderQuiz(){
  QZ.locked=false;
  clearInterval(QZ.transitionTimer);
  const q=QZ.qs[QZ.i];const total=QZ.qs.length;
  const pct=Math.round(QZ.i/total*100);
  const gi=currentGroupIndex();
  const group=gi>=0?QZ.groups[gi]:null;
  $('#view').innerHTML=`
    <div class="quiz-head">
      <div class="quiz-meta">
        <button class="btn btn-ghost btn-sm" id="q-exit">← 退出</button>
        <b class="quiz-title">${esc(QZ.opt.title||'练习')}</b>
        ${group?`<span class="tag gold">第 ${gi+1}/${QZ.groups.length} 组 · ${typeName(group.type)}</span>`:`<span class="tag teal">${typeName(q.type)}</span>`}
        <span class="tag q-diff">${q.difficulty===1?'容易':q.difficulty===3?'较难':'中等'}</span>
        <div class="progress"><i id="q-bar" style="transform:scaleX(${(QZ.showPct||0)/100})"></i></div>
        <span class="num small muted"><b id="q-idx">${QZ.i+1}</b> / ${total}</span>
        <span class="star-pill" style="padding:4px 11px">${ICONS.star}<span class="num">${QZ.score}</span></span>
      </div>
      ${QZ.groups?.length>1?`<div class="group-steps">${QZ.groups.map((g,i)=>`<span class="${i<gi?'done':i===gi?'active':''}">${i<gi?'✓':i+1} ${typeName(g.type)}</span>`).join('')}</div>`:''}
    </div>
    <div id="q-stage"></div>
    <div class="combo" id="combo-el"></div>`;
  $('#q-exit').onclick=async()=>{if(await confirmDialog('退出练习？','本次作答不会生成报告，已答对的题会被记录。')){
    clearInterval(QZ.transitionTimer);go('home');}};
  const stage=$('#q-stage');
  ({single:renderSingle,multi:renderMulti,match:renderMatch,fill:renderFill}[q.type]||renderSingle)(stage,q);
  /* 进度条从上一题的刻度平滑推进（新节点先停在旧刻度，下一帧再过渡到新刻度） */
  if((QZ.showPct||0)!==pct){
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const bar=$('#q-bar');if(bar)bar.style.transform='scaleX('+(pct/100)+')';
    }));
  }
  QZ.showPct=pct;
}
function nextButtonLabel(){
  if(QZ.i===QZ.qs.length-1)return '查看结算 →';
  if(isGroupEnd()){
    const gi=currentGroupIndex();const ng=QZ.groups[gi+1];
    return `完成${typeName(QZ.groups[gi].type)}，进入${typeName(ng.type)} →`;
  }
  return '下一题 →';
}
function questionCard(q,inner,enterCls){
  return `<div class="q-card ${enterCls}">
    <div class="q-type-tag"><span class="tag teal">${esc(q.module)}</span>
      ${q.source?`<span class="tag" style="margin-left:6px">${esc(q.source)}</span>`:''}</div>
    <div class="q-stem">${q.stem}</div>${inner}
    <div class="feedback" id="q-fb"></div>
    <div class="quiz-actions">
      <span class="small muted" id="q-hint"></span>
      <button class="btn btn-primary" id="q-next" style="visibility:hidden">${nextButtonLabel()}</button>
    </div>
  </div>`;
}
function showFeedback(kind,title,analysis,userText,correctText){
  const fb=$('#q-fb');fb.className='feedback show '+kind;
  fb.innerHTML=`<h4>${title}</h4>
    ${correctText?`<div style="margin:4px 0"><b>正确答案：</b>${correctText}</div>`:''}
    ${userText?`<div class="small" style="margin:2px 0"><b>你的答案：</b>${userText}</div>`:''}
    <div class="analysis">${esc(analysis||'')}</div>`;
  const next=$('#q-next');next.style.visibility='visible';
  next.onclick=advanceFromQuestion;
}
function advanceFromQuestion(){
  clearInterval(QZ.transitionTimer);
  const boundary=isGroupEnd();
  const finishedGroup=QZ.groups?QZ.groups[currentGroupIndex()]:null;
  QZ.i++;
  if(QZ.i>=QZ.qs.length){finishQuiz();return;}
  if(boundary&&finishedGroup){renderGroupTransition(finishedGroup);return;}
  renderQuiz();
}
function renderGroupTransition(finishedGroup){
  const gi=QZ.groups.findIndex(g=>g===finishedGroup||(g.start===finishedGroup.start&&g.end===finishedGroup.end));
  const nextGroup=QZ.groups[gi+1];
  const st=QZ.typeStats[finishedGroup.type]||{t:finishedGroup.count,c:0,p:0,w:0};
  const pct=st.t?Math.round((st.c+st.p*.5)/st.t*100):0;
  let left=5;
  $('#view').innerHTML=`<div class="group-transition">
    <div class="gt-check">${ICONS.check}</div>
    <h2>${typeName(finishedGroup.type)}已完成</h2>
    <p>本组 ${st.t} 题 · 正确 ${st.c} 题${st.p?` · 半对 ${st.p} 题`:''}${st.w?` · 错误 ${st.w} 题`:''} · 正确率 ${pct}%</p>
    <div class="gt-next">下一组：<b>第 ${gi+2}/${QZ.groups.length} 组 · ${typeName(nextGroup.type)}</b>（${nextGroup.count} 题）</div>
    <button class="btn btn-primary btn-lg" id="gt-now">立即进入 <span id="gt-count">(${left}s)</span></button>
    <div class="small muted" style="margin-top:12px">倒计时结束后自动进入下一题型，也可以立即点击。</div>
  </div>`;
  const go=()=>{clearInterval(QZ.transitionTimer);renderQuiz();};
  $('#gt-now').onclick=go;
  QZ.transitionTimer=setInterval(()=>{left--;const el=$('#gt-count');if(el)el.textContent=`(${left}s)`;
    if(left<=0)go();},1000);
}
function recordAnswer(q,result,userAnswer,correctText){
  /* result: correct / partial / wrong */
  QZ.locked=true;
  const gain=result==='correct'?10:result==='partial'?5:0;
  QZ.score+=gain;
  if(result==='correct'){QZ.correct++;QZ.combo++;QZ.maxCombo=Math.max(QZ.maxCombo,QZ.combo);
    bumpStars(result==='correct'?2:1);comboFx();confettiSmall();}
  else{if(result==='partial')QZ.partial++;else QZ.wrong++;QZ.combo=0;}
  qStat('typeStats',q.type,result);qStat('modStats',q.module,result);
  /* 错题本 */
  const wrong=store.get('wrong',{});
  if(result==='correct'){if(wrong[q.id]){wrong[q.id].streak=(wrong[q.id].streak||0)+1;
      if(wrong[q.id].streak>=2)delete wrong[q.id];}}
  else{wrong[q.id]={qid:q.id,streak:0,at:Date.now(),last:userAnswer};}
  store.set('wrong',wrong);
  /* 答题流水 */
  const attempts=store.get('attempts',[]);
  attempts.push({id:uid('at'),questionId:q.id,grade:q.grade,module:q.module,type:q.type,
    userAnswer,result,score:gain,timeSpent:Math.round((Date.now()-QZ.startAt)/1000),createdAt:Date.now()});
  store.set('attempts',attempts.slice(-3000));
  QZ.details.push({qid:q.id,stem:q.stem.replace(/＿+/g,'____'),module:q.module,type:q.type,result,
    user:userText(userAnswer,q),correct:correctText||answerText(q),analysis:q.analysis,source:q.source});
}
function userText(a,q){
  if(a==null)return '（未作答）';
  if(q.type==='match')return Array.isArray(a)?a.map(p=>`${q.left[p[0]]}→${q.right[p[1]]}`).join('；'):'';
  if(Array.isArray(a))return a.join('、');
  return String(a);
}
function answerText(q){
  if(q.type==='single')return q.answer;
  if(q.type==='multi')return (q.answer||[]).join('、');
  if(q.type==='fill')return (q.answers||[]).map(a=>a[0]).join(' / ');
  if(q.type==='match')return (q.pairs||[]).map(p=>`${q.left[p[0]]}→${q.right[p[1]]}`).join('；');
  return '';
}
function comboFx(){
  if(QZ.combo===3||QZ.combo===5||QZ.combo%10===0){
    const el=$('#combo-el');if(!el)return;
    el.textContent=QZ.combo+' 连击！';el.classList.remove('show');void el.offsetWidth;el.classList.add('show');
  }
}

/* --- 单选 --- */
function renderSingle(stage,q){
  stage.innerHTML=questionCard(q,`<div class="opts">${q.options.map((o,i)=>`
    <button class="opt" style="--i:${i}" data-k="${o.key}" aria-label="选项${o.key}">
      <span class="key">${o.key}</span><span>${esc(o.text)}</span>
      <span class="mark"></span></button>`).join('')}</div>`,'q-enter-single');
  $$('.opt',stage).forEach(btn=>btn.onclick=()=>{
    if(QZ.locked)return;const k=btn.dataset.k;
    $$('.opt',stage).forEach(b=>b.classList.add('locked'));
    const right=q.answer;
    if(k===right){
      btn.classList.add('correct');btn.querySelector('.mark').innerHTML=`<svg class="mark-check" viewBox="0 0 24 24" width="26" height="26"><path d="M4 12l5 5L20 6" fill="none" stroke="#16a34a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      floatScore(btn,'+10');
      recordAnswer(q,'correct',k);
      showFeedback('good','回答正确 +10 分',q.analysis);
    }else{
      btn.classList.add('wrong');btn.querySelector('.mark').innerHTML=`<svg class="mark-cross" viewBox="0 0 24 24" width="24" height="24"><path d="M6 6l12 12M18 6L6 18" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/></svg>`;
      const rb=$(`.opt[data-k="${right}"]`,stage);rb.classList.add('correct');
      rb.querySelector('.mark').innerHTML=`<svg class="mark-check" viewBox="0 0 24 24" width="26" height="26"><path d="M4 12l5 5L20 6" fill="none" stroke="#16a34a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      recordAnswer(q,'wrong',k);
      showFeedback('bad','这题答错了',q.analysis,k,right+' '+(q.options.find(o=>o.key===right)?.text||''));
    }
  });
}
function floatScore(parent,txt){
  const s=document.createElement('span');s.className='float-score';s.textContent=txt;
  s.style.right='18px';s.style.top='10px';parent.appendChild(s);setTimeout(()=>s.remove(),900);
}

/* --- 多选 --- */
function renderMulti(stage,q){
  const cv=['cv-0','cv-1','cv-2','cv-3','cv-4'];
  stage.innerHTML=questionCard(q,`<div class="opts">${q.options.map((o,i)=>`
    <button class="opt" style="--i:${i}" data-k="${o.key}" aria-pressed="false">
      <span class="checkbox ${cv[i%5]}"><svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg></span>
      <span>${esc(o.text)}</span></button>`).join('')}</div>
    <div style="margin-top:18px"><button class="btn btn-primary" id="multi-submit">提交答案</button></div>`,'q-enter-multi');
  const picked=new Set();
  $$('.opt',stage).forEach(btn=>btn.onclick=()=>{
    if(QZ.locked)return;const k=btn.dataset.k;
    if(picked.has(k)){picked.delete(k);btn.classList.remove('sel');btn.setAttribute('aria-pressed','false');}
    else{picked.add(k);btn.classList.add('sel');btn.setAttribute('aria-pressed','true');}
  });
  $('#multi-submit').onclick=function(){
    if(QZ.locked)return;
    if(!picked.size){this.classList.add('shake-x');setTimeout(()=>this.classList.remove('shake-x'),450);toast('还没选呢，至少选一项','bad');return;}
    const ans=new Set(q.answer);const chosen=[...picked].sort();const right=[...ans].sort();
    const allRight=chosen.length===right.length&&chosen.every(k=>ans.has(k));
    const noWrong=chosen.every(k=>ans.has(k));
    let result,kind,title;
    if(allRight){result='correct';kind='good';title='全部选对 +10 分';}
    else if(noWrong){result='partial';kind='partial';title='少选了，得 5 分';}
    else{result='wrong';kind='bad';title='有多选或错选，得 0 分';}
    $$('.opt',stage).forEach(b=>{b.classList.add('locked');const k=b.dataset.k;
      if(ans.has(k))b.classList.add('correct');else if(picked.has(k))b.classList.add('wrong');});
    this.classList.add('is-loading');
    setTimeout(()=>{recordAnswer(q,result,chosen);showFeedback(kind,title,q.analysis,chosen.join('、'),right.join('、'));},350);
  };
}

/* --- 连线 --- */
const LINE_COLORS=['#14B8A6','#6366f1','#E4572E','#F2B544','#22C55E','#ec4899'];
function renderMatch(stage,q){
  stage.innerHTML=questionCard(q,`
    <div class="match-wrap" id="match-wrap">
      <svg class="match-svg" id="match-svg"></svg>
      <div class="match-col left">${q.left.map((t,i)=>`<div class="match-item left" style="--i:${i}" data-i="${i}">${esc(t)}</div>`).join('')}</div>
      <div class="match-col right">${q.right.map((t,i)=>`<div class="match-item right" style="--i:${i}" data-i="${i}">${esc(t)}</div>`).join('')}</div>
    </div>
    <div class="row" style="margin-top:18px;gap:10px">
      <button class="btn btn-primary" id="match-check">检查连线</button>
      <button class="btn btn-ghost" id="match-clear">清空全部</button>
      <span class="small muted">点左边再点右边，也可以按住拖过去；点连线可断开。</span>
    </div>`,'q-enter-match');
  const wrap=$('#match-wrap'),svg=$('#match-svg');
  let links=[];let selL=null;let drag=null;let moved=false;
  const NS='http://www.w3.org/2000/svg';
  function center(el){const w=wrap.getBoundingClientRect();const r=el.getBoundingClientRect();
    return {x:r.left-w.left+(el.classList.contains('left')?r.width:0),y:r.top-w.top+r.height/2,
      x2:r.left-w.left+(el.classList.contains('right')?0:r.width)};}
  function path(x1,y1,x2,y2){const dx=Math.max(40,Math.abs(x2-x1)*.45);return `M${x1},${y1} C${x1+dx},${y1} ${x2-dx},${y2} ${x2},${y2}`;}
  function draw(){
    svg.innerHTML='';
    links.forEach((ln,idx)=>{
      const a=wrap.querySelector(`.match-item.left[data-i="${ln.l}"]`);
      const b=wrap.querySelector(`.match-item.right[data-i="${ln.r}"]`);
      if(!a||!b)return;const ca=center(a),cb=center(b);const color=LINE_COLORS[idx%LINE_COLORS.length];
      const p=document.createElementNS(NS,'path');
      p.setAttribute('d',path(ca.x,ca.y,cb.x2,cb.y));p.setAttribute('class','match-line');
      p.setAttribute('stroke',color);p.dataset.idx=idx;
      const dot=document.createElementNS(NS,'circle');dot.setAttribute('cx',cb.x2);dot.setAttribute('cy',cb.y);
      dot.setAttribute('r','4.5');dot.setAttribute('fill',color);dot.setAttribute('class','match-dot');
      const g=document.createElementNS(NS,'g');g.append(p,dot);
      if(!QZ.locked)g.style.pointerEvents='auto';
      p.addEventListener('click',()=>{if(QZ.locked)return;removeLink(idx);});
      svg.appendChild(g);
    });
  }
  function removeLink(idx){const g=svg.children[idx];if(g){g.querySelectorAll('path').forEach(p=>p.classList.add('removing'));}
    setTimeout(()=>{links.splice(idx,1);refreshItems();draw();},180);}
  function connect(l,r){
    links=links.filter(x=>x.l!==l&&x.r!==r);
    links.push({l,r,color:LINE_COLORS[links.length%LINE_COLORS.length]});
    refreshItems();draw();
  }
  function refreshItems(){
    $$('.match-item.left',wrap).forEach(el=>{const i=+el.dataset.i;
      el.classList.toggle('linked',links.some(x=>x.l===i));el.classList.toggle('sel',selL===i);});
    $$('.match-item.right',wrap).forEach(el=>{const i=+el.dataset.i;
      el.classList.toggle('linked',links.some(x=>x.r===i));});
  }
  /* 点击 + 拖拽统一指针逻辑 */
  wrap.addEventListener('pointerdown',e=>{
    if(QZ.locked)return;const li=e.target.closest('.match-item.left');if(!li)return;
    moved=false;const w=wrap.getBoundingClientRect();
    drag={l:+li.dataset.i,x:e.clientX-w.left,y:e.clientY-w.top};
  });
  wrap.addEventListener('pointermove',e=>{
    if(!drag)return;const w=wrap.getBoundingClientRect();
    const x=e.clientX-w.left,y=e.clientY-w.top;if(Math.abs(x-drag.x)+Math.abs(y-drag.y)>10)moved=true;
    let tmp=$('#tmp-line');if(!tmp){tmp=document.createElementNS(NS,'path');tmp.id='tmp-line';
      tmp.setAttribute('class','match-line');tmp.setAttribute('stroke','var(--teal)');svg.appendChild(tmp);}
    const a=wrap.querySelector(`.match-item.left[data-i="${drag.l}"]`);const ca=center(a);
    tmp.setAttribute('d',path(ca.x,ca.y,x,y));
  });
  wrap.addEventListener('pointerup',e=>{
    if(!drag)return;const tmp=$('#tmp-line');if(tmp)tmp.remove();
    const ri=e.target.closest('.match-item.right');
    if(moved&&ri){connect(drag.l,+ri.dataset.i);selL=null;}
    else if(!moved){selL=(selL===drag.l?null:drag.l);refreshItems();}
    drag=null;
  });
  wrap.addEventListener('click',e=>{
    if(QZ.locked||drag)return;
    const ri=e.target.closest('.match-item.right');
    if(ri&&selL!=null){connect(selL,+ri.dataset.i);selL=null;}
  });
  $('#match-clear').onclick=()=>{if(QZ.locked)return;
    svg.querySelectorAll('g').forEach(g=>g.querySelectorAll('path').forEach(p=>p.classList.add('removing')));
    setTimeout(()=>{links=[];selL=null;refreshItems();draw();},200);};
  $('#match-check').onclick=function(){
    if(QZ.locked)return;
    if(links.length<q.left.length){toast('还有没连上的项目','gold');}
    const correctMap={};q.pairs.forEach(([l,r])=>correctMap[l]=r);
    let allRight=links.length===q.left.length;
    links.forEach(ln=>{ln.ok=correctMap[ln.l]===ln.r;if(!ln.ok)allRight=false;});
    QZ.locked=true;selL=null;refreshItems();
    /* 标记条目 */
    links.forEach(ln=>{
      const a=wrap.querySelector(`.left[data-i="${ln.l}"]`),b=wrap.querySelector(`.right[data-i="${ln.r}"]`);
      if(ln.ok){a?.classList.add('ok');b?.classList.add('ok');}
      else{a?.classList.add('bad');b?.classList.add('bad');}
    });
    draw();
    svg.querySelectorAll('g').forEach((g,idx)=>{const ln=links[idx];const p=g.querySelector('path');
      if(ln?.ok)p.classList.add('ok');else if(ln){p.classList.add('bad');setTimeout(()=>{g.style.opacity='.25';},500);}});
    const result=allRight?'correct':'wrong';
    recordAnswer(q,result,links.map(x=>[x.l,x.r]),answerText(q));
    if(allRight){showFeedback('good','全部连对 +10 分',q.analysis);}
    else{
      /* 正确虚线提示 */
      setTimeout(()=>{
        q.pairs.forEach(([l,r])=>{
          if(!links.some(x=>x.l===l&&x.r===r)){
            const a=wrap.querySelector(`.left[data-i="${l}"]`),b=wrap.querySelector(`.right[data-i="${r}"]`);
            const ca=center(a),cb=center(b);const p=document.createElementNS(NS,'path');
            p.setAttribute('d',path(ca.x,ca.y,cb.x2,cb.y));p.setAttribute('class','match-line hint');
            svg.appendChild(p);
          }
        });
      },650);
      showFeedback('bad','有连线不正确，灰色虚线是正确答案',q.analysis);
    }
  };
  requestAnimationFrame(draw);
  window.addEventListener('resize',function rs(){if(!QZ||QZ.qs[QZ.i]!==q){window.removeEventListener('resize',rs);return;}draw();});
}

/* --- 填空 --- */
function renderFill(stage,q){
  const n=(q.answers||[]).length;
  let bi=0;
  const stemHTML=esc(q.stem).replace(/＿{2,}|_{2,}/g,()=>`@@${bi++}@@`);
  const parts=stemHTML.split(/@@(\d+)@@/);
  let html='';
  for(let i=0;i<parts.length;i++){
    if(/^\d+$/.test(parts[i])){const idx=+parts[i];
      html+=`<span class="fill-box" style="--i:${idx}" data-b="${idx}"><input type="text" autocomplete="off" aria-label="第${idx+1}个空"></span>`;
    }else html+=parts[i];
  }
  stage.innerHTML=questionCard(q,`<div class="q-stem" style="margin-bottom:10px">${html}</div>
    <div class="fill-answer" id="fill-correct"></div>
    <div style="margin-top:16px"><button class="btn btn-primary" id="fill-submit">提交答案</button></div>`,'q-enter-fill');
  const inputs=$$('.fill-box input',stage);
  inputs.forEach((inp,i)=>{
    inp.addEventListener('focus',()=>inp.parentElement.classList.add('focus'));
    inp.addEventListener('blur',()=>inp.parentElement.classList.remove('focus'));
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();
      if(i<inputs.length-1)inputs[i+1].focus();else $('#fill-submit').click();}});
  });
  setTimeout(()=>inputs[0]?.focus(),80);
  $('#fill-submit').onclick=function(){
    if(QZ.locked)return;
    const vals=inputs.map(x=>x.value.trim());
    if(vals.some(v=>!v)){toast('还有空没填，填完再提交','gold');return;}
    const results=q.answers.map((acc,i)=>{const nv=norm(vals[i]);return acc.some(a=>norm(a)===nv);});
    const okCount=results.filter(Boolean).length;
    const all=okCount===n;const some=okCount>0;
    inputs.forEach((inp,i)=>{const box=inp.parentElement;box.classList.add(results[i]?'ok':'bad');inp.disabled=true;
      const mk=document.createElement('span');mk.className='fb-mark';
      mk.innerHTML=results[i]
        ?'<svg viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="3" stroke-linecap="round"><path d="M4 12l5 5L20 6"/></svg>'
        :'<svg viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      box.appendChild(mk);
    });
    const ansEl=$('#fill-correct');
    if(!all){
      ansEl.innerHTML='正确答案：'+q.answers.map((a,i)=>`<span class="ch" style="animation-delay:${i*60}ms">${esc(a[0])}</span>`).join('');
      ansEl.classList.add('typewriter');
    }
    const result=all?'correct':some?'partial':'wrong';
    this.classList.add('is-loading');
    setTimeout(()=>{recordAnswer(q,result,vals);
      if(all)showFeedback('good','全部填对 +10 分',q.analysis);
      else if(some)showFeedback('partial',`填对 ${okCount}/${n} 空，得 5 分`,q.analysis,vals.join('、'),answerText(q));
      else showFeedback('bad','这空先记下来，正确答案已给出',q.analysis,vals.join('、'),answerText(q));
    },400);
  };
}

/* ===== 14. 撒花 ===== */
let confettiRAF=null;
function confettiSmall(){confettiBurst(40);}
function confettiBurst(count=70){
  if(motionReduced())return;
  const cv=$('#confetti-canvas');if(!cv)return;const ctx=cv.getContext&&cv.getContext('2d');if(!ctx)return;
  cv.width=innerWidth;cv.height=innerHeight;
  const colors=['#14B8A6','#E4572E','#F2B544','#22C55E','#6366f1','#ec4899'];
  const ps=Array.from({length:count},()=>({x:innerWidth/2+(Math.random()-.5)*200,y:innerHeight*.35,
    vx:(Math.random()-.5)*7,vy:Math.random()*-9-3,s:6+Math.random()*7,c:colors[Math.floor(Math.random()*colors.length)],
    r:Math.random()*6,vr:(Math.random()-.5)*.3}));
  const t0=performance.now();
  (window.cancelAnimationFrame||clearTimeout)(confettiRAF);
  (function loop(t){
    ctx.clearRect(0,0,cv.width,cv.height);
    ps.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.28;p.r+=p.vr;
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.fillStyle=p.c;ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s*.6);ctx.restore();});
    if(t-t0<1600)confettiRAF=(window.requestAnimationFrame||(cb=>setTimeout(cb,16)))(loop);else ctx.clearRect(0,0,cv.width,cv.height);
  })(t0);
}

/* ===== 15. 结算 ===== */
function finishQuiz(){
  clearInterval(QZ.transitionTimer);
  const q=QZ;const total=q.qs.length;const maxScore=total*10;
  const pct=Math.round((q.correct+q.partial*.5)/total*100);
  const stars=pct>=90?3:pct>=70?2:pct>=50?1:0;
  const session={id:uid('ss'),createdAt:Date.now(),grade:store.get('user').grade,
    title:q.opt.title||'练习',total,correct:q.correct,partial:q.partial,wrong:q.wrong,
    score:q.score,maxScore,pct,stars,duration:Math.round((Date.now()-q.startAt)/1000),
    typeStats:q.typeStats,modStats:q.modStats,details:q.details,assignmentId:q.opt.assignmentId||null};
  const ss=store.get('sessions',[]);ss.push(session);store.set('sessions',ss.slice(-500));
  if(session.assignmentId)setTimeout(()=>cloudPushStudent(true),300);
  else cloudPushSoon();
  renderResult(session);
  if(stars>=2)setTimeout(()=>confettiBurst(90),200);
}
function renderResult(s){
  clearTimeout(QZ?.reportTimer);
  $('#view').innerHTML=`<div class="card result-hero">
    <h2>${s.pct>=90?'太棒了，掌握得很扎实！':s.pct>=70?'不错，继续保持！':s.pct>=50?'已经及格，错题再练一遍吧':'别灰心，错题就是进步的清单'}</h2>
    <div class="stars-big">${[1,2,3].map(i=>`<svg class="${i<=s.stars?'lit':''}" viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/></svg>`).join('')}</div>
    <div class="result-grid">
      ${statCard('得分',s.score+' / '+s.maxScore,'teal','star')}
      ${statCard('正确率',s.pct+'%','green','target')}
      ${statCard('用时',fmtTime(s.duration),'gold','cal')}
      ${statCard('错题',s.wrong+s.partial,'red','edit')}
    </div>
    <div class="row" style="justify-content:center;gap:12px;flex-wrap:wrap;margin-top:8px">
      <button class="btn btn-primary btn-lg" id="r-pdf">${ICONS.download} 生成 PDF 报告</button>
      <button class="btn btn-red" id="r-wrong">错题再练一遍</button>
      <button class="btn btn-ghost" id="r-home">返回首页</button>
    </div>
    <div class="small muted" style="margin-top:14px">报告将在 3 秒后自动生成，也可以立即点击上方按钮。</div>
  </div>`;
  let auto=setTimeout(()=>openReportProgress(s),3000);
  $('#r-pdf').onclick=()=>{clearTimeout(auto);openReportProgress(s);};
  $('#r-wrong').onclick=()=>{clearTimeout(auto);startQuiz({wrongOnly:true,count:20,title:'错题重练'});};
  $('#r-home').onclick=()=>{clearTimeout(auto);go('home');};
}

/* ===== 16. 错题本 / 报告中心 ===== */
/* ===== 16.5 按天聚合的每日报告 ===== */
function mergeStatInto(dst,src){
  if(!src)return;
  Object.entries(src).forEach(([k,b])=>{
    const a=dst[k]||(dst[k]={t:0,c:0,p:0,w:0});
    a.t+=b.t||0;a.c+=b.c||0;a.p+=b.p||0;a.w+=b.w||0;
  });
}
function dailyReport(dateStr){
  const u=store.get('user');if(!u)return null;
  const list=store.get('sessions',[]).filter(s=>s.grade===u.grade&&fmtDate(s.createdAt)===dateStr);
  if(!list.length)return null;
  const typeStats={},modStats={};
  list.forEach(s=>{mergeStatInto(typeStats,s.typeStats);mergeStatInto(modStats,s.modStats);});
  const sum=f=>list.reduce((a,s)=>a+(s[f]||0),0);
  const total=sum('total'),score=sum('score'),maxScore=sum('maxScore');
  const pct=maxScore?Math.round(score/maxScore*100):0;
  return {id:'day_'+dateStr,date:dateStr,daily:true,createdAt:list[list.length-1].createdAt,
    grade:u.grade,title:dateStr+' 每日学习报告',sessionCount:list.length,
    total,correct:sum('correct'),partial:sum('partial'),wrong:sum('wrong'),
    score,maxScore,pct,stars:pct>=90?3:pct>=70?2:pct>=50?1:0,duration:sum('duration'),
    typeStats,modStats,details:list.flatMap(s=>s.details||[]),assignmentId:null};
}
function dailyDates(){
  const u=store.get('user');if(!u)return [];
  return [...new Set(store.get('sessions',[]).filter(s=>s.grade===u.grade).map(s=>fmtDate(s.createdAt)))].sort().reverse();
}
function detailIsWrong(d){
  if(d.result)return d.result!=='correct';
  return String(d.user||'')!==String(d.correct||'');
}

function renderWrongBook(){
  const u=store.get('user');
  const wrong=store.get('wrong',{});
  const items=Object.values(wrong).filter(w=>w.streak<2)
    .map(w=>({w,q:bank().find(x=>x.id===w.qid)})).filter(x=>x.q&&x.q.grade===u.grade);
  /* 按模块统计薄弱分布 */
  const modCount={};
  items.forEach(({q})=>{modCount[q.module]=(modCount[q.module]||0)+1;});
  const weak=Object.entries(modCount).sort((a,b)=>b[1]-a[1]);
  $('#view').innerHTML=`<div class="page-head"><h2>错题本 · 错在哪一目了然</h2>
    <p>按模块统计薄弱点，每道题都能看到你的答案、正确答案和解析；同一题连对 2 次自动移出。</p></div>
    ${items.length?`
      <div class="card" style="margin-bottom:16px">
        <div class="small" style="font-weight:700;margin-bottom:10px">薄弱模块分布（按错题数）</div>
        <div class="row wrap" style="gap:9px">
          ${weak.map(([m,n],i)=>`<span class="tag ${i===0?'red':i===1?'gold':'teal'}" style="font-size:14px;padding:6px 13px">${esc(m)} · ${n} 题</span>`).join('')}
        </div>
        ${weak[0]?`<div class="small muted" style="margin-top:10px">建议优先复习「${esc(weak[0][0])}」，点下方按钮直接练错题。</div>`:''}
      </div>
      <div class="row-between" style="margin-bottom:14px">
        <span class="tag red">${items.length} 道待攻克</span>
        <button class="btn btn-red" id="wb-practice">${ICONS.target} 只用错题练习</button>
      </div>
      <div class="list-cards">${items.map(({q,w})=>`
        <div class="card wb-card" style="padding:16px 18px">
          <div class="row-between wrap" style="align-items:flex-start">
            <div class="row" style="gap:11px;align-items:flex-start">
              <span class="idx" style="margin-top:2px">${typeName(q.type).slice(0,1)}</span>
              <div>
                <div class="t" style="font-size:16.5px;line-height:1.7">${esc(q.stem.replace(/＿+/g,'____'))}</div>
                <div class="d" style="margin-top:5px">
                  <span class="tag teal" style="margin-right:6px">${esc(q.module)}</span>
                  <span class="tag" style="margin-right:6px">${typeName(q.type)}</span>
                  ${q.source?esc(q.source):''} · 连对 ${w.streak||0}/2
                </div>
              </div>
            </div>
          </div>
          <div style="margin-top:11px;padding:11px 14px;border-radius:11px;background:var(--paper-2);font-size:14.5px;line-height:1.85">
            <div style="color:var(--err)"><b>你的答案：</b>${esc(userText(w.last,q)||'（未作答）')}</div>
            <div style="color:#15803d"><b>正确答案：</b>${esc(answerText(q))}</div>
            <div class="muted"><b>解析：</b>${esc(q.analysis||'')}</div>
          </div>
        </div>`).join('')}
      </div>`
    :emptyHTML('错题本是空的','做完练习后，答错或半对的题会自动收集到这里，并显示正确答案与解析。','去首页练习','go-home')}`;
  const p=$('#wb-practice');if(p)p.onclick=()=>startQuiz({wrongOnly:true,count:20,title:'错题重练'});
  const gh=$('#go-home');if(gh)gh.onclick=()=>go('home');
}
function emptyHTML(title,desc,btnText,btnId){
  return `<div class="empty"><svg viewBox="0 0 160 120" fill="none" stroke="#14B8A6" stroke-width="3" stroke-linecap="round">
    <rect x="30" y="30" width="100" height="70" rx="8"/><path d="M50 52h60M50 68h40" stroke-width="4"/>
    <circle cx="112" cy="84" r="14" fill="var(--teal-soft)"/><path d="M106 84l4 4 8-9"/></svg>
    <h4>${esc(title)}</h4><p>${esc(desc)}</p>
    ${btnText?`<button class="btn btn-primary" id="${btnId||'empty-btn'}">${esc(btnText)}</button>`:''}</div>`;
}
let reportTab='day';
function renderReportCenter(){
  const u=store.get('user');
  const ss=store.get('sessions',[]).filter(s=>s.grade===u.grade).reverse();
  const dates=dailyDates();
  const today=todayStr();
  const todayRep=dailyReport(today);
  $('#view').innerHTML=`<div class="page-head"><h2>学习报告</h2>
    <p>每天的多次练习会汇总成<b>一份每日报告</b>；也可以查看每一次练习的单独报告。</p></div>
    ${todayRep?`<div class="announce" style="margin-bottom:16px">${ICONS.check}
      <div class="grow">今天已有 <b>${todayRep.sessionCount}</b> 次练习，正确率 <b>${todayRep.pct}%</b>，错题/半对 ${todayRep.wrong+todayRep.partial} 题。</div>
      <button class="btn btn-sm btn-primary" id="today-pdf">生成今日日报</button></div>`:''}
    <div class="tabs" id="rp-tabs">
      <button data-t="day" class="${reportTab==='day'?'active':''}">每日报告（${dates.length}）</button>
      <button data-t="once" class="${reportTab==='once'?'active':''}">单次练习（${ss.length}）</button>
    </div>
    <div id="rp-body"></div>`;
  $('#today-pdf')?.addEventListener('click',()=>openReportProgress(todayRep));
  $$('#rp-tabs button').forEach(b=>b.onclick=()=>{reportTab=b.dataset.t;
    $$('#rp-tabs button').forEach(x=>x.classList.toggle('active',x===b));drawRp();});
  function weakMod(s){
    const entries=Object.entries(s.modStats||{}).map(([m,v])=>({m,pct:v.t?Math.round((v.c+v.p*.5)/v.t*100):100,t:v.t}))
      .filter(x=>x.t).sort((a,b)=>a.pct-b.pct);
    return entries[0]&&entries[0].pct<80?entries[0]:null;
  }
  function drawRp(){
    const body=$('#rp-body');
    if(reportTab==='day'){
      body.innerHTML=dates.length?`<div class="list-cards">${dates.map(d=>{
        const r=dailyReport(d);if(!r)return '';const w=weakMod(r);
        return `<div class="item-row" data-day="${d}">
          <span class="idx">${ICONS.cal}</span>
          <div><div class="t">${d} 每日报告 · ${r.pct}%</div>
          <div class="d">${r.sessionCount} 次练习 · ${r.score}/${r.maxScore} 分 · 错题/半对 ${r.wrong+r.partial} 题 · 用时 ${fmtTime(r.duration)}
          ${w?` · 薄弱：<b style="color:var(--red)">${esc(w.m)} ${w.pct}%</b>`:''}</div></div>
          <button class="btn btn-sm btn-primary" data-day-pdf="${d}">${ICONS.download} PDF</button></div>`;
      }).join('')}</div>`
      :emptyHTML('还没有每日报告','完成当天第一次练习后，这里会按日期汇总成一份日报。','去练习','go-home');
      $$('[data-day-pdf]').forEach(b=>b.onclick=e=>{e.stopPropagation();openReportProgress(dailyReport(b.dataset.dayPdf));});
      $$('[data-day]').forEach(r=>r.onclick=()=>openReportProgress(dailyReport(r.dataset.day)));
    }else{
      body.innerHTML=ss.length?`<div class="list-cards">${ss.map(s=>`<div class="item-row" data-id="${s.id}">
        <span class="idx">${ICONS.chart}</span>
        <div><div class="t">${esc(s.title)} · ${s.pct}%</div>
        <div class="d">${fmtDate(s.createdAt)} · ${s.score}/${s.maxScore} 分 · 用时 ${fmtTime(s.duration)}</div></div>
        <button class="btn btn-sm btn-primary" data-pdf="${s.id}">${ICONS.download} PDF</button></div>`).join('')}</div>`
      :emptyHTML('还没有单次报告','完成一次练习后，这里会出现可下载的 PDF 报告。','去练习','go-home');
      $$('[data-pdf]').forEach(b=>b.onclick=e=>{e.stopPropagation();
        const s=ss.find(x=>x.id===b.dataset.pdf);openReportProgress(s);});
    }
    const gh=$('#go-home');if(gh)gh.onclick=()=>go('home');
  }
  drawRp();
}

/* ===== 17. 背诵录音 ===== */
function renderCheckin(v,params={}){
  const tab=params.tab||'recite';
  v.innerHTML=`<div class="page-head"><h2>背诵 · 打卡</h2><p>背一首、拍一张，坚持看得见。录音平时只存在这台设备；连上班级云同步后会加密传给老师试听（云端保留最近 2 条、超过 7 天自动清理），照片仍然只在本机。</p></div>
    <div class="tabs" id="ck-tabs">
      <button data-t="recite" class="${tab==='recite'?'active':''}">背诵录音</button>
      <button data-t="photo" class="${tab==='photo'?'active':''}">拍照打卡</button>
    </div><div id="ck-body"></div>`;
  $$('#ck-tabs button').forEach(b=>b.onclick=()=>{$$('#ck-tabs button').forEach(x=>x.classList.toggle('active',x===b));
    b.dataset.t==='recite'?reciteTab():photoTab();});
  tab==='photo'?photoTab():reciteTab();
}
function reciteContentList(){
  const u=store.get('user');const key=u.grade*2-1;
  const poems=[...(POEMS[key]||[]),...(POEMS[key+1]||[])];
  return poems.map(p=>({id:'poem_'+p.t,title:p.t,sub:`${p.d} · ${p.a}`}));
}
function reciteTab(){
  const body=$('#ck-body');const recs=store.get('recordings',[]).filter(r=>r.grade===store.get('user').grade)
    .sort((a,b)=>b.createdAt-a.createdAt);
  const contents=reciteContentList();
  body.innerHTML=`
    <div class="card" style="margin-bottom:16px">
      <div class="row-between wrap">
        <div><h3 style="margin-bottom:4px">选一篇开始背诵</h3>
        <div class="small muted">允许麦克风后即可录音；没有麦克风也可以上传录音文件。</div></div>
        <select id="rec-pick" class="filter-bar" style="min-width:220px">
          ${contents.map(c=>`<option value="${esc(c.id)}" data-title="${esc(c.title)}">${esc(c.title)} · ${esc(c.sub)}</option>`).join('')}
        </select>
        <button class="btn btn-red" id="rec-start">${ICONS.mic} 开始录音</button>
      </div>
    </div>
    <h3 class="section-title">我的录音（${recs.length}）</h3>
    <div id="rec-list">${recs.length?recs.map(recordingCard).join(''):
      emptyHTML('还没有背诵录音','选一首古诗，按下录音按钮，背完后可以自己回听，也可以等老师点评。')}</div>`;
  $('#rec-start').onclick=()=>{
    const sel=$('#rec-pick');const opt=sel.selectedOptions[0];
    openRecorder({contentId:sel.value,title:opt.dataset.title,grade:store.get('user').grade});
  };
  bindRecordingCards(body);
}
function recordingCard(r){
  return `<div class="audio-item" data-id="${r.id}">
    <div class="row-between wrap">
      <div><b class="song">${esc(r.title)}</b>
        <div class="small muted">${fmtDate(r.createdAt)} · ${fmtTime(r.duration)}
        ${r.selfReport?' · <span style="color:var(--green)">已自评：我背下来了</span>':' · 待自评'}</div></div>
      <div class="row">
        ${r.audioUp?'<span class="tag teal">已上传给老师</span>':''}
        ${r.rating?`<span class="tag gold">老师 ${'★'.repeat(r.rating)}</span>`:'<span class="tag">待老师点评</span>'}
        <button class="icon-btn rec-del" aria-label="删除录音">${ICONS.trash}</button>
      </div>
    </div>
    <audio controls preload="none" data-audio="${r.id}"></audio>
    <div class="row-between wrap" style="margin-top:8px">
      <label class="row small" style="gap:7px;cursor:pointer"><input type="checkbox" class="self-check" ${r.selfReport?'checked':''}> 我背下来了</label>
      ${r.comment?`<div class="small" style="color:var(--ink-2)">老师评语：${esc(r.comment)}</div>`:''}
    </div>
  </div>`;
}
function bindRecordingCards(root){
  $$('audio[data-audio]',root).forEach(async a=>{const u=await blobUrl(a.dataset.audio);if(u)a.src=u;});
  $$('.rec-del',root).forEach(b=>b.onclick=async()=>{
    const item=b.closest('.audio-item');const id=item.dataset.id;
    if(!await confirmDialog('删除这条录音？','删除后无法恢复。'))return;
    await blobDel('audio_'+id);
    store.set('recordings',store.get('recordings',[]).filter(r=>r.id!==id));
    /* 同步删掉云端这段录音，避免老师端还能听到 */
    if(CLOUD&&syncOn())CLOUD.deleteAudio(syncRoom(),syncSid(),id).catch(()=>{});
    toast('已删除','good');reciteTab();cloudPushSoon();
  });
  $$('.self-check',root).forEach(cb=>cb.onchange=()=>{
    const id=cb.closest('.audio-item').dataset.id;
    const rs=store.get('recordings',[]);const r=rs.find(x=>x.id===id);
    if(r){r.selfReport=cb.checked;store.set('recordings',rs);toast(cb.checked?'已标记“我背下来了”':'已取消自评','good');}
  });
}
function openRecorder({contentId,title,grade}){
  let mediaRec=null,chunks=[],stream=null,timer=0,sec=0,paused=false,audioBlob=null;
  let audioCtx=null,analyser=null,raf=0;
  modal({title:`背诵 · ${title}`,wide:true,cancelText:'关闭',okText:'保存这条录音',hideOk:true,
    body:`<div class="recorder">
      <div class="rec-time" id="rec-time">00:00</div>
      <div class="wave" id="wave">${Array.from({length:24},()=>'<i></i>').join('')}</div>
      <button class="rec-btn" id="rec-toggle" aria-label="开始或停止录音">${ICONS.mic}</button>
      <div class="rec-ctrls" id="rec-ctrls" style="visibility:hidden">
        <button class="btn btn-ghost btn-sm" id="rec-pause">暂停</button>
        <button class="btn btn-red btn-sm" id="rec-stop">停止</button>
      </div>
      <div id="rec-preview" class="hide" style="margin-top:16px">
        <audio controls id="rec-audio" style="width:100%"></audio>
        <div class="row" style="justify-content:center;margin-top:12px;gap:10px">
          <button class="btn btn-ghost" id="rec-redo">重录</button>
          <button class="btn btn-primary" id="rec-save">保存提交</button>
        </div>
      </div>
      <div class="poem-note" id="rec-fallback" style="display:none;text-align:left">
        <b>当前浏览器无法直接录音。</b><br>可能是没有麦克风权限，或直接双击打开文件时浏览器限制了录音。你可以用手机录好后上传：
        <div style="margin-top:10px"><input type="file" accept="audio/*" id="rec-file"></div>
      </div>
    </div>`,
    onOk:null});
  const close=$('#modal-root .modal-close');
  const cleanup=()=>{clearInterval(timer);cancelAnimationFrame(raf);if(stream)stream.getTracks().forEach(t=>t.stop());if(audioCtx)audioCtx.close().catch(()=>{});};
  close.addEventListener('click',cleanup);
  const wave=$('#wave');
  const waveBars=Array.from(wave.children);
  const waveVals=new Array(waveBars.length).fill(.18);
  let waveT=0;
  function tick(){sec++;$('#rec-time').textContent=fmtTime(sec);if(sec>=120){stop();toast('单条最长 2 分钟，已自动停止','gold');}}
  /* 声波用 transform:scaleY 驱动（GPU 合成，不触发布局重排），音量越大柱子越高 */
  function drawWave(){
    waveT+=0.085;
    let data=null;
    if(analyser){data=new Uint8Array(analyser.frequencyBinCount);analyser.getByteFrequencyData(data);}
    const paused=mediaRec&&mediaRec.state==='paused';
    for(let i=0;i<waveBars.length;i++){
      let target;
      if(data&&!paused){
        const v=data[Math.floor(i*data.length/waveBars.length)]/255;
        target=0.16+Math.pow(v,0.85)*0.88;
      }else{
        target=0.2+0.32*Math.abs(Math.sin(waveT+i*0.55))*(paused?0.35:0.75);
      }
      waveVals[i]+=(target-waveVals[i])*0.38;
      waveBars[i].style.transform='scaleY('+waveVals[i].toFixed(3)+')';
    }
    raf=requestAnimationFrame(drawWave);
  }
  async function start(){
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      let opts={};
      try{opts={audioBitsPerSecond:16000,mimeType:MediaRecorder.isTypeSupported('audio/webm;codecs=opus')?'audio/webm;codecs=opus':''};}catch(e){opts={};}
      mediaRec=new MediaRecorder(stream,opts);chunks=[];
      mediaRec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
      mediaRec.onstop=()=>{audioBlob=new Blob(chunks,{type:mediaRec.mimeType||'audio/webm'});showPreview();};
      audioCtx=new (window.AudioContext||window.webkitAudioContext)();
      const src=audioCtx.createMediaStreamSource(stream);analyser=audioCtx.createAnalyser();analyser.fftSize=128;src.connect(analyser);
      mediaRec.start();sec=0;timer=setInterval(tick,1000);drawWave();
      $('#rec-toggle').classList.add('recording');$('#rec-toggle').innerHTML=ICONS.stop;
      $('#rec-ctrls').style.visibility='visible';
    }catch(err){
      $('#rec-fallback').style.display='block';toast('无法使用麦克风，可上传录音文件','bad');
    }
  }
  function pause(){if(!mediaRec)return;
    if(mediaRec.state==='recording'){mediaRec.pause();clearInterval(timer);$('#rec-pause').textContent='继续';}
    else{mediaRec.resume();timer=setInterval(tick,1000);$('#rec-pause').textContent='暂停';}}
  function stop(){if(!mediaRec)return;
    if(mediaRec.state!=='inactive')mediaRec.stop();
    clearInterval(timer);cancelAnimationFrame(raf);wave.classList.add('collapse');
    $('#rec-toggle').classList.remove('recording');$('#rec-toggle').innerHTML=ICONS.check;
    $('#rec-ctrls').style.visibility='hidden';if(stream)stream.getTracks().forEach(t=>t.stop());}
  function showPreview(){
    wave.classList.remove('live');$('#rec-preview').classList.remove('hide');
    const u=URL.createObjectURL(audioBlob);$('#rec-audio').src=u;
  }
  $('#rec-toggle').onclick=()=>{if(mediaRec&&mediaRec.state==='recording')stop();else if(!audioBlob)start();};
  $('#rec-stop').onclick=stop;$('#rec-pause').onclick=pause;
  $('#rec-redo').onclick=()=>{audioBlob=null;sec=0;$('#rec-time').textContent='00:00';
    $('#rec-preview').classList.add('hide');wave.classList.remove('collapse');wave.classList.add('live');
    $('#rec-toggle').innerHTML=ICONS.mic;start();};
  $('#rec-file').onchange=e=>{const f=e.target.files[0];if(!f)return;audioBlob=f;sec=0;
    $('#rec-preview').classList.remove('hide');$('#rec-audio').src=URL.createObjectURL(f);
    $('#rec-time').textContent='文件';};
  $('#rec-save').onclick=async()=>{
    if(!audioBlob){toast('还没有录音','bad');return;}
    const id=uid('rec');await blobPut('audio_'+id,audioBlob);
    const recs=store.get('recordings',[]);
    const item={id,contentId,title,grade, duration:sec||Math.round(audioBlob.size/16000),
      createdAt:Date.now(),rating:null,comment:'',selfReport:false,size:audioBlob.size,audioUp:false};
    recs.push(item);
    store.set('recordings',recs);cleanup();$('#modal-root').innerHTML='';
    toast('录音已保存，正在上传给老师…','good');
    if(currentView==='checkin')reciteTab();
    /* 音频本身也加密上传，老师端可直接播放 */
    uploadRecAudio(item,audioBlob).then(r=>{
      if(r)toast('录音已加密上传，老师可以听了','good');
      else if(syncOn())toast('录音保存在本机，云端上传失败','gold');
    });
  };
  wave.classList.add('live');
}

/* ===== 18. 拍照打卡 ===== */
let calCursor=new Date();
function photoTab(){
  const body=$('#ck-body');
  const checkins=store.get('checkins',{});
  const streak=calcStreak(checkins);const month=todayStr().slice(0,7);
  const monthCount=Object.keys(checkins).filter(d=>d.startsWith(month)).length;
  const total=Object.keys(checkins).length;
  body.innerHTML=`
    <div class="stat-grid" style="margin-bottom:16px">
      ${statCard('本月打卡',monthCount+' 天','teal','cal')}
      ${statCard('连续打卡',streak+' 天','red','award')}
      ${statCard('累计打卡',total+' 天','gold','star')}
      ${statCard('徽章',(streak>=30?2:streak>=7?1:0)+' 枚','green','award')}
    </div>
    <div class="badge-row">
      <div class="badge ${total>=7?'got':''}"><span class="b-ic">${ICONS.award}</span><div><b>七日不辍</b><div class="small">累计打卡 7 天</div></div></div>
      <div class="badge ${total>=30?'got':''}"><span class="b-ic">${ICONS.star}</span><div><b>月满书房</b><div class="small">累计打卡 30 天</div></div></div>
    </div>
    <div class="card">
      <div class="cal-head">
        <button class="btn btn-ghost btn-sm" id="cal-prev">← 上月</button>
        <b id="cal-title"></b>
        <button class="btn btn-ghost btn-sm" id="cal-next">下月 →</button>
      </div>
      <div class="cal-grid" id="cal-grid"></div>
      <div class="row" style="margin-top:16px;gap:10px;flex-wrap:wrap">
        <button class="btn btn-primary" id="ck-camera">${ICONS.camera} 拍照打卡</button>
        <label class="btn btn-ghost" style="cursor:pointer">${ICONS.upload} 上传照片
          <input type="file" accept="image/*" hidden id="ck-upload"></label>
        <span class="small muted">照片压缩后仅保存在本机浏览器。</span>
      </div>
    </div>`;
  renderCalendar();
  $('#cal-prev').onclick=()=>{calCursor.setMonth(calCursor.getMonth()-1);renderCalendar();};
  $('#cal-next').onclick=()=>{calCursor.setMonth(calCursor.getMonth()+1);renderCalendar();};
  $('#ck-camera').onclick=openCamera;
  $('#ck-upload').onchange=e=>{const f=e.target.files[0];if(f)compressImage(f).then(saveCheckin);};
}
function calcStreak(checkins){
  let d=new Date();let n=0;
  if(!checkins[todayStr(d)])d.setDate(d.getDate()-1);
  while(checkins[todayStr(d)]){n++;d.setDate(d.getDate()-1);}
  return n;
}
function renderCalendar(){
  const y=calCursor.getFullYear(),m=calCursor.getMonth();
  $('#cal-title').textContent=`${y} 年 ${m+1} 月`;
  const first=new Date(y,m,1);const startWeek=(first.getDay()+6)%7;
  const days=new Date(y,m+1,0).getDate();const prevDays=new Date(y,m,0).getDate();
  const checkins=store.get('checkins',{});const today=todayStr();
  let cells=['一','二','三','四','五','六','日'].map(w=>`<div class="dow">${w}</div>`).join('');
  for(let i=0;i<42;i++){
    let day,cur=new Date(y,m,1),other=false;
    if(i<startWeek){day=prevDays-startWeek+i+1;cur=new Date(y,m-1,day);other=true;}
    else if(i>=startWeek+days){day=i-startWeek-days+1;cur=new Date(y,m+1,day);other=true;}
    else day=i-startWeek+1;
    const ds=todayStr(cur);const done=!!checkins[ds];
    cells+=`<button class="cal-day ${other?'other':''} ${ds===today?'today':''} ${done?'done':''}" data-d="${ds}">
      <span>${day}</span>${done?'<span class="mini-dot"></span>':''}
      ${done?`<span class="stamp-mini"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg></span>`:''}
    </button>`;
  }
  const grid=$('#cal-grid');grid.innerHTML=cells;
  $$('.cal-day',grid).forEach(c=>c.onclick=()=>dayDetail(c.dataset.d));
}
async function dayDetail(ds){
  const ck=store.get('checkins',{})[ds];
  let photo='';
  if(ck?.photoKey)photo=await blobUrl(ck.photoKey);
  const dr=dailyReport(ds);
  modal({title:ds+(ds===todayStr()?'（今天）':''),
    body:`${dr?`<button class="btn btn-primary btn-block" id="day-report" style="margin-bottom:14px">
        ${ICONS.chart} 查看当日学习报告（${dr.total} 题 · 正确率 ${dr.pct}%）</button>`:''}
      ${ck?`${photo?`<img class="photo-view" src="${photo}" alt="打卡照片">`:'<div class="empty">当天没有照片</div>'}
      <div class="field"><label>今日心得</label><textarea id="day-note" maxlength="30" placeholder="最多 30 字">${esc(ck.note||'')}</textarea></div>`
      :`<div class="empty"><h4>这一天还没有打卡</h4><p>拍一张作业、课本或书桌照片，记录坚持。${dr?'<br>当天已有练习记录，可点上方按钮查看日报。':''}</p></div>`}`,
    okText:ck?'保存心得':'去拍照',cancelText:'关闭',
    onOk:root=>{
      if(ck){const note=$('#day-note',root).value.slice(0,30);const all=store.get('checkins',{});
        all[ds].note=note;store.set('checkins',all);cloudPushSoon();toast('心得已保存','good');}
      else{openCamera();}
      return true;
    }});
  const rb=$('#day-report');
  if(rb)rb.onclick=()=>{$('#modal-root').innerHTML='';openReportProgress(dr);};
}
function openCamera(){
  let stream=null;
  modal({title:'拍照打卡',wide:true,okText:'使用照片',cancelText:'取消',
    body:`<div class="camera-frame"><video id="cam-video" autoplay playsinline muted></video>
      <div class="frame-corner"></div></div>
      <div class="small muted center" style="margin-top:8px">若摄像头打不开，请用下方“上传照片”。</div>
      <div class="center" style="margin-top:10px"><label class="btn btn-ghost btn-sm" style="cursor:pointer">${ICONS.upload} 改为上传<input type="file" accept="image/*" hidden id="cam-file"></label></div>`,
    onOk:async root=>{
      const video=$('#cam-video',root);
      if(!video.videoWidth){toast('摄像头未就绪，请改用上传','bad');return false;}
      const flash=document.createElement('div');flash.className='shutter-flash fire';document.body.appendChild(flash);
      setTimeout(()=>flash.remove(),200);
      const cv=document.createElement('canvas');const scale=Math.min(1,1280/video.videoWidth);
      cv.width=video.videoWidth*scale;cv.height=video.videoHeight*scale;
      cv.getContext('2d').drawImage(video,0,0,cv.width,cv.height);
      const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.82));
      stop();await saveCheckin(blob);return true;
    }});
  const stop=()=>{if(stream)stream.getTracks().forEach(t=>t.stop());};
  $('#modal-root .modal-close').addEventListener('click',stop);
  navigator.mediaDevices?.getUserMedia({video:{facingMode:'environment'},audio:false}).then(s=>{
    stream=s;const v=$('#cam-video');if(v)v.srcObject=s;
  }).catch(()=>{toast('无法打开摄像头，请上传照片','gold');});
  setTimeout(()=>{const f=$('#cam-file');if(f)f.onchange=e=>{stop();if(e.target.files[0])compressImage(e.target.files[0]).then(saveCheckin);$('#modal-root').innerHTML='';};},60);
}
async function compressImage(file){
  const img=await new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=rej;im.src=URL.createObjectURL(file);});
  const max=1280;const scale=Math.min(1,max/Math.max(img.width,img.height));
  const cv=document.createElement('canvas');cv.width=img.width*scale;cv.height=img.height*scale;
  const ctx=cv.getContext('2d');ctx.drawImage(img,0,0,cv.width,cv.height);
  /* 日期水印 */
  const fs=Math.max(14,cv.width/42);ctx.font=`${fs}px sans-serif`;
  const text=`${todayStr()} 语文小书房`;const tw=ctx.measureText(text).width;
  ctx.fillStyle='rgba(0,0,0,.32)';ctx.fillRect(cv.width-tw-fs*1.4,cv.height-fs*2.2,tw+fs*1.2,fs*1.7);
  ctx.fillStyle='rgba(255,255,255,.92)';ctx.fillText(text,cv.width-tw-fs*.7,cv.height-fs*.85);
  let q=.82,blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',q));
  while(blob.size>200*1024&&q>.4){q-=.1;blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',q));}
  return blob;
}
async function saveCheckin(blob){
  if(!blob)return;
  const ds=todayStr();const key='photo_'+ds+'_'+Date.now().toString(36);
  await blobPut(key,blob);
  const all=store.get('checkins',{});
  const existed=all[ds];
  all[ds]=Object.assign({note:''},existed,{photoKey:key,createdAt:Date.now()});
  store.set('checkins',all);
  cloudPushSoon();
  toast('打卡成功，印章已盖上！','good');
  if(currentView==='checkin')photoTab();
  const dr=dailyReport(ds);
  if(dr){setTimeout(async()=>{
    if(await confirmDialog('打卡成功，要不要看看今日报告？',`今天已练习 ${dr.sessionCount} 次，正确率 ${dr.pct}%，错题/半对 ${dr.wrong+dr.partial} 题。`,`生成 ${ds} 日报`)){
      openReportProgress(dr);
    }
  },450);}
}

/* ===== 19. PDF 报告 ===== */
function buildReportHTML(s){
  const u=store.get('user');
  const recs=store.get('recordings',[]);const myRecs=recs.filter(r=>r.grade===u.grade);
  const checkins=store.get('checkins',{});const month=todayStr().slice(0,7);
  const monthDays=Object.keys(checkins).filter(d=>d.startsWith(month)).length;
  const streak=calcStreak(checkins);
  const typeRows=[['single','单选题'],['multi','多选题'],['match','连线题'],['fill','填空题']].map(([k,n])=>{
    const st=s.typeStats[k]||{t:0,c:0,p:0};const pct=st.t?Math.round((st.c+st.p*.5)/st.t*100):0;
    return {n,pct,t:st.t};
  });
  const mods=['字词','日积月累','课文要点','古诗','必背段落'];
  const modRows=mods.map(m=>{const st=s.modStats[m]||{t:0,c:0,p:0};
    return {m,pct:st.t?Math.round((st.c+st.p*.5)/st.t*100):null,t:st.t};});
  const wrongs=(s.details||[]).filter(detailIsWrong).slice(0,15);
  const suggestions=buildSuggestions(s);
  const no='YW-'+s.id.slice(-6).toUpperCase();
  return `<div class="report-sheet">
    <div class="report-cover">
      <div style="display:flex;align-items:center;justify-content:center;gap:12px">${logoSVG(46)}<h1>${s.daily?'语文每日学习报告':'语文学习报告'}</h1></div>
      <div class="r-sub">语文小书房 · 背一篇 记一字 日拱一卒</div>
    </div>
    <div class="report-info">
      <div><b>姓名：</b>${esc(u.name)}</div><div><b>年级班级：</b>${u.grade}年级${termName(u.term||defaultTerm())} ${esc(u.className||'')}</div>
      <div><b>日期：</b>${s.date||fmtDate(s.createdAt)}</div>
      <div><b>${s.daily?'当日练习次数：':'练习：'}</b>${s.daily?(s.sessionCount+' 次'):esc(s.title)}</div>
      <div><b>总用时：</b>${fmtTime(s.duration)}</div>
      <div><b>报告编号：</b>${no}</div>
    </div>

    <h2>一、${s.daily?'当日总览':'本次总览'}</h2>
    <div class="r-kpi">
      <div><div class="v">${s.score}</div><div>得分（满分 ${s.maxScore}）</div></div>
      <div><div class="v">${s.pct}%</div><div>正确率</div></div>
      <div><div class="v">${'★'.repeat(s.stars)}${'☆'.repeat(3-s.stars)}</div><div>星级</div></div>
      <div><div class="v">${s.wrong+s.partial}</div><div>错题/半对</div></div>
    </div>
    <p class="small" style="color:#6b7280">超过本班约 ${clamp(Math.round(s.pct*.9+Math.random()*8),1,99)}% 的同学（本地模拟统计，仅供鼓励参考）。</p>

    <h2>二、题型表现</h2>
    ${typeRows.map(r=>`<div class="bar-row"><span>${r.n}</span>
      <div class="bar-track"><div class="bar-fill ${r.pct<60?'bad':''}" style="width:${r.pct}%"></div></div>
      <span class="num">${r.t?r.pct+'%':'未练'}</span></div>`).join('')}
    <p class="small" style="color:#4b5563;margin-top:6px">${typeComment(typeRows)}</p>

    <h2>三、知识模块掌握度</h2>
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:10px 0">
      ${modRows.map(r=>`<div style="text-align:center;border:1px solid #e5e7eb;border-radius:10px;padding:10px 4px;
        background:${r.pct==null?'#f9fafb':r.pct>=80?'#dcfce7':r.pct>=60?'#fef9c3':'#fee2e2'}">
        <div style="font-weight:800;font-size:18px;color:#1E3A5F">${r.pct==null?'—':r.pct+'%'}</div>
        <div class="small">${r.m}</div><div class="small" style="color:#9ca3af">${r.t}题</div></div>`).join('')}
    </div>

    <h2>四、错题清单（最多 15 条）</h2>
    ${wrongs.length?`<table class="r-table"><thead><tr><th style="width:30%">题目</th><th>你的答案</th><th>正确答案</th><th>解析 / 出处</th></tr></thead>
      <tbody>${wrongs.map(d=>`<tr><td><span class="tag teal" style="margin-bottom:4px">${esc(d.module||'')}</span><br>${esc(d.stem)}</td><td>${esc(d.user)}</td><td style="color:#15803d">${esc(d.correct)}</td>
      <td>${esc(d.analysis||'')}<div class="small" style="color:#9ca3af">${esc(d.source||'')}</div></td></tr>`).join('')}</tbody></table>
      ${(s.details||[]).filter(detailIsWrong).length>15?`<p class="small" style="margin-top:6px">其余错题可在“错题本”中继续练习。</p>`:''}`
      :`<p>${s.daily?'当天':'本次'}没有错题，全部答对，继续保持！</p>`}

    <h2>五、背诵与打卡</h2>
    <div class="r-kpi">
      <div><div class="v">${myRecs.length}</div><div>累计录音</div></div>
      <div><div class="v">${Math.round(myRecs.reduce((a,r)=>a+(r.duration||0),0)/60)}分</div><div>录音总时长</div></div>
      <div><div class="v">${monthDays}</div><div>本月打卡</div></div>
      <div><div class="v">${streak}</div><div>连续天数</div></div>
    </div>

    <h2>六、学习建议</h2>
    <ol style="padding-left:22px;line-height:2">${suggestions.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>

    <h2>七、老师评语</h2>
    <div class="sign-lines">
      <div><div class="line"></div><div class="small" style="color:#6b7280">教师签名 / 日期</div></div>
      <div><div class="line"></div><div class="small" style="color:#6b7280">家长签名 / 日期</div></div>
    </div>
    <div class="r-footer">语文小书房 · 本报告由系统自动生成 · 报告编号 ${no}</div>
  </div>`;
}
function typeComment(rows){
  const valid=rows.filter(r=>r.t);if(!valid.length)return '本次没有有效题型数据。';
  const weak=[...valid].sort((a,b)=>a.pct-b.pct)[0];
  return weak.pct>=80?'各题型发挥稳定，注意保持书写与默写的准确度。':
    `相对薄弱的是「${weak.n}」（${weak.pct}%），建议回到专项练习多练几组，并结合解析弄懂错因。`;
}
function buildSuggestions(s){
  const out=[];
  const mods=Object.entries(s.modStats).map(([m,v])=>({m,pct:v.t?Math.round((v.c+v.p*.5)/v.t*100):100,t:v.t}))
    .filter(x=>x.t).sort((a,b)=>a.pct-b.pct);
  const weak=mods[0];
  const wrongPoems=[...new Set(s.details.filter(d=>d.module==='古诗'&&d.result!=='correct').map(d=>(d.source||'').replace(/^《|》.*$/g,'')))].slice(0,2);
  if(weak&&weak.pct<80){
    if(weak.m==='古诗')out.push(`古诗模块正确率 ${weak.pct}%，建议每天早读朗读${wrongPoems.length?wrongPoems.map(t=>'《'+t+'》').join('、'):'本学期古诗'} 3 遍，先读准字音，再尝试默写易错字。`);
    else out.push(`「${weak.m}」模块正确率 ${weak.pct}%，建议回到该模块做一组专项练习，答错的题对照解析讲给家长听一遍。`);
  }else out.push('各模块掌握较均衡，建议保持每天 10 分钟早读，滚动复习已背古诗。');
  const fill=s.typeStats.fill;
  if(fill&&fill.t&&(fill.c+fill.p*.5)/fill.t<.8)out.push('填空题失分较多，建议背诵时边读边写，重点记诗句中的易错字、通假字和标点停顿。');
  const match=s.typeStats.match;
  if(match&&match.t&&(match.c+match.p*.5)/match.t<.8)out.push('连线题还不熟练，建议用“诗名—作者—朝代”三列卡片自己动手连一连，建立文学常识网络。');
  if(out.length<3)out.push('坚持错题本重练：同一题连续答对 2 次后会自动移出错题本，每周清理一次错题效果更好。');
  return out.slice(0,3);
}
function loadLib(src){
  return new Promise((res,rej)=>{const sc=document.createElement('script');sc.src=src;sc.onload=res;sc.onerror=rej;document.head.appendChild(sc);});
}
async function openReportProgress(s){
  const datePart=(s.date? s.date.replace(/-/g,'') : todayStr().replace(/-/g,''));
  const fileName=`${s.daily?'语文日报':'语文报告'}_${store.get('user').name}_${store.get('user').grade}年级_${datePart}.pdf`;
  modal({title:'正在生成报告',hideOk:true,cancelText:'关闭',body:`
    <div class="report-loading center" style="padding:10px">
      <div class="book"></div>
      <div class="ring" id="r-ring" data-p="0%"></div>
      <div id="r-step" class="small">正在整理错题…</div>
      <div class="small muted" style="margin-top:8px">若离线或组件加载失败，将自动改用“打印 / 另存为 PDF”。</div>
    </div>`});
  const setP=(p,txt)=>{const ring=$('#r-ring');if(ring){ring.style.setProperty('--p',p+'%');ring.dataset.p=p+'%';}$('#r-step')&&($('#r-step').textContent=txt);};
  const html=buildReportHTML(s);
  const root=$('#print-root');root.innerHTML=html;
  try{
    setP(25,'正在统计题型与模块…');
    if(!window.jspdf)await loadLib('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    setP(55,'正在渲染报告版面…');
    if(!window.html2canvas)await loadLib('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    const node=root.querySelector('.report-sheet');
    const canvas=await html2canvas(node,{scale:2,backgroundColor:'#ffffff',useCORS:true});
    setP(80,'正在分页并生成 PDF…');
    const {jsPDF}=window.jspdf;const pdf=new jsPDF('p','mm','a4');
    const pw=210,ph=297;const pageHpx=canvas.width*ph/pw;
    let rendered=0,page=0;
    while(rendered<canvas.height){
      const sliceH=Math.min(pageHpx,canvas.height-rendered);
      const pc=document.createElement('canvas');pc.width=canvas.width;pc.height=sliceH;
      pc.getContext('2d').drawImage(canvas,0,rendered,canvas.width,sliceH,0,0,canvas.width,sliceH);
      const img=pc.toDataURL('image/jpeg',.92);
      if(page>0)pdf.addPage();
      pdf.addImage(img,'JPEG',0,0,pw,sliceH*pw/canvas.width);
      rendered+=sliceH;page++;
    }
    pdf.save(fileName);
    setP(100,'报告已生成');
    store.set('reports',[...store.get('reports',[]),{id:s.id,createdAt:Date.now(),fileName}]);
    setTimeout(()=>{$('#modal-root').innerHTML='';toast('PDF 已开始下载','good');},700);
  }catch(err){
    console.warn('PDF 组件失败，降级打印',err);
    setP(100,'已切换为打印模式');
    setTimeout(()=>{
      $('#modal-root').innerHTML='';
      toast('在打印窗口选择“另存为 PDF”即可','gold');
      window.print();
    },500);
  }
}

/* ===== 20. 学生「我的」 ===== */
function renderMe(v){
  const u=store.get('user');
  const ss=store.get('sessions',[]);const wrong=Object.keys(store.get('wrong',{})).length;
  const recs=store.get('recordings',[]).length;const days=Object.keys(store.get('checkins',{})).length;
  v.innerHTML=`
    <div class="card" style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-bottom:18px">
      <span style="width:76px;height:76px">${avatarSVG(u.avatar||0)}</span>
      <div class="grow"><h2 style="font-size:24px">${esc(u.name)}</h2>
      <div class="muted">${u.grade}年级${termName(u.term||defaultTerm())} ${esc(u.className||'')} · ${esc(u.textbook||'统编版')}</div></div>
      <span class="star-pill">${ICONS.star} ${store.get('stars',0)} 颗星</span>
    </div>
    <div class="stat-grid">
      ${statCard('完成练习',ss.length,'teal','target')}
      ${statCard('错题记录',wrong,'red','edit')}
      ${statCard('背诵录音',recs,'gold','mic')}
      ${statCard('打卡天数',days,'green','cal')}
    </div>
    <h3 class="section-title">学习内容</h3>
    <div class="quick-grid">
      <button class="quick" id="me-wrong"><span class="q-ic" style="background:var(--red-soft);color:var(--red)">${ICONS.edit}</span>错题本</button>
      <button class="quick" id="me-report"><span class="q-ic" style="background:var(--teal-soft);color:var(--teal-d)">${ICONS.chart}</span>报告中心</button>
      <button class="quick" id="me-rec"><span class="q-ic" style="background:var(--gold-soft);color:#8a5a00">${ICONS.mic}</span>我的录音</button>
      <button class="quick" id="me-ck"><span class="q-ic" style="background:var(--green-soft);color:#15803d">${ICONS.camera}</span>打卡日历</button>
    </div>
    <h3 class="section-title">数据管理</h3>
    <div class="card">
      <p class="small muted" style="margin-bottom:14px">所有数据只保存在当前浏览器。清理浏览器数据会删除记录，可请老师在老师端导出题库备份。</p>
      <div class="row wrap" style="gap:10px">
        <button class="btn btn-ghost" id="me-clear-wrong">清空错题本</button>
        <button class="btn btn-danger-ghost" id="me-reset">重置答题进度</button>
        <button class="btn btn-ghost" id="me-switch">${ICONS.logout} 切换身份</button>
      </div>
    </div>
    <h3 class="section-title">隐私与协议</h3>
    <div class="card">
      <p class="small muted" style="margin-bottom:14px;line-height:1.8">可以导出你的学习记录，或删除本机保存的姓名、班级、答题、报告、打卡和录音。开启班级云同步时，记录会用班级码加密后上传，删除本机数据不会自动删除云端记录，可在连接班级后一并删除。</p>
      <div class="row wrap" style="gap:10px">
        <a class="btn btn-ghost" href="隐私政策.html" target="_blank" rel="noopener">隐私政策</a>
        <a class="btn btn-ghost" href="用户协议.html" target="_blank" rel="noopener">用户协议</a>
        <button class="btn btn-ghost" id="me-export">导出我的数据</button>
        <button class="btn btn-danger-ghost" id="me-delete">删除我的全部数据</button>
      </div>
    </div>`;
  $('#me-wrong').onclick=renderWrongBook;
  $('#me-report').onclick=renderReportCenter;
  $('#me-rec').onclick=()=>go('checkin',{tab:'recite'});
  $('#me-ck').onclick=()=>go('checkin',{tab:'photo'});
  $('#me-switch').onclick=switchIdentity;
  $('#me-clear-wrong').onclick=async()=>{if(await confirmDialog('清空错题本？','错题记录会全部删除，答题流水不受影响。')){store.set('wrong',{});toast('错题本已清空','good');renderMe(v);}};
  $('#me-reset').onclick=async()=>{if(await confirmDialog('重置答题进度？','将删除练习记录、报告、星星和错题，录音与照片保留。建议先让老师导出备份。','确认重置')){
    store.set('attempts',[]);store.set('sessions',[]);store.set('wrong',{});store.set('stars',0);
    toast('答题进度已重置','good');renderMe(v);}};
  $('#me-export').onclick=exportMyData;
  $('#me-delete').onclick=deleteMyData;
}
function exportMyData(){
  const keys=['user','studentProfile','attempts','wrong','stars','sessions','recordings','checkins','reports','assignments','settings'];
  const data={};
  keys.forEach(k=>{const val=store.get(k,null);if(val!=null)data[k]=val;});
  const payload={app:'语文小书房',version:1,exportedAt:new Date().toISOString(),
    note:'不含录音、照片等二进制媒体文件（它们保存在本机浏览器数据库中）。',data};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download='语文小书房_我的数据_'+todayStr().replace(/-/g,'')+'.json';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
  toast('数据已导出为 JSON 文件','good');
}
async function deleteMyData(){
  const ok=await confirmDialog('删除我的全部数据？','将删除本机的姓名与班级档案、答题记录、学习报告、错题、打卡、录音和照片，且无法恢复。建议先点“导出我的数据”。','确认删除');
  if(!ok)return;
  const ok2=await confirmDialog('最后确认','删除后需要重新填写信息才能继续使用。确定全部删除吗？','全部删除');
  if(!ok2)return;
  try{if(typeof CLOUD!=='undefined'&&CLOUD&&syncOn()){await CLOUD.deleteStudent(syncRoom(),syncSid());}}catch(e){}
  ['user','studentProfile','attempts','wrong','stars','sessions','recordings','checkins','reports'].forEach(k=>store.del(k));
  try{indexedDB.deleteDatabase('yw_media');}catch(e){}
  toast('已删除，页面即将刷新','good');
  setTimeout(()=>location.reload(),800);
}

/* ===== 21. 老师端：口令 ===== */
ICONS.gear='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
let tTab='dash';
function renderTeacher(){
  if(sessionStorage.getItem('yw_teacher_ok')==='1'){teacherShell();return;}
  const lock=store.get('passlock',{fails:0,until:0});
  const wait=Math.max(0,lock.until-Date.now());
  $('#app').innerHTML=`<div class="auth-wrap"><div class="auth-card lock-card">
    <div class="lock-ic">${ICONS.lock}</div>
    <h2>老师端验证</h2>
    <p class="muted" style="margin:8px 0 20px">请输入老师口令（默认 8888）。这是本机模拟权限，不是真实账号安全系统。</p>
    <div class="field"><input type="password" id="t-pass-input" inputmode="numeric" placeholder="输入口令" style="text-align:center;font-size:22px;letter-spacing:8px" ${wait?'disabled':''}></div>
    <div id="lock-msg" class="small" style="color:var(--err);min-height:22px"></div>
    <button class="btn btn-primary btn-block btn-lg" id="t-pass-btn" ${wait?'disabled':''}>进入老师端</button>
    <button class="btn btn-ghost btn-block" style="margin-top:10px" id="t-back">返回</button>
  </div></div>`;
  const input=$('#t-pass-input');setTimeout(()=>input?.focus(),80);
  const submit=()=>{
    const st=store.get('settings',{});const pass=st.passcode||'8888';
    const lk=store.get('passlock',{fails:0,until:0});
    if(lk.until>Date.now()){renderTeacher();return;}
    if(input.value===pass){
      sessionStorage.setItem('yw_teacher_ok','1');store.set('passlock',{fails:0,until:0});
      const current=store.get('user');
      if(current&&current.role==='student')store.set('studentProfile',current);
      let tu=store.get('teacherProfile');
      if(!tu||tu.role!=='teacher'){
        tu=Object.assign({role:'teacher',name:'老师',grades:[1,2,3,4,5,6],createdAt:Date.now()},
          current&&current.role==='teacher'?current:{});
      }
      store.set('user',tu);store.set('teacherProfile',tu);
      toast('欢迎进入老师端','good');teacherShell();
    }else{
      lk.fails=(lk.fails||0)+1;
      if(lk.fails>=3){lk.until=Date.now()+30000;lk.fails=0;toast('错误次数过多，锁定 30 秒','bad');}
      else toast(`口令不正确，还可尝试 ${3-lk.fails} 次`,'bad');
      store.set('passlock',lk);renderTeacher();
    }
  };
  $('#t-pass-btn').onclick=submit;
  input.addEventListener('keydown',e=>{if(e.key==='Enter')submit();});
  $('#t-back').onclick=()=>{location.href='index.html?role=student';};
  if(wait){let left=Math.ceil(wait/1000);const msg=$('#lock-msg');const btn=$('#t-pass-btn');
    const tm=setInterval(()=>{left--;if(left<=0){clearInterval(tm);renderTeacher();}
      else{msg.textContent=`已锁定，请 ${left} 秒后再试`;btn.textContent=`锁定中（${left}s）`;}},1000);}
}
const T_NAV=[
  {k:'dash',n:'仪表盘',i:'chart'},{k:'bank',n:'题库管理',i:'book'},
  {k:'assign',n:'作业布置',i:'send'},{k:'review',n:'批改中心',i:'mic'},
  {k:'data',n:'数据分析',i:'users'},{k:'settings',n:'设置与数据',i:'gear'}
];
function teacherShell(){
  const u=store.get('user')||{name:'老师',grades:[1,2,3,4,5,6]};
  $('#app').innerHTML=`<div class="t-layout">
    <aside class="t-side" id="t-side">
      <div class="logo" style="padding:4px 8px 18px">${logoSVG(40)}<div><h1>老师工作台</h1><div class="sub">语文小书房</div></div></div>
      ${T_NAV.map(n=>`<button class="t-nav ${tTab===n.k?'active':''}" data-t="${n.k}">${ICONS[n.i]}<span>${n.n}</span></button>`).join('')}
      <div style="flex:1"></div>
      <button class="t-nav" id="t-exit">${ICONS.logout}<span>退出老师端</span></button>
    </aside>
    <div class="t-main">
      <header class="t-top">
        <button class="icon-btn menu-fab" id="t-menu">${ICONS.menu}</button>
        <div><b>${esc(u.name||'老师')}</b><span class="teacher-badge">教师</span>
        <span class="small muted" style="margin-left:8px">任教 ${(u.grades||[]).map(g=>g+'年级').join('、')}</span></div>
        <div style="flex:1"></div>
        <button class="btn btn-ghost btn-sm" id="t-theme">${ICONS.refresh} 主题</button>
      </header>
      <main class="t-content" id="t-view"></main>
    </div>
  </div>`;
  $$('[data-t]').forEach(b=>b.onclick=()=>{tTab=b.dataset.t;pageSwap(teacherShell);});
  $('#t-exit').onclick=async()=>{if(await confirmDialog('退出老师端？','将返回学生端入口，作业和报告数据不会删除。')){
    const tu=store.get('user');if(tu?.role==='teacher')store.set('teacherProfile',tu);
    sessionStorage.removeItem('yw_teacher_ok');
    location.href='index.html?role=student';}};
  $('#t-theme').onclick=toggleTheme;
  $('#t-menu').onclick=()=>$('#t-side').classList.toggle('open');
  ({dash:tDash,bank:tBank,assign:tAssign,review:tReview,data:tData,settings:tSettings}[tTab]||tDash)($('#t-view'));
  ensureSyncTimer();
}

/* --- 仪表盘 --- */
function tDash(v){
  const ss=store.get('sessions',[]);const today=todayStr();
  const todaySs=ss.filter(s=>fmtDate(s.createdAt)===today);
  const avg=ss.length?Math.round(ss.reduce((a,s)=>a+s.pct,0)/ss.length):0;
  const pending=store.get('recordings',[]).filter(r=>r.rating==null).length;
  const wrongN=Object.keys(store.get('wrong',{})).length;
  v.innerHTML=`
    <div class="page-head"><h2>班级仪表盘</h2><p>本机模拟班级数据（同一浏览器内的练习与打卡记录）。</p></div>
    <div class="stat-grid">
      ${statCard('练习总次数',ss.length,'teal','target')}
      ${statCard('今日完成',todaySs.length,'green','check')}
      ${statCard('平均正确率',avg+'%','gold','chart')}
      ${statCard('待批改录音',pending,'red','mic')}
    </div>
    <div class="grid dash-grid">
      <div class="chart-box"><h4>近 7 天练习次数</h4><canvas class="chart" id="t-chart"></canvas></div>
      <div class="chart-box"><h4>待办</h4>
        <div class="list-cards" style="margin-top:8px">
          <div class="item-row" data-go="review"><span class="idx">${ICONS.mic}</span><div class="t">${pending} 条录音待点评</div></div>
          <div class="item-row" data-go="data"><span class="idx">${ICONS.edit}</span><div class="t">${wrongN} 个错题记录待关注</div></div>
          <div class="item-row" data-go="assign"><span class="idx">${ICONS.send}</span><div class="t">布置新的练习作业</div></div>
          <div class="item-row" id="t-class-report"><span class="idx">${ICONS.download}</span><div class="t">生成班级汇总报告</div></div>
        </div>
      </div>
    </div>`;
  $$('[data-go]').forEach(r=>r.onclick=()=>{tTab=r.dataset.go;pageSwap(teacherShell);});
  $('#t-class-report').onclick=classReport;
  drawWeekChart($('#t-chart'),ss);
}
function drawWeekChart(cv,ss){
  const ctx=cv.getContext('2d');const w=cv.width=cv.clientWidth*2,h=cv.height=440;ctx.scale(2,2);
  const W=cv.clientWidth,H=220,pad=30;
  const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return todayStr(d);});
  const vals=days.map(d=>ss.filter(s=>fmtDate(s.createdAt)===d).length);
  const max=Math.max(4,...vals);
  ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--line');ctx.lineWidth=1;
  for(let i=0;i<=4;i++){const y=pad+(H-pad*1.6)*i/4;ctx.beginPath();ctx.moveTo(pad,y);ctx.lineTo(W-10,y);ctx.stroke();}
  const bw=(W-pad-20)/7*.5;
  vals.forEach((n,i)=>{const x=pad+14+i*((W-pad-20)/7);const bh=(H-pad*1.6)*n/max;
    ctx.fillStyle='#14B8A6';ctx.beginPath();ctx.roundRect(x,H-pad*.6-bh,bw,bh,5);ctx.fill();
    ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--ink-3');
    ctx.font='11px sans-serif';ctx.textAlign='center';
    ctx.fillText(String(n),x+bw/2,H-pad*.75-bh-4);
    ctx.fillText(days[i].slice(5),x+bw/2,H-8);});
}

/* --- 题库管理 --- */
let bankFilter={grade:'',module:'',type:''};
function tBank(v){
  const disabled=store.get('disabledQ',[]);
  let qs=bank();
  if(bankFilter.grade)qs=qs.filter(q=>q.grade===+bankFilter.grade);
  if(bankFilter.module)qs=qs.filter(q=>q.module===bankFilter.module);
  if(bankFilter.type)qs=qs.filter(q=>q.type===bankFilter.type);
  v.innerHTML=`
    <div class="page-head row-between"><div><h2>题库管理</h2><p>内置题来自古诗与精编内容；可新增、停用题目，或导出 JSON 备份。</p></div>
      <button class="btn btn-primary" id="q-add">${ICONS.plus} 新增题目</button></div>
    <div class="filter-bar">
      <select id="f-g"><option value="">全部年级</option>${[1,2,3,4,5,6].map(g=>`<option value="${g}" ${bankFilter.grade==g?'selected':''}>${g}年级</option>`).join('')}</select>
      <select id="f-m"><option value="">全部模块</option>${['字词','日积月累','课文要点','古诗','必背段落'].map(m=>`<option ${bankFilter.module===m?'selected':''}>${m}</option>`).join('')}</select>
      <select id="f-t"><option value="">全部题型</option>${['single','multi','match','fill'].map(t=>`<option value="${t}" ${bankFilter.type===t?'selected':''}>${typeName(t)}</option>`).join('')}</select>
      <span class="small muted">共 ${qs.length} 题（已停用 ${disabled.length}）</span>
    </div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>年级</th><th>模块</th><th>题型</th><th>题干</th><th>来源</th><th>操作</th></tr></thead>
    <tbody>${qs.slice(0,200).map(q=>`<tr>
      <td>${q.grade}年级</td><td><span class="tag teal">${q.module}</span></td><td>${typeName(q.type)}</td>
      <td style="max-width:340px">${esc(q.stem.slice(0,46))}${q.stem.length>46?'…':''}</td>
      <td class="small muted">${q.id.startsWith('g')&&!q.id.includes('custom')?'内置':'自定义'}</td>
      <td><div class="row" style="gap:6px">
        <button class="btn btn-ghost btn-sm" data-edit="${q.id}">编辑</button>
        <button class="btn btn-danger-ghost btn-sm" data-del="${q.id}">${disabled.includes(q.id)?'启用':'停用'}</button>
      </div></td></tr>`).join('')}</tbody></table>
      ${qs.length>200?'<p class="small muted" style="padding:10px">仅显示前 200 条，请用筛选缩小范围。</p>':''}
    </div>`;
  $('#q-add').onclick=()=>qEditor(null);
  $('#f-g').onchange=e=>{bankFilter.grade=e.target.value;tBank(v);};
  $('#f-m').onchange=e=>{bankFilter.module=e.target.value;tBank(v);};
  $('#f-t').onchange=e=>{bankFilter.type=e.target.value;tBank(v);};
  $$('[data-del]').forEach(b=>b.onclick=async()=>{
    const id=b.dataset.del;const custom=store.get('customQ',[]);
    if(id.includes('custom')){
      if(!await confirmDialog('删除这道自定义题？','删除后不可恢复。'))return;
      store.set('customQ',custom.filter(q=>q.cid!==id));BANK=null;toast('已删除','good');
    }else{
      let dis=store.get('disabledQ',[]);
      if(dis.includes(id))dis=dis.filter(x=>x!==id);else{if(!await confirmDialog('停用这道内置题？','学生端将不再抽到它，可随时重新启用。'))return;dis.push(id);}
      store.set('disabledQ',dis);BANK=null;toast(dis.includes(id)?'已停用':'已启用','good');
    }
    tBank(v);
  });
  $$('[data-edit]').forEach(b=>b.onclick=()=>{
    const q=bank().find(x=>x.id===b.dataset.edit);qEditor(q);
  });
}
function qEditor(q){
  const isCustom=q&&(q.cid||q.id.includes('custom'));
  const data=q?JSON.parse(JSON.stringify(q)):{grade:store.get('user').grades?.[0]||1,module:'古诗',type:'single',
    stem:'',options:[{key:'A',text:''},{key:'B',text:''},{key:'C',text:''},{key:'D',text:''}],answer:'A',analysis:'',source:''};
  modal({title:isCustom?'编辑题目':'新增题目（内置题将另存为自定义题）',wide:true,okText:'保存题目',
    body:`<div class="grid" style="grid-template-columns:repeat(3,1fr);gap:12px">
      <div class="field"><label>年级</label><select id="qe-g">${[1,2,3,4,5,6].map(g=>`<option value="${g}" ${data.grade===g?'selected':''}>${g}年级</option>`).join('')}</select></div>
      <div class="field"><label>模块</label><select id="qe-m">${['字词','日积月累','课文要点','古诗','必背段落'].map(m=>`<option ${data.module===m?'selected':''}>${m}</option>`).join('')}</select></div>
      <div class="field"><label>题型</label><select id="qe-t">${['single','multi','fill'].map(t=>`<option value="${t}" ${data.type===t?'selected':''}>${typeName(t)}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>题干（填空用 ＿＿ 表示空位）</label><textarea id="qe-stem">${esc(data.stem)}</textarea></div>
    <div id="qe-opts" class="field"><label>选项（每行一个，A/B/C/D）</label>
      <textarea id="qe-opt-text" style="min-height:110px">${(data.options||[]).map(o=>o.text).join('\n')}</textarea></div>
    <div class="field" id="qe-ans-wrap"><label id="qe-ans-label">正确答案（单选填 A；多选填 ABC；填空多个空用 | 分隔，同义答案用 / 分隔）</label>
      <input type="text" id="qe-ans" value="${Array.isArray(data.answer)?data.answer.join(''):(Array.isArray(data.answers)?data.answers.map(a=>a.join('/')).join('|'):esc(data.answer||''))}"></div>
    <div class="field"><label>解析</label><textarea id="qe-an">${esc(data.analysis||'')}</textarea></div>
    <div class="field"><label>出处</label><input type="text" id="qe-src" value="${esc(data.source||'')}"></div>`,
    onOk:()=>{
      const type=$('#qe-t').value;
      const obj={grade:+$('#qe-g').value,module:$('#qe-m').value,type,
        stem:$('#qe-stem').value.trim(),analysis:$('#qe-an').value.trim(),source:$('#qe-src').value.trim(),difficulty:2};
      if(!obj.stem){toast('请填写题干','bad');return false;}
      const ansRaw=$('#qe-ans').value.trim();
      if(type==='single'){
        const texts=$('#qe-opt-text').value.split('\n').map(x=>x.trim()).filter(Boolean);
        if(texts.length<2){toast('至少两个选项','bad');return false;}
        obj.options=texts.map((t,i)=>({key:String.fromCharCode(65+i),text:t}));
        obj.answer=ansRaw.toUpperCase()[0]||'A';
      }else if(type==='multi'){
        const texts=$('#qe-opt-text').value.split('\n').map(x=>x.trim()).filter(Boolean);
        obj.options=texts.map((t,i)=>({key:String.fromCharCode(65+i),text:t}));
        obj.answer=ansRaw.toUpperCase().split('').filter(c=>/[A-E]/.test(c));
        if(!obj.answer.length){toast('请填写正确选项，如 AC','bad');return false;}
      }else{
        obj.answers=ansRaw.split('|').map(x=>x.split('/').map(s=>s.trim()).filter(Boolean)).filter(x=>x.length);
        if(!obj.answers.length){toast('请填写填空答案','bad');return false;}
      }
      const all=store.get('customQ',[]);
      if(isCustom&&data.cid){const i=all.findIndex(x=>x.cid===data.cid);obj.cid=data.cid;obj.id=data.id;all[i]=obj;}
      else{obj.cid=uid('cq');obj.id='custom_'+obj.cid;all.push(obj);
        if(q&&!q.id.includes('custom')){const dis=store.get('disabledQ',[]);if(!dis.includes(q.id)){dis.push(q.id);store.set('disabledQ',dis);}}
      }
      store.set('customQ',all);BANK=null;toast('题目已保存','good');tBank($('#t-view'));return true;
    }});
}

/* --- 作业 --- */
function tAssign(v){
  const as=store.get('assignments',[]);
  const me=store.get('user')||{};
  const myGrades=(me.grades&&me.grades.length?me.grades:[]).map(g=>+g);
  const defGrade=myGrades.length?myGrades[0]:0;
  v.innerHTML=`<div class="page-head"><h2>作业布置</h2><p>发布后，对应年级学生端首页和“作业”页立刻出现；跨设备可用“作业码”或“班级云同步”转给学生。</p></div>
    ${syncPanelHTML()}
    <div class="grid assign-grid" style="margin-top:16px">
      <div class="card">
        <h3 style="margin-bottom:14px">新建作业</h3>
        <div class="field"><label>作业名称</label><input id="a-title" placeholder="如：周五古诗闯关"></div>
        <div class="field"><label>作业内容 / 要求</label><textarea id="a-content" rows="4" placeholder="如：先读熟《山居秋暝》，完成单选、填空和连线；书写题请写在作文本上。"></textarea></div>
        <div class="field"><label>发给哪个年级 · 哪一册</label>
          <div class="row wrap" style="gap:10px">
            <select id="a-grade" style="flex:1 1 180px">
              <option value="0"${defGrade===0?' selected':''}>全部年级（1–6 年级都能收到）</option>
              ${[1,2,3,4,5,6].map(g=>`<option value="${g}"${defGrade===g?' selected':''}>${g} 年级</option>`).join('')}
            </select>
            <select id="a-term" style="flex:1 1 140px">
              <option value="" selected>上下册都可</option>
              <option value="上">上册</option>
              <option value="下">下册</option>
            </select>
          </div>
          <div class="hint">学生填写的“年级 + 册次”要和这里一致，否则学生端看不到这份作业。</div></div>
        <div class="field"><label>题型（不选=混合）</label>
          <div class="seg" id="a-types">${['single','multi','match','fill'].map(t=>`<button type="button" data-t="${t}" aria-pressed="false">${typeName(t)}</button>`).join('')}</div></div>
        <div class="field"><label>题量</label><input type="number" id="a-count" value="10" min="5" max="30" step="5"></div>
        <div class="field"><label>截止日期</label><input type="date" id="a-deadline"></div>
        <button class="btn btn-primary btn-block" id="a-pub">${ICONS.send} 发布作业</button>
      </div>
      <div class="card"><h3 style="margin-bottom:14px">已发布作业（${as.length}）</h3>
        ${as.length?`<div class="list-cards">${as.slice().reverse().map(a=>{
          const done=store.get('sessions',[]).filter(s=>s.assignmentId===a.id).length;
          return `<div class="item-row"><span class="idx">${ICONS.send}</span>
          <div><div class="t">${esc(a.title)}</div>
          <div class="d">${assignGradeText(a)} · ${a.count}题 · 截止 ${esc(a.deadline||'不限')} · ${(a.types||[]).map(typeName).join('、')||'混合'}</div>
          ${a.content?`<div class="small muted" style="margin-top:4px;white-space:pre-line">${esc(a.content.slice(0,90))}${a.content.length>90?'…':''}</div>`:''}</div>
          <span class="tag green">${done} 次完成</span>
          <button class="btn btn-sm btn-ghost a-code" data-id="${a.id}">作业码</button>
          <button class="icon-btn a-del" data-id="${a.id}" aria-label="删除作业">${ICONS.trash}</button></div>`;}).join('')}</div>`
        :emptyHTML('还没有作业','左边填写后点击发布。')}
      </div>
    </div>`;
  const types=new Set();
  $$('#a-types button').forEach(b=>b.onclick=()=>{const t=b.dataset.t;
    if(types.has(t)){types.delete(t);b.setAttribute('aria-pressed','false');}else{types.add(t);b.setAttribute('aria-pressed','true');}});
  $('#a-pub').onclick=()=>{
    const title=$('#a-title').value.trim()||'语文练习';
    const content=$('#a-content').value.trim();
    const gv=+$('#a-grade').value;
    const tv=$('#a-term').value||'';
    const grades=gv?[gv]:[1,2,3,4,5,6];
    const a={id:uid('as'),title,content,grade:gv||0,grades,term:tv,
      types:[...types],count:+$('#a-count').value||10,deadline:$('#a-deadline').value,
      createdAt:Date.now(),published:true};
    const all=store.get('assignments',[]);all.push(a);store.set('assignments',all);
    toast(`作业已发布给${assignGradeText(a)}`,'good');
    cloudPushClass(true);
    tAssign(v);
  };
  $$('.a-code').forEach(b=>b.onclick=async()=>{
    const a=store.get('assignments',[]).find(x=>x.id===b.dataset.id);if(!a)return;
    const code=packAssign(a);
    await modal({title:'作业码',wide:true,cancelText:'关闭',okText:'复制作业码',
      body:`<p style="color:var(--ink-2);line-height:1.8">把这串“作业码”发给学生（微信、飞书都行），学生在“作业”页点“有作业码”粘贴，就能领到这份作业。同一台电脑同一个浏览器不用这一步，直接就能看到。</p>
        <div class="field" style="margin-top:12px"><textarea id="code-out" rows="5" readonly style="font-size:12px">${esc(code)}</textarea></div>`,
      onOk:async root=>{
        const ta=$('#code-out',root);ta.select();
        try{await navigator.clipboard.writeText(code);}catch(e){document.execCommand&&document.execCommand('copy');}
        toast('作业码已复制','good');return false;
      }});
  });
  $$('.a-del').forEach(b=>b.onclick=async()=>{if(!await confirmDialog('删除作业？','学生端将不再显示该作业。'))return;
    const id=b.dataset.id;
    store.set('assignments',store.get('assignments',[]).filter(a=>a.id!==id));
    const rm=(syncSt().removed||[]).slice(-200);rm.push(id);CLOUD.setState({removed:rm});
    cloudPushClass(true);
    tAssign(v);});
  bindTeacherSync(v);
}

/* --- 批改中心 --- */
function tReview(v){
  const recs=store.get('recordings',[]).sort((a,b)=>b.createdAt-a.createdAt);
  const ck=store.get('checkins',{});
  const days=Object.keys(ck).sort().reverse();
  v.innerHTML=`<div class="page-head"><h2>批改中心</h2><p>试听背诵录音、打星写评语；查看打卡照片与心得。</p></div>
    <div class="tabs" id="rv2"><button class="active" data-t="rec">背诵录音（${recs.length}）</button><button data-t="photo">打卡照片（${days.length}）</button></div>
    <div id="rv2-body"></div>`;
  const recPanel=()=>{
    $('#rv2-body').innerHTML=recs.length?recs.map(r=>`
      <div class="audio-item" data-id="${r.id}">
        <div class="row-between wrap">
          <div><b class="song">${esc(r.title)}</b><div class="small muted">${r.grade}年级 · ${fmtDate(r.createdAt)} · ${fmtTime(r.duration)}
          ${r.selfReport?' · 学生已自评“背下来了”':''}</div></div>
          <div class="rate-stars" data-id="${r.id}">${[1,2,3,4,5].map(i=>`<button data-s="${i}" class="${r.rating>=i?'on':''}" aria-label="${i}星">${ICONS.star}</button>`).join('')}</div>
        </div>
        <audio controls preload="none" data-audio="${r.id}"></audio>
        <div class="row" style="margin-top:10px;gap:8px">
          <input type="text" class="t-comment" placeholder="写一句评语，如：节奏很好，注意“霜”字读音" value="${esc(r.comment||'')}" style="flex:1;padding:10px 13px;border:1.6px solid var(--line);border-radius:10px;background:var(--card)">
          <button class="btn btn-primary btn-sm save-rate" data-id="${r.id}">保存点评</button>
        </div>
      </div>`).join(''):emptyHTML('暂无录音','学生提交背诵录音后会出现在这里。');
    $$('audio[data-audio]').forEach(async a=>{const u=await blobUrl(a.dataset.audio);if(u)a.src=u;});
    let ratings={};
    $$('.rate-stars').forEach(w=>{const id=w.dataset.id;ratings[id]=store.get('recordings',[]).find(r=>r.id===id)?.rating||0;
      $$('button',w).forEach(b=>b.onclick=()=>{ratings[id]=+b.dataset.s;
        $$('button',w).forEach((x,i)=>x.classList.toggle('on',i<ratings[id]));});});
    $$('.save-rate').forEach(b=>b.onclick=()=>{const id=b.dataset.id;
      const rs=store.get('recordings',[]);const r=rs.find(x=>x.id===id);
      r.rating=ratings[id]||r.rating||5;r.comment=$(`.audio-item[data-id="${id}"] .t-comment`).value.trim();
      store.set('recordings',rs);toast('点评已保存','good');});
  };
  const photoPanel=async()=>{
    $('#rv2-body').innerHTML=days.length?`<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">
      ${days.map(d=>`<div class="card" style="padding:12px" data-d="${d}">
        <div class="small"><b>${d}</b></div>
        <img data-ph="${ck[d].photoKey||''}" class="photo-view" style="aspect-ratio:4/3;object-fit:cover;background:var(--paper-2)" alt="打卡照片">
        <div class="small muted">${esc(ck[d].note||'（无心得）')}</div></div>`).join('')}</div>`
      :emptyHTML('暂无打卡照片','学生拍照打卡后会显示在这里。');
    for(const d of days){const key=ck[d].photoKey;if(key){const u=await blobUrl(key);const img=$(`img[data-ph="${key}"]`);if(img&&u)img.src=u;}}
    $$('[data-d]').forEach(c=>c.onclick=()=>{const d=c.dataset.d;dayDetail(d);});
  };
  $$('#rv2 button').forEach(b=>b.onclick=()=>{$$('#rv2 button').forEach(x=>x.classList.toggle('active',x===b));
    b.dataset.t==='rec'?recPanel():photoPanel();});
  recPanel();
}

/* --- 数据分析 --- */
function tData(v){
  const ats=store.get('attempts',[]);const ss=store.get('sessions',[]);
  const typeAgg={},modAgg={};
  ats.forEach(a=>{
    const t=typeAgg[a.type]||(typeAgg[a.type]={t:0,w:0});t.t++;if(a.result!=='correct')t.w++;
    const m=modAgg[a.module]||(modAgg[a.module]={t:0,w:0});m.t++;if(a.result!=='correct')m.w++;
  });
  const wrong=Object.values(store.get('wrong',{}));
  v.innerHTML=`<div class="page-head row-between"><div><h2>数据分析</h2><p>基于本机答题流水统计。</p></div>
    <button class="btn btn-primary" id="data-class-pdf">${ICONS.download} 班级汇总报告</button></div>
    <div class="grid" style="grid-template-columns:1fr 1fr">
      <div class="chart-box"><h4>题型错误率</h4>${barsHTML(typeAgg,typeName)}</div>
      <div class="chart-box"><h4>模块错误率</h4>${barsHTML(modAgg,x=>x)}</div>
    </div>
    <div class="chart-box" style="margin-top:16px"><h4>高频错题（按错误次数）</h4>
      ${wrong.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>题干</th><th>模块</th><th>连对进度</th></tr></thead><tbody>
      ${wrong.slice(0,10).map(w=>{const q=bank().find(x=>x.id===w.qid);return `<tr><td style="max-width:420px">${esc(q?q.stem.slice(0,60):'题目已删除')}</td>
      <td>${q?esc(q.module):'—'}</td><td>${w.streak||0}/2</td></tr>`;}).join('')}</tbody></table></div>`
      :'<p class="muted" style="padding:14px 0">暂无错题数据。</p>'}
    </div>`;
  $('#data-class-pdf').onclick=classReport;
}
function barsHTML(agg,labelFn){
  const keys=Object.keys(agg);if(!keys.length)return '<p class="muted">暂无数据。</p>';
  return keys.map(k=>{const x=agg[k];const pct=x.t?Math.round(x.w/x.t*100):0;
    return `<div class="bar-row" style="grid-template-columns:96px 1fr 64px"><span>${labelFn(k)}</span>
      <div class="bar-track"><div class="bar-fill ${pct>40?'bad':''}" style="width:${pct}%"></div></div>
      <span class="num small">错率 ${pct}%</span></div>`;}).join('');
}

/* --- 设置 --- */
/* 备份提醒：超过 7 天没导出就在“设置与数据”里提示 */
function backupTipText(){
  const t=store.get('lastBackupAt',0);
  if(!t)return '还没有备份过：建议现在导出一次 JSON，存到网盘或 U 盘。';
  const d=new Date(t);
  const txt=`上次备份：${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  if(Date.now()-t>7*86400000)return '⚠ 已超过 7 天没有备份，建议现在导出 JSON 保存一份。'+txt;
  return '✓ '+txt+'，建议每周备份一次。';
}
function tSettings(v){
  const st=store.get('settings',{});const ann=store.get('announcement');
  const bkDue=!store.get('lastBackupAt',0)||(Date.now()-store.get('lastBackupAt',0)>7*86400000);
  v.innerHTML=`<div class="page-head"><h2>设置与数据</h2></div>
    <div class="grid" style="grid-template-columns:1fr 1fr;align-items:start">
      <div class="card">
        <h3>班级与口令</h3>
        <div class="field"><label>班级码</label><input id="s-code" value="${esc(st.classCode||'')}" maxlength="6"></div>
        <div class="field"><label>老师口令</label><input id="s-pass" value="${esc(st.passcode||'8888')}" inputmode="numeric"></div>
        <button class="btn btn-primary" id="s-save">保存设置</button>
        <h3 style="margin:22px 0 10px">首页公告</h3>
        <textarea id="s-ann" placeholder="如：周五前完成《山行》默写打卡">${ann?esc(ann.text):''}</textarea>
        <div class="row" style="margin-top:10px;gap:10px">
          <button class="btn btn-primary" id="s-pub">发布公告</button>
          <button class="btn btn-ghost" id="s-ann-off">撤回公告</button>
        </div>
      </div>
      <div class="card">
        <h3>题库与数据备份</h3>
        <p class="small muted" style="margin-bottom:12px">导出内容包含设置、题库、答题记录、作业等文字数据；录音与照片为浏览器二进制存储，不包含在 JSON 中。</p>
        <div class="backup-tip${bkDue?' due':''}" id="backup-tip">${backupTipText()}</div>
        <div class="row wrap" style="gap:10px">
          <button class="btn btn-primary" id="s-export">${ICONS.download} 导出 JSON</button>
          <label class="btn btn-ghost" style="cursor:pointer">${ICONS.upload} 导入 JSON<input type="file" accept="application/json" hidden id="s-import"></label>
          <button class="btn btn-danger-ghost" id="s-clear">清空全部数据</button>
        </div>
        <h3 style="margin:22px 0 10px">权限说明</h3>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>能力</th><th>学生</th><th>老师</th></tr></thead><tbody>
        ${[['查看题库','仅本年级','1–6 年级全部'],['新增/编辑/删除题','✕','✓'],['布置作业','✕','✓'],['发布公告','查看','✓'],
          ['答题数据','仅自己','本机全部记录'],['录音点评','仅自己','✓ 星级+评语'],['打卡照片','仅自己','✓'],
          ['PDF 报告','个人','个人+班级汇总'],['导出题库','✕','✓'],['切换年级','重新填写','下拉/表单切换']]
          .map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td><b>${r[2]}</b></td></tr>`).join('')}
        </tbody></table></div>
        <p class="small muted" style="margin-top:12px">诚实说明：本应用为纯前端本地模拟，没有真实服务器、账号体系与班级隔离；老师口令只用于防止学生误进入，不能替代真实权限安全。</p>
      </div>
    </div>`;
  $('#s-save').onclick=()=>{st.classCode=$('#s-code').value.trim();st.passcode=$('#s-pass').value.trim()||'8888';
    store.set('settings',st);toast('设置已保存','good');};
  $('#s-pub').onclick=()=>{const text=$('#s-ann').value.trim();if(!text){toast('公告内容不能为空','bad');return;}
    store.set('announcement',{id:uid('an'),text,active:true,createdAt:Date.now()});toast('公告已发布','good');};
  $('#s-ann-off').onclick=()=>{const a=store.get('announcement');if(a){a.active=false;store.set('announcement',a);}toast('公告已撤回','good');cloudPushClass(true);};
  $('#s-export').onclick=()=>{
    const data={_type:'yw_backup',version:1,exportedAt:new Date().toISOString()};
    KEYS.forEach(k=>data[k]=store.get(k));
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download=`语文小书房备份_${todayStr()}.json`;a.click();URL.revokeObjectURL(a.href);
    store.set('lastBackupAt',Date.now());
    const tip=$('#backup-tip');if(tip){tip.textContent=backupTipText();tip.classList.remove('due');}
  };
  $('#s-import').onchange=e=>{const f=e.target.files[0];if(!f)return;const rd=new FileReader();
    rd.onload=async()=>{try{const d=JSON.parse(rd.result);
      if(!await confirmDialog('导入备份？','将覆盖当前浏览器中的文字数据（录音照片不受影响）。'))return;
      KEYS.forEach(k=>{if(k in d)store.set(k,d[k]);});BANK=null;toast('导入成功，即将刷新','good');
      setTimeout(()=>location.reload(),900);
    }catch(err){toast('文件格式不正确','bad');}};rd.readAsText(f);};
  $('#s-clear').onclick=async()=>{
    if(!await confirmDialog('清空全部数据？','将删除所有身份、题库改动、记录、作业与设置，且无法恢复。录音照片也会从本机存储删除。','确认清空'))return;
    KEYS.forEach(k=>store.del(k));localStorage.removeItem(PREFIX+'version');
    indexedDB.deleteDatabase('yw_media');sessionStorage.removeItem('yw_teacher_ok');
    toast('已清空，即将刷新','good');setTimeout(()=>location.reload(),800);
  };
}

/* --- 班级汇总报告 --- */
function classReport(){
  const ss=store.get('sessions',[]);
  if(!ss.length){toast('还没有练习数据','gold');return;}
  const avg=Math.round(ss.reduce((a,s)=>a+s.pct,0)/ss.length);
  const mod={};store.get('attempts',[]).forEach(a=>{const m=mod[a.module]||(mod[a.module]={t:0,w:0});m.t++;if(a.result!=='correct')m.w++;});
  const wrong=Object.values(store.get('wrong',{})).sort((a,b)=>(b.streak===0)-(a.streak===0));
  const topWrong=wrong.slice(0,5).map(w=>bank().find(q=>q.id===w.qid)).filter(Boolean);
  const html=`<div class="report-sheet">
    <div class="report-cover"><h1>班级语文学习汇总报告</h1><div class="r-sub">语文小书房 · 本机模拟数据</div></div>
    <div class="report-info"><div><b>生成日期：</b>${todayStr()}</div><div><b>练习次数：</b>${ss.length}</div><div><b>平均正确率：</b>${avg}%</div></div>
    <h2>各模块错误率</h2>
    ${Object.entries(mod).map(([m,x])=>{const p=x.t?Math.round(x.w/x.t*100):0;
      return `<div class="bar-row"><span>${m}</span><div class="bar-track"><div class="bar-fill ${p>40?'bad':''}" style="width:${p}%"></div></div><span>${p}%</span></div>`;}).join('')||'<p>暂无</p>'}
    <h2>高频错题 Top5</h2>
    ${topWrong.length?`<ol style="padding-left:22px;line-height:2">${topWrong.map(q=>`<li>${esc(q.stem.slice(0,70))} <span class="small" style="color:#6b7280">（${esc(q.module)}）</span></li>`).join('')}</ol>`:'<p>暂无错题。</p>'}
    <h2>待关注</h2>
    <p>当前有 ${wrong.length} 个错题记录、${store.get('recordings',[]).filter(r=>r.rating==null).length} 条录音待批改。建议安排错题重练与背诵抽查。</p>
    <div class="r-footer">语文小书房 · 班级汇总报告（本机模拟，非真实多人数据）</div>
  </div>`;
  genericPDF(html,`班级汇总报告_${todayStr().replace(/-/g,'')}.pdf`);
}
async function genericPDF(html,fileName){
  modal({title:'正在生成 PDF',hideOk:true,body:'<div class="report-loading center"><div class="book"></div><div class="small">正在排版…</div></div>'});
  const root=$('#print-root');root.innerHTML=html;
  try{
    if(!window.jspdf)await loadLib('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    if(!window.html2canvas)await loadLib('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    const cv=await html2canvas(root.querySelector('.report-sheet'),{scale:2,backgroundColor:'#fff'});
    const {jsPDF}=window.jspdf;const pdf=new jsPDF('p','mm','a4');const pw=210,ph=297,phpx=cv.width*ph/pw;
    let y=0,page=0;
    while(y<cv.height){const h=Math.min(phpx,cv.height-y);const pc=document.createElement('canvas');
      pc.width=cv.width;pc.height=h;pc.getContext('2d').drawImage(cv,0,y,cv.width,h,0,0,cv.width,h);
      if(page++)pdf.addPage();pdf.addImage(pc.toDataURL('image/jpeg',.92),'JPEG',0,0,pw,h*pw/cv.width);y+=h;}
    pdf.save(fileName);$('#modal-root').innerHTML='';toast('PDF 已生成','good');
  }catch(e){$('#modal-root').innerHTML='';window.print();}
}

/* ===== 21. 班级云同步（跨浏览器 / 跨电脑） ===== */
const CLOUD=(typeof window!=='undefined'&&window.YWCloud)?window.YWCloud:null;
function syncSt(){return CLOUD?CLOUD.state():{};}
function syncRoom(){return (syncSt().room||'');}
function syncOn(){const s=syncSt();return !!(s.room&&s.auto);}
function syncSid(){
  const s=syncSt();
  if(s.sid)return s.sid;
  const id='u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  if(CLOUD)CLOUD.setState({sid:id});
  return id;
}
function genRoomCode(){
  const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';
  for(let i=0;i<6;i++)s+=A[Math.floor(Math.random()*A.length)];
  return s;
}
function syncBaseText(){
  if(!CLOUD)return '默认云端';
  try{const u=new URL(CLOUD.getBase());return u.host+(u.pathname&&u.pathname!=='/'?u.pathname.replace(/\/$/,''):'');}
  catch(e){return '默认云端';}
}
function syncStatusText(){
  const s=syncSt();
  if(!s.room)return '还没有设置班级码。';
  if(!s.auto)return '班级码 '+s.room+'（同步未开启）';
  return '已加密连接班级 '+s.room+(s.dirty?' · 有改动待同步':'')+(s.lastPush?' · 上次同步 '+fmtTime(Math.round((Date.now()-s.lastPush)/1000))+'前':'')+(s.lastErr?' · 上次出错：'+s.lastErr:'');
}
/* 老师：把作业清单 + 公告整体上传 */
async function cloudPushClass(silent,force){
  if(!CLOUD||!syncOn())return false;
  try{
    /* 云端只保留最近 7 天发布的作业；本机作业清单不受影响 */
    const cut=cloudCutoff();
    const recent=store.get('assignments',[]).filter(a=>!a.createdAt||a.createdAt>=cut);
    const res=await CLOUD.pushClass(syncRoom(),{
      teacher:(store.get('user')||{}).name||'老师',
      teacherGrades:(store.get('user')||{}).grades||[],
      assignments:recent,
      announcement:store.get('announcement')||null,
      removed:syncSt().removed||[]
    },{force:!!force});
    if(res&&res.skipped){CLOUD.setState({dirty:false});if(!silent)toast('内容没有变化，已跳过上传','good');return true;}
    CLOUD.setState({dirty:false});
    if(!silent)toast('已加密上传到云端班级 '+syncRoom(),'good');
    refreshSyncStatus();
    return true;
  }catch(e){
    CLOUD.setState({lastErr:e.message||'网络错误',dirty:true});
    if(!silent)toast('云端上传失败：'+(e.message||'网络错误'),'bad');
    refreshSyncStatus();
    return false;
  }
}
/* 学生：从云端拉取作业与公告，合并到本机 */
async function cloudPullStudent(silent){
  if(!CLOUD||!syncOn())return false;
  let doc=null;
  try{doc=await CLOUD.pullClass(syncRoom());}
  catch(e){CLOUD.setState({lastErr:e.message||'网络错误'});refreshSyncStatus();return false;}
  if(!doc)return false;
  let changed=false;
  const map=new Map(store.get('assignments',[]).map(a=>[a.id,a]));
  (doc.assignments||[]).forEach(a=>{
    if(!a||!a.id)return;
    const old=map.get(a.id);
    if(!old||(a.createdAt||0)>=(old.createdAt||0)){
      if(!old||JSON.stringify(old)!==JSON.stringify(a))changed=true;
      map.set(a.id,a);
    }
  });
  (doc.removed||[]).forEach(id=>{if(map.delete(id))changed=true;});
  if(changed)store.set('assignments',[...map.values()]);
  const ann=doc.announcement;
  if(ann&&ann.active&&JSON.stringify(ann)!==JSON.stringify(store.get('announcement'))){
    store.set('announcement',ann);changed=true;
  }
  if(doc.teacher)CLOUD.setState({teacherName:doc.teacher});
  if(changed){
    if(!silent)toast('已同步云端的作业','good');
    if(['home','homework','assignment'].includes(currentView))renderStudent(currentView);
  }
  refreshSyncStatus();
  return changed;
}
/* 学生：把自己在“复习、打卡、报告”里的全部学习痕迹整理成一份快照上传（老师端可看） */
function myCloudRecord(){
  const u=store.get('user')||{};
  const cut=cloudCutoff();
  const cutDate=todayStr(new Date(cut));
  const ss=store.get('sessions',[]);
  /* 云端明细只上送最近 7 天；本机的历史记录仍然保留在本机 */
  const sessions=ss.filter(s=>(s.createdAt||0)>=cut).slice(-60).map(s=>({id:s.id,assignmentId:s.assignmentId||null,title:s.title,
    total:s.total,correct:s.correct,partial:s.partial,wrong:s.wrong,score:s.score,maxScore:s.maxScore,
    pct:s.pct,stars:s.stars,duration:s.duration,createdAt:s.createdAt,
    modStats:s.modStats||null,typeStats:s.typeStats||null}));
  /* 打卡：只上送最近 7 天（日期 + 心得 + 是否有照片 + 当天练习情况） */
  const ck=store.get('checkins',{});
  const checkins=Object.keys(ck).sort().filter(d=>d>=cutDate).slice(-90).map(d=>({
    date:d,note:(ck[d].note||'').slice(0,80),photo:!!ck[d].photoKey,at:ck[d].createdAt||0,
    sessions:ss.filter(s=>fmtDate(s.createdAt)===d).length
  }));
  /* 背诵录音：只上送最近 7 天；音频是否可听也要在 7 天内 */
  const recordings=store.get('recordings',[]).filter(r=>(r.createdAt||0)>=cut).slice(-30).map(r=>({
    id:r.id,title:r.title,grade:r.grade,duration:r.duration,at:r.createdAt,rating:r.rating,
    comment:(r.comment||'').slice(0,60),selfReport:!!r.selfReport,
    audioUp:!!r.audioUp&&(r.createdAt||0)>=cut,audioParts:r.audioParts||0,audioType:r.audioType||''
  }));
  /* 模块 / 题型汇总（来自全部答题流水） */
  const attempts=store.get('attempts',[]);
  const modAgg={},typeAgg={};
  attempts.forEach(a=>{
    const m=modAgg[a.module]||(modAgg[a.module]={t:0,w:0});m.t++;if(a.result!=='correct')m.w++;
    if(a.type){const t=typeAgg[a.type]||(typeAgg[a.type]={t:0,w:0});t.t++;if(a.result!=='correct')t.w++;}
  });
  /* 错题本 Top 20（只上送最近 7 天新增/仍错的题） */
  let bankList=[];try{bankList=bank()||[];}catch(e){bankList=[];}
  const wrongs=Object.values(store.get('wrong',{}))
    .filter(w=>(w.at||0)>=cut)
    .sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,20)
    .map(w=>{const q=bankList.find(x=>x.id===w.qid);
      return {qid:w.qid,module:q?q.module:'',stem:q?String(q.stem||'').slice(0,60):'',streak:w.streak||0,at:w.at||0};});
  const avg=ss.length?Math.round(ss.reduce((a,s)=>a+(s.pct||0),0)/ss.length):0;
  return {
    v:2,
    name:u.name||'学生',grade:u.grade||0,term:u.term||defaultTerm(),class:u.className||'',
    textbook:u.textbook||'',avatar:u.avatar||0,role:'student',
    stats:{sessions:ss.length,avgPct:avg,stars:store.get('stars',0),
      wrong:Object.keys(store.get('wrong',{})).length,attempts:attempts.length,
      checkinDays:Object.keys(ck).length,recordings:store.get('recordings',[]).length,
      pendingRec:store.get('recordings',[]).filter(r=>r.rating==null).length},
    modAgg,typeAgg,sessions,checkins,recordings,wrongs
  };
}
/* ---------- 背诵录音音频：加密上传（云端每名学生只保留最近 2 条，且最多保留 7 天） ---------- */
const REC_AUDIO_KEEP=2;
/* 云端只保留最近 7 天的详细记录、录音和过期作业，避免免费存储额度被占满 */
const CLOUD_KEEP_DAYS=7;
const CLOUD_KEEP_MS=CLOUD_KEEP_DAYS*86400000;
const AUTO_CLEAN_GAP=12*3600000;
function cloudCutoff(){return Date.now()-CLOUD_KEEP_MS;}
function blobToB64(blob){
  return new Promise((res,rej)=>{
    const fr=new FileReader();
    fr.onload=()=>{const s=String(fr.result||'');const i=s.indexOf(',');res(i>=0?s.slice(i+1):'');};
    fr.onerror=()=>rej(new Error('读取录音文件失败'));
    fr.readAsDataURL(blob);
  });
}
async function uploadRecAudio(rec,blob){
  if(!CLOUD||!syncOn()||!rec)return null;
  try{
    /* 单条上限：约 2MB 原始音频，超出提示改用文件压缩或缩短时长 */
    if(blob.size>1.5*1024*1024)throw new Error('录音太长，单条请控制在 2 分钟内');
    const b64=await blobToB64(blob);
    const r=await CLOUD.pushAudio(syncRoom(),syncSid(),rec.id,b64,blob.type||'audio/webm');
    const rs=store.get('recordings',[]);
    const it=rs.find(x=>x.id===rec.id);
    if(it){it.audioUp=true;it.audioParts=r.parts;it.audioType=r.type;}
    /* 云端每名学生只保留最近 REC_AUDIO_KEEP 条、且 7 天内的音频，更早的自动清掉（本机仍保留） */
    const cut=cloudCutoff();
    const withAudio=rs.filter(x=>x.audioUp).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
    const dels=[];
    withAudio.forEach((old,idx)=>{
      if(idx<REC_AUDIO_KEEP&&(old.createdAt||0)>=cut)return;
      old.audioUp=false;old.audioParts=0;
      dels.push(CLOUD.deleteAudio(syncRoom(),syncSid(),old.id).catch(()=>{}));
    });
    store.set('recordings',rs);
    /* 等旧音频从云端删干净，再推一次给老师端 */
    if(dels.length)await Promise.all(dels);
    /* 立刻推一次，让老师端知道这条录音的音频已经可以听了 */
    cloudPushStudent(true);
    return r;
  }catch(e){
    CLOUD.setState({lastErr:e.message||'录音上传失败'});
    /* 音频没传成功也要把文字记录报给老师，并标注音频仅在本机 */
    cloudPushStudent(true).catch(()=>{});
    return null;
  }
}
/* 学生：任一学习动作后延迟合并上传，避免频繁写云端 */
let cloudSoonTimer=null;function cloudPushSoon(){
  if(!CLOUD||!syncOn())return;
  clearTimeout(cloudSoonTimer);
  cloudSoonTimer=setTimeout(()=>{cloudPushStudent(true);},1200);
}
async function cloudPushStudent(silent,force){
  if(!CLOUD||!syncOn())return false;
  try{
    const res=await CLOUD.pushStudent(syncRoom(),syncSid(),myCloudRecord(),{force:!!force});
    CLOUD.setState({dirty:false});
    if(res&&res.skipped)return true;
    if(!silent)toast('学习记录已加密同步给老师','good');
    refreshSyncStatus();
    return true;
  }catch(e){
    CLOUD.setState({lastErr:e.message||'网络错误',dirty:true});
    if(!silent)toast('上传失败：'+(e.message||'网络错误'),'bad');
    refreshSyncStatus();
    return false;
  }
}
function refreshSyncStatus(){
  $$('.sync-status').forEach(el=>{el.textContent=syncStatusText();});
}
/* ---------- 云端 7 天自动清理 ---------- */
let cloudCleaning=false;
/* 老师端：清理超过 7 天没有更新的学生记录、录音分片和孤儿音频；自动最多每 12 小时跑一次 */
async function autoCleanCloud(manual){
  if(!CLOUD||!syncOn())return null;
  const st=syncSt();
  if(!manual&&Date.now()-(st.lastCleanAttempt||0)<AUTO_CLEAN_GAP)return null;
  if(cloudCleaning){if(manual)toast('正在清理，请稍候…','gold');return null;}
  cloudCleaning=true;
  if(!manual)CLOUD.setState({lastCleanAttempt:Date.now()});
  try{
    const res=await CLOUD.cleanupCloud(syncRoom(),cloudCutoff());
    CLOUD.setState({lastClean:Date.now(),lastCleanRes:res,lastErr:''});
    if(manual)toast('清理完成：删除 '+res.students+' 名过期学生、'+res.audios+' 组孤儿录音，共 '+res.keys+' 项','good');
    else if(res&&res.keys>0)toast('已自动清理云端过期数据（'+res.keys+' 项，云端只留最近 '+CLOUD_KEEP_DAYS+' 天）','good');
    refreshSyncStatus();
    return res;
  }catch(e){
    CLOUD.setState({lastErr:e.message||'清理失败'});
    if(manual)toast('清理失败：'+(e.message||'网络错误'),'bad');
    return null;
  }finally{cloudCleaning=false;}
}
/* 学生端：把自己超过 7 天的录音音频从云端删掉（本机录音仍保留） */
async function pruneOldCloudAudio(){
  if(!CLOUD||!syncOn())return 0;
  const cut=cloudCutoff();
  const rs=store.get('recordings',[]);
  let n=0,changed=false;
  rs.forEach(r=>{
    if(r.audioUp&&(r.createdAt||0)<cut){
      r.audioUp=false;r.audioParts=0;changed=true;n++;
      CLOUD.deleteAudio(syncRoom(),syncSid(),r.id).catch(()=>{});
    }
  });
  if(changed)store.set('recordings',rs);
  return n;
}
/* 学生端：进入页面时更新“最近活跃时间”，避免被老师端当成 7 天未活跃的旧学生清掉 */
async function cloudTouch(){
  if(!CLOUD||!syncOn())return false;
  try{
    const rec=myCloudRecord();rec.seenAt=Date.now();
    await CLOUD.pushStudent(syncRoom(),syncSid(),rec,{force:true});
    refreshSyncStatus();
    return true;
  }catch(e){return false;}
}
function lastCleanText(){
  const s=syncSt();
  if(!s.lastClean)return '自动清理：云端只保留最近 '+CLOUD_KEEP_DAYS+' 天，超期自动删除（学生本机数据不受影响）。';
  const d=new Date(s.lastClean);
  return '自动清理：云端只保留最近 '+CLOUD_KEEP_DAYS+' 天 · 上次清理 '+fmtDate(s.lastClean)+' '+d.toTimeString().slice(0,5)+'（学生本机数据不受影响）。';
}
let syncTimer=null,touchedSid='';
function ensureSyncTimer(){
  if(syncTimer){clearInterval(syncTimer);syncTimer=null;}
  if(!CLOUD||!syncOn())return;
  const role=(store.get('user')||{}).role;
  if(role==='teacher'){
    syncTimer=setInterval(()=>{cloudPushClass(true);},60000);
    /* 老师端：打开页面时补跑一次过期清理（最多每 12 小时一次） */
    autoCleanCloud(false);
  }else{
    /* 学生端：每 90 秒拉一次新作业；页面切到后台时跳过，省云端请求次数 */
    syncTimer=setInterval(()=>{
      if(document.hidden)return;
      /* 上次没传成功（断网等）→ 自动补传，不用学生手动操作 */
      if(syncSt().dirty)cloudPushStudent(true);
      if(['home','homework','assignment'].includes(currentView))cloudPullStudent(true);
    },90000);
    /* 超过 7 天的录音音频自动从云端删掉（最多每 6 小时检查一次） */
    if(Date.now()-(syncSt().lastPrune||0)>6*3600000){CLOUD.setState({lastPrune:Date.now()});pruneOldCloudAudio();}
  }
}
/* 从后台切回页面时立刻拉一次新作业 */
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{
  if(document.hidden||!CLOUD||!syncOn())return;
  const u=store.get('user')||{};
  if(u.role==='student'&&['home','homework','assignment'].includes(currentView))cloudPullStudent(true);
});
/* 网络恢复时自动补传没传成功的数据并拉取新作业 */
if(typeof window!=='undefined')window.addEventListener('online',()=>{
  if(!CLOUD||!syncOn())return;
  const u=store.get('user')||{};
  if(u.role==='teacher')cloudPushClass(true);
  else{if(syncSt().dirty)cloudPushStudent(true);cloudPullStudent(true);}
});
/* 学生端：连接 / 断开班级 */
function bindStudentSync(){
  if(!CLOUD)return;
  const inp=$('#sync-join'),btn=$('#sync-join-btn');
  if(!btn)return;
  btn.onclick=async()=>{
    const room=CLOUD.normRoom(inp?inp.value:'');
    if(room.length<4){toast('班级码至少 4 位，请向老师确认','bad');return;}
    const baseInp=$('#sync-base-join');
    const rawBase=baseInp?baseInp.value.trim():'';
    const customBase=rawBase?CLOUD.normBase(rawBase):'';
    if(rawBase&&!customBase){toast('云端地址格式不对：需要以 https:// 开头，本机调试可用 http://localhost','bad');return;}
    CLOUD.setState({room,auto:true,lastErr:'',dirty:false,base:customBase});
    ensureSyncTimer();
    btn.disabled=true;
    const ok=await cloudPullStudent(false);
    btn.disabled=false;
    if(ok)renderHomework($('#view'));
    else{toast('已连接 '+room+'，云端暂时没有作业，老师发布后会自动出现','good');refreshSyncStatus();}
  };
  const pull=$('#sync-pull');if(pull)pull.onclick=()=>cloudPullStudent(false);
  const leave=$('#sync-leave');
  if(leave)leave.onclick=async()=>{
    if(!await confirmDialog('断开班级？','断开后这台设备不再接收老师新发布的作业，已收到的作业仍保留。'))return;
    CLOUD.setState({auto:false});
    ensureSyncTimer();renderHomework($('#view'));
  };
}
/* 老师端：云同步设置卡片 + 云端学生名单 */
function syncPanelHTML(){
  const s=syncSt();
  return `<div class="card sync-card">
    <div class="row-between wrap" style="gap:10px">
      <h3>班级云同步 · 跨浏览器 / 跨电脑</h3>
      <span class="tag ${syncOn()?'green':'red'}">${syncOn()?'已开启':'未开启'}</span>
    </div>
    <p class="small muted" style="margin-top:6px;line-height:1.8">把这串班级码发给学生。学生在“作业”页输入同一个班级码，不管用哪个浏览器、哪台电脑，都能收到你发布的作业，做完的成绩也会回传到这里。作业和名单在上传前会用班级码加密，云端只保存密文。<b>云端只保留最近 7 天的详细记录、录音音频和作业，超过 7 天自动清理</b>（学生本机数据不受影响）。</p>
    <div class="row wrap" style="gap:10px;margin-top:12px;align-items:flex-end">
      <div class="field" style="margin:0;min-width:190px"><label>班级码</label>
        <input id="sync-room" value="${esc(s.room||'')}" maxlength="8" placeholder="点右边生成，或自己填">
        <div class="hint">大写字母 / 数字，4–8 位，同一个班用同一个</div></div>
      <button class="btn" id="sync-gen">生成班级码</button>
      <button class="btn btn-primary" id="sync-save">保存并开启</button>
      <button class="btn btn-ghost" id="sync-now">立即上传</button>
      <button class="btn btn-ghost" id="sync-test">测试连接</button>
      <button class="btn btn-ghost btn-sm" id="sync-clean-old">立即清理过期数据</button>
      <button class="btn btn-danger-ghost btn-sm" id="sync-clear-cloud" style="margin-left:auto">清空云端班级数据</button>
    </div>
    <div class="small muted sync-status" style="margin-top:10px">${esc(syncStatusText())}</div>
    <div class="small muted" style="margin-top:4px">${esc(lastCleanText())}</div>
    <details class="sync-adv">
      <summary>高级：使用自己的云端存储（可选，长期开放更稳）</summary>
      <div class="field" style="margin-top:8px;max-width:560px"><label>云端地址（留空 = 默认公共云端）</label>
        <input id="sync-base" value="${esc(s.base||'')}" placeholder="如 https://你的域名/kv/ 或你的 kvdb 桶地址">
        <div class="hint">当前使用：${esc(syncBaseText())}。长期使用建议自建：把项目里的 server.js 跑起来（见 README），把地址填成 <b>https://你的域名/kv/</b> 后点“保存并开启”；学生端在“高级”里填同一个地址。换地址不会删除云端旧数据。</div></div>
    </details>
    <div id="sync-students" style="margin-top:14px"></div>
  </div>`;
}
function bindTeacherSync(v){
  if(!CLOUD)return;
  const gen=$('#sync-gen');
  if(gen)gen.onclick=()=>{const inp=$('#sync-room');inp.value=genRoomCode();toast('已生成新班级码，记得点“保存并开启”','good');};
  const save=$('#sync-save');
  if(save)save.onclick=async()=>{
    const room=CLOUD.normRoom($('#sync-room').value);
    if(room.length<4){toast('班级码至少 4 位（建议 6 位）','bad');return;}
    const baseInp=$('#sync-base');
    const rawBase=baseInp?baseInp.value.trim():'';
    const customBase=rawBase?CLOUD.normBase(rawBase):'';
    if(rawBase&&!customBase){toast('云端地址格式不对：需要以 https:// 开头，本机调试可用 http://localhost','bad');return;}
    CLOUD.setState({room,auto:true,base:customBase,removed:syncSt().room===room?(syncSt().removed||[]):[],lastErr:'',dirty:false,hashClass:'',hashStu:''});
    ensureSyncTimer();
    const ok=await cloudPushClass(false,true);
    if(ok){toast('已开启加密同步，班级码 '+room,'good');tAssign(v);}
    else refreshSyncStatus();
  };
  const now=$('#sync-now');if(now)now.onclick=()=>cloudPushClass(false,true);
  const test=$('#sync-test');
  if(test)test.onclick=async()=>{
    test.disabled=true;
    try{await CLOUD.ping(syncRoom()||'PING');toast('连接正常，可以同步（'+syncBaseText()+'）','good');}
    catch(e){toast('连不上云端：'+(e.message||'网络错误'),'bad');}
    test.disabled=false;
  };
  const clearCloud=$('#sync-clear-cloud');
  if(clearCloud)clearCloud.onclick=async()=>{
    const room=syncRoom();
    if(!room){toast('还没有设置班级码','bad');return;}
    const ok=await confirmDialog('清空云端班级 '+room+'？','会删除云端保存的作业、公告和全部学生记录，且无法恢复；本机数据不受影响。建议先在“设置与数据”里导出备份。','确认清空云端');
    if(!ok)return;
    clearCloud.disabled=true;
    try{
      const n=await CLOUD.deleteClass(room);
      toast('已清空云端数据（'+n+' 个键）','good');
      tAssign(v);
    }catch(e){toast('清空失败：'+(e.message||'网络错误'),'bad');clearCloud.disabled=false;}
  };
  const cleanOld=$('#sync-clean-old');
  if(cleanOld)cleanOld.onclick=async()=>{
    if(!syncOn()){toast('请先保存并开启班级同步','bad');return;}
    cleanOld.disabled=true;
    const res=await autoCleanCloud(true);
    cleanOld.disabled=false;
    if(res){tAssign(v);}
  };
  loadCloudStudents();
}
async function loadCloudStudents(){
  const box=$('#sync-students');if(!box||!CLOUD)return;
  if(!syncOn()){box.innerHTML='<p class="small muted">开启同步后，这里会显示每名学生的完成情况。</p>';return;}
  box.innerHTML='<p class="small muted">正在读取云端学生记录…</p>';
  try{
    const list=await CLOUD.listStudents(syncRoom());
    if(!list.length){box.innerHTML='<p class="small muted">云端还没有学生记录。学生端连接同一班级码并做一次作业后，这里就会出现。</p>';return;}
    box.innerHTML=`<div class="row-between wrap" style="margin-bottom:8px"><b>云端学生（${list.length}）</b>
      <button class="btn btn-sm btn-ghost" id="sync-reload">刷新</button></div>
      <p class="small muted" style="margin:0 0 8px">点任意一名学生，可以看他的复习、打卡、错题和背诵明细。云端只保留最近 7 天的详细记录和录音，超期自动清理。</p>
      <div class="list-cards">${list.map(s=>{
        const hw=(s.sessions||[]).filter(x=>x.assignmentId);
        const st=s.stats||{};
        const avg=hw.length?Math.round(hw.reduce((a,x)=>a+(x.pct||0),0)/hw.length):(st.avgPct!=null?st.avgPct:null);
        const last=Math.max(...(s.sessions||[]).map(x=>x.createdAt||0),0);
        return `<div class="item-row" data-sid="${esc(s.sid)}" style="cursor:pointer">
          <span class="idx">${ICONS.users}</span>
          <div><div class="t">${esc(s.name||'学生')}${s.grade?' · '+s.grade+'年级'+(s.term?termName(s.term):''):''}${s.class?' · '+esc(s.class):''}</div>
          <div class="d">练习 ${st.sessions||(s.sessions||[]).length} 次${avg!=null?' · 平均 '+avg+'%':''} · 作业 ${hw.length} 次 · 打卡 ${st.checkinDays||(s.checkins||[]).length} 天${st.recordings?' · 背诵 '+(st.recordings||0)+' 条':''}${last?' · 最近 '+fmtDate(last):''}</div></div>
          <span class="tag ${hw.length?'green':'gold'}">${hw.length?'有作业':'看明细'}</span></div>`;
      }).join('')}</div>`;
    const rl=$('#sync-reload');if(rl)rl.onclick=loadCloudStudents;
    $$('#sync-students [data-sid]').forEach(row=>row.onclick=()=>{
      const s=list.find(x=>String(x.sid)===row.dataset.sid);
      if(s)studentCloudDetail(s);
    });
  }catch(e){
    box.innerHTML=`<p class="small muted">读取失败：${esc(e.message||'网络错误')}（检查网络后点“测试连接”）</p>`;
  }
}
/* 老师点开某名学生：复习 / 打卡 / 错题 / 背诵 明细 */
function studentCloudDetail(s){
  const st=s.stats||{};
  const sessions=(s.sessions||[]).slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  const hw=sessions.filter(x=>x.assignmentId);
  const avgPct=sessions.length?Math.round(sessions.reduce((a,x)=>a+(x.pct||0),0)/sessions.length):0;
  const modAgg=s.modAgg||{};
  const modRows=Object.entries(modAgg).map(([m,x])=>({m,pct:x.t?Math.round(x.w/x.t*100):0,t:x.t}))
    .sort((a,b)=>b.t-a.t).slice(0,6);
  const typeNames={single:'单选题',multi:'多选题',match:'连线题',fill:'填空题'};
  const typeRows=Object.entries(s.typeAgg||{}).map(([k,x])=>({n:typeNames[k]||k,pct:x.t?Math.round(x.w/x.t*100):0,t:x.t}));
  const days=new Set();
  (s.checkins||[]).forEach(c=>days.add(typeof c==='string'?c:c.date));
  const ckList=(s.checkins||[]).filter(c=>typeof c==='object').sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,14);
  /* 云端只保留最近 7 天打卡，格点显示最近 14 天（最近 7 天可能有记录） */
  const grid=[];const now=new Date();
  for(let i=13;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);const ds=todayStr(d);
    grid.push({ds,on:days.has(ds)});}
  const recs=(s.recordings||[]).slice().sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,10);
  const wrongs=(s.wrongs||[]).slice(0,10);
  const html=`
    <div class="row wrap" style="gap:10px;align-items:center;margin-bottom:12px">
      <span style="width:52px;height:52px">${avatarSVG(s.avatar||0)}</span>
      <div><b style="font-size:17px">${esc(s.name||'学生')}</b>
        <div class="small muted">${s.grade?s.grade+'年级'+(s.term?termName(s.term):''):'年级未填'}${s.class?' · '+esc(s.class):''}${s.textbook?' · '+esc(s.textbook):''}</div></div>
    </div>
    <div class="stat-grid" style="margin-bottom:14px">
      ${statCard('练习次数',st.sessions||sessions.length,'teal','target')}
      ${statCard('平均正确率',avgPct+'%','green','chart')}
      ${statCard('打卡天数',days.size,'gold','cal')}
      ${statCard('错题记录',st.wrong!=null?st.wrong:wrongs.length,'red','edit')}
    </div>
    ${hw.length?`<p class="small" style="margin:0 0 10px">老师布置的作业完成 <b>${hw.length}</b> 次 · 最近一次 ${fmtDate(hw[0].createdAt)} ${hw[0].pct}%</p>`:''}
    <h4 class="detail-h">复习：各模块错误率</h4>
    ${modRows.length?modRows.map(r=>`<div class="bar-row"><span>${esc(r.m)}</span><div class="bar-track"><div class="bar-fill ${r.pct>40?'bad':''}" style="width:${Math.min(100,r.pct)}%"></div></div><span>${r.pct}%<i class="small muted" style="font-style:normal"> (${r.t})</i></span></div>`).join(''):'<p class="small muted">还没有答题流水</p>'}
    ${typeRows.length?`<h4 class="detail-h">题型错误率</h4>${typeRows.map(r=>`<div class="bar-row"><span>${esc(r.n)}</span><div class="bar-track"><div class="bar-fill ${r.pct>40?'bad':''}" style="width:${Math.min(100,r.pct)}%"></div></div><span>${r.pct}%</span></div>`).join('')}`:''}
    <h4 class="detail-h">最近练习（${sessions.length} 条，显示 12 条）</h4>
    ${sessions.length?`<div class="list-cards">${sessions.slice(0,12).map(x=>`
      <div class="item-row" style="padding:10px 12px"><span class="idx" style="width:34px;height:34px">${ICONS.book2}</span>
        <div><div class="t" style="font-size:14.5px">${esc(x.title||'练习')}${x.assignmentId?' <span class="tag green" style="font-size:11px">作业</span>':''}</div>
        <div class="d">${fmtDate(x.createdAt)} · ${x.total} 题 · 用时 ${fmtTime(x.duration||0)}</div></div>
        <span class="tag ${(x.pct||0)>=80?'green':(x.pct||0)>=60?'gold':'red'}">${x.pct||0}%</span></div>`).join('')}</div>`:'<p class="small muted">还没有练习记录</p>'}
    <h4 class="detail-h">打卡（最近 7 天 ${days.size} 天，云端仅保留 7 天）</h4>
    <div class="ck-grid">${grid.map(g=>`<span class="ck-dot ${g.on?'on':''}" title="${g.ds}">${+g.ds.slice(8)}</span>`).join('')}</div>
    ${ckList.length?`<div class="list-cards" style="margin-top:10px">${ckList.map(c=>`
      <div class="item-row" style="padding:10px 12px"><span class="idx" style="width:34px;height:34px">${ICONS.camera}</span>
        <div><div class="t" style="font-size:14.5px">${esc(c.date)}${c.photo?' <span class="tag teal" style="font-size:11px">有照片</span>':''}</div>
        <div class="d">${esc(c.note||'（没写心得）')}${c.sessions?' · 当天练习 '+c.sessions+' 次':''}</div></div></div>`).join('')}</div>`:''}
    <h4 class="detail-h">背诵录音（最近 7 天 ${(s.recordings||[]).length} 条${recs.some(r=>r.audioUp)?'，可在线播放':''}）</h4>
    ${recs.length?`<div class="list-cards">${recs.map(r=>`
      <div class="item-row" style="padding:10px 12px"><span class="idx" style="width:34px;height:34px">${ICONS.mic}</span>
        <div style="flex:1;min-width:0"><div class="t" style="font-size:14.5px">${esc(r.title||'背诵')}</div>
        <div class="d">${fmtDate(r.at)} · ${fmtTime(r.duration||0)}${r.selfReport?' · 自评已背下':''}${r.comment?' · 评语：'+esc(r.comment):''}</div>
        ${r.audioUp?`<div class="rec-player" data-play="${esc(r.id||'')}" data-sid="${esc(s.sid||'')}">
          <button class="btn btn-ghost btn-sm" data-rec-play data-label="播放录音">${ICONS.mic} 播放录音</button>
          <span class="small muted">音频已加密上传，点击后从云端取回</span></div>`
          :'<div class="small muted">这段录音的音频没有上传（只在本机）</div>'}</div>
        <span class="tag ${r.rating?'green':'gold'}">${r.rating?r.rating+' 星':'待点评'}</span></div>`).join('')}</div>`:'<p class="small muted">还没有背诵录音</p>'}
    ${wrongs.length?`<h4 class="detail-h">错题 Top ${wrongs.length}</h4><ol class="detail-wrong">${wrongs.map(w=>`<li>${esc(w.stem||w.qid)} <span class="small muted">${esc(w.module||'')}${w.streak?' · 连错 '+w.streak:''}</span></li>`).join('')}</ol>`:''}
    <p class="small muted" style="margin-top:14px">数据由学生端用班级码加密上传，最后更新 ${s.at?fmtDate(s.at)+' '+new Date(s.at).toTimeString().slice(0,5):'未知'}；详细记录云端只保留最近 7 天。</p>`;
  modal({title:'学生明细 · '+(s.name||'学生'),wide:true,hideOk:true,cancelText:'关闭',body:html});
  /* 录音在线播放：点“播放录音”才从云端分片取回并解密 */
  $$('#modal-root [data-rec-play]').forEach(btn=>btn.onclick=async()=>{
    const wrap=btn.closest('.rec-player');if(!wrap)return;
    const sid=wrap.dataset.sid,rid=wrap.dataset.play;
    if(!sid||!rid){toast('缺少录音标识，可能是旧版本上传的记录','bad');return;}
    const label=btn.dataset.label||btn.textContent;
    btn.disabled=true;btn.textContent='正在取回…';
    try{
      const r=await CLOUD.pullAudio(syncRoom(),sid,rid);
      const u=URL.createObjectURL(r.blob);
      const old=wrap.querySelector('.rec-audio-box');if(old)old.remove();
      const holder=document.createElement('div');
      holder.className='rec-audio-box';
      holder.innerHTML=`<audio controls autoplay src="${u}" style="width:100%"></audio>
        <div class="row wrap" style="gap:8px;margin-top:6px;align-items:center">
          <a class="btn btn-ghost btn-sm" href="${u}" download="背诵录音-${esc(rid)}.webm">下载音频</a>
          <span class="small muted">${Math.max(1,Math.round(r.size/1024))} KB · 已在云端解密</span></div>`;
      wrap.appendChild(holder);
      btn.textContent='重新播放';btn.disabled=false;
    }catch(e){
      toast('取回失败：'+(e.message||'网络错误'),'bad');
      btn.textContent=label;btn.disabled=false;
    }
  });
}

/* ===== 22. 首次启动授权与启动 ===== */
const LEGAL_VERSION='2026-12-27';
function legalAgreed(){
  const l=store.get('legal');
  return !!(l&&l.version===LEGAL_VERSION&&l.at);
}
function startApp(){
  const params=new URLSearchParams(location.search);
  const entryRole=params.get('role')||location.hash.replace('#','');
  if(entryRole==='teacher'){renderTeacher();}
  else{enterStudentEntry();}
}
function renderLegalGate(){
  applyTheme();
  $('#app').innerHTML=`<div class="auth-wrap"><div class="auth-card" style="max-width:620px">
    <div class="logo">${logoSVG(48)}<div><h1>使用须知与隐私授权</h1><div class="sub">语文小书房 · 免费校内学习工具</div></div></div>
    <div class="legal-summary">
      <p>开始使用前，请你（未成年同学请在家长或老师指导下）阅读并同意：</p>
      <ul>
        <li><b>我们收集什么：</b>姓名/昵称、年级册次、班级，以及答题、打卡、背诵录音和拍照等学习记录。</li>
        <li><b>存在哪里：</b>默认只保存在本机浏览器；开启“班级云同步”后，作业、成绩、打卡和背诵录音都会用<b>班级码加密</b>上传到云端（录音音频只保留最近 2 条、单条最长 2 分钟），云端数据只保留最近 7 天并自动清理，不知道班级码无法读取。</li>
        <li><b>不会做什么：</b>不收集手机号、身份证、精确位置和通讯录，不投放广告，不出售学生数据。</li>
        <li><b>你的权利：</b>可在“我的 → 隐私与协议”导出或删除全部本机数据，也可要求老师删除云端记录。</li>
      </ul>
      <p class="small muted">完整内容见
        <a href="用户协议.html" target="_blank" rel="noopener">《用户协议》</a> 和
        <a href="隐私政策.html" target="_blank" rel="noopener">《隐私政策》</a>。</p>
    </div>
    <label class="legal-check"><input type="checkbox" id="legal-ok">
      <span>我已阅读并同意《用户协议》和《隐私政策》；我是学生本人，或已获得家长/老师同意。</span></label>
    <button class="btn btn-primary btn-block btn-lg" id="legal-agree" disabled>同意并继续</button>
    <div class="center" style="margin-top:12px"><button class="btn btn-ghost btn-sm" id="legal-decline">不同意，退出</button></div>
  </div></div>`;
  const ck=$('#legal-ok'),btn=$('#legal-agree');
  ck.onchange=()=>{btn.disabled=!ck.checked;};
  btn.onclick=()=>{
    if(!ck.checked)return;
    store.set('legal',{version:LEGAL_VERSION,at:Date.now()});
    toast('已同意协议，欢迎使用','good');
    startApp();
  };
  $('#legal-decline').onclick=()=>{
    $('#app').innerHTML=`<div class="auth-wrap"><div class="auth-card center" style="max-width:520px">
      <div class="logo" style="justify-content:center">${logoSVG(48)}</div>
      <h2 style="margin:14px 0 8px">需要同意协议才能使用</h2>
      <p class="muted" style="line-height:1.9">你可以先阅读完整的《用户协议》和《隐私政策》。如果是在学校使用，也可以请老师或家长帮忙确认后再继续。</p>
      <div class="row wrap center" style="gap:10px;justify-content:center;margin-top:18px">
        <a class="btn btn-ghost" href="隐私政策.html" target="_blank" rel="noopener">阅读隐私政策</a>
        <a class="btn btn-ghost" href="用户协议.html" target="_blank" rel="noopener">阅读用户协议</a>
        <button class="btn btn-primary" id="legal-back">返回</button>
      </div>
    </div></div>`;
    $('#legal-back').onclick=renderLegalGate;
  };
}
/* ===== 23. 全站页脚：每个页面滑到最下面都能看到合作标识 ===== */
const PARTNER_FOOTER_HTML=`<footer class="site-footer partner-footer" role="contentinfo">
  <div class="pf-credit">老师：<b>黄子铭</b> · 开发者：<b>胡知行</b> · 开发者邮箱：<a href="mailto:felixhuzhixing@163.com">felixhuzhixing@163.com</a></div>
  <div class="pf-oss">开源地址：<a href="https://github.com/felixhuzhixing123/yuwen-xiaoshufang" target="_blank" rel="noopener">GitHub · felixhuzhixing123/yuwen-xiaoshufang</a></div>
</footer>`;
function ensurePartnerFooter(){
  const app=document.getElementById('app');if(!app)return;
  const host=app.querySelector('#view')||app.querySelector('#t-view');
  if(host){
    [...app.querySelectorAll('.partner-footer')].forEach(f=>{if(f.parentElement!==host)f.remove();});
    if(!host.querySelector(':scope > .partner-footer'))host.insertAdjacentHTML('beforeend',PARTNER_FOOTER_HTML);
    return;
  }
  const auth=app.querySelector(':scope > .auth-wrap');
  if(!auth)return;
  [...app.querySelectorAll('.partner-footer')].forEach(f=>{if(f.parentElement!==app)f.remove();});
  if(!app.querySelector(':scope > .partner-footer'))app.insertAdjacentHTML('beforeend',PARTNER_FOOTER_HTML);
}
let pfPending=false;
function schedulePartnerFooter(){
  if(pfPending)return;pfPending=true;
  Promise.resolve().then(()=>{pfPending=false;ensurePartnerFooter();});
}
if(legalAgreed()){startApp();}else{renderLegalGate();}
const pfApp=document.getElementById('app');
if(pfApp&&typeof MutationObserver!=='undefined')new MutationObserver(schedulePartnerFooter).observe(pfApp,{childList:true,subtree:true});
ensurePartnerFooter();

})();


