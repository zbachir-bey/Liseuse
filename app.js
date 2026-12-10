import * as pdfjs from './pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs';
const sb=supabase.createClient('https://rmlastqlwcnubjvstrgw.supabase.co','sb_publishable_7f47ZQ48ZFVRYDtKkm4gnQ_2vzAFhay');
const $=id=>document.getElementById(id);
const ICONS={
  book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
  back:'<path d="M15 18l-6-6 6-6"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  more:'<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>',
  scroll:'<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M12 8v8M9.5 13.5L12 16l2.5-2.5"/>',
  bookopen:'<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  play:'<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  pause:'<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/>',
  speaker:'<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'
};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const paintIcons=(root=document)=>root.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=ic(e.dataset.i));
paintIcons();
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
let statusTimer;
const status=(msg,ms)=>{const s=$('status');clearTimeout(statusTimer);if(!msg){s.classList.remove('on');return}s.textContent=msg;s.classList.add('on');if(ms)statusTimer=setTimeout(()=>s.classList.remove('on'),ms)};

const db=await new Promise((ok,ko)=>{const r=indexedDB.open('liseuse',1);r.onupgradeneeded=()=>{r.result.createObjectStore('books',{keyPath:'id'});r.result.createObjectStore('files')};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const idb=(mode,fn)=>new Promise((ok,ko)=>{const t=db.transaction('files',mode),r=fn(t.objectStore('files'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>ko(t.error)});
const fail=e=>{throw new Error(e.message||String(e))};
let user=null;

async function draw(doc,n,w,h){
  const page=await doc.getPage(n),v=page.getViewport({scale:1});
  const s=Math.min(w/v.width,h?h/v.height:Infinity),r=Math.min(devicePixelRatio,2);
  const vp=page.getViewport({scale:s*r}),c=document.createElement('canvas');
  c.width=vp.width;c.height=vp.height;c.style.width=vp.width/r+'px';c.style.height=vp.height/r+'px';
  await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;return c;
}

/* ---------- Bibliothèque ---------- */
let all=[];
const pct=b=>b.pages?Math.min(100,Math.round(b.page/b.pages*100)):0;
async function library(){
  const {data,error}=await sb.from('books').select('*').order('created_at');
  if(error){$('library').textContent='Erreur : '+error.message;return}
  all=data;render();
}
function bar(p){const b=el('div','bar'),i=el('i');i.style.setProperty('--p',p+'%');b.append(i);return b}
function render(){
  const q=$('q').value.trim().toLowerCase(),root=$('library');
  $('count').textContent=all.length+(all.length>1?' livres':' livre');
  $('shelves').replaceChildren(...[...new Set(all.map(b=>b.shelf))].map(n=>new Option(n)));
  root.replaceChildren();
  if(!all.length){root.innerHTML='<div class="empty glass"><span class="ico" data-i="book"></span><h2>Ta bibliothèque est vide</h2><p>Touche + pour importer ton premier PDF.</p></div>';paintIcons(root);return}
  const list=all.filter(b=>!q||b.name.toLowerCase().includes(q));
  if(!list.length){root.append(el('p','none','Aucun résultat.'));return}
  const last=!q&&all.filter(b=>b.last_read).sort((a,b)=>b.last_read.localeCompare(a.last_read))[0];
  if(last){
    const h=el('section','hero'),img=el('img');img.alt='';img.src=last.cover||'icon.png';img.onclick=()=>openBook(last);
    h.style.setProperty('--cover',`url("${last.cover||'icon.png'}")`);
    const m=el('div','hmeta');
    const btn=el('button','btn pri');btn.innerHTML=ic('play');btn.append(' Continuer');btn.onclick=()=>openBook(last);
    m.append(el('span','tag','À reprendre'),el('h2',null,last.name),el('small',null,last.pages?`Page ${last.page} sur ${last.pages} · ${pct(last)}%`:`Page ${last.page}`),bar(pct(last)),btn);
    h.append(img,m);root.append(h);
  }
  const shelves=new Map();list.forEach(b=>{if(!shelves.has(b.shelf))shelves.set(b.shelf,[]);shelves.get(b.shelf).push(b)});
  for(const [name,items] of shelves){
    const sec=el('div','sec');sec.append(el('h2',null,name),el('span',null,items.length+(items.length>1?' livres':' livre')));
    const row=el('div','row');
    items.forEach((b,i)=>{
      const c=el('div','card');c.style.animationDelay=Math.min(i,8)*50+'ms';
      const cv=el('div','cover'),im=el('img');im.alt='';im.src=b.cover||'icon.png';cv.append(im);
      if(b.pages&&b.page>1)cv.append(bar(pct(b)));
      cv.onclick=()=>openBook(b);
      const more=el('button','more');more.setAttribute('aria-label','Options');more.innerHTML=ic('more');more.onclick=e=>{e.stopPropagation();edit(b)};
      c.append(cv,more,el('div','t',b.name),el('div','s',b.pages?(b.page>1?pct(b)+'% lu':b.pages+' pages'):''));
      row.append(c);
    });
    root.append(sec,row);
  }
}
$('q').oninput=render;

$('file').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(f.size>30*1024*1024){alert('PDF trop lourd (30 Mo max).');return}
  status('Import en cours…');
  try{
    const buf=await f.arrayBuffer(),task=pdfjs.getDocument({data:buf.slice(0)}),d=await task.promise;
    const cover=(await draw(d,1,200,300)).toDataURL('image/jpeg',.82),pages=d.numPages;await task.destroy();
    const path=user.id+'/'+crypto.randomUUID()+'.pdf';
    let r=await sb.storage.from('books').upload(path,f,{contentType:'application/pdf'});if(r.error)fail(r.error);
    r=await sb.from('books').insert({name:f.name.replace(/\.pdf$/i,''),cover,path,pages});
    if(r.error){await sb.storage.from('books').remove([path]);fail(r.error)}
    await library();status('Livre ajouté',1800);
  }catch(err){status('');alert('Import impossible : '+err.message)}
};

$('eCover').onchange=()=>{$('coverTxt').textContent=$('eCover').files[0]?.name||'Choisir une image'};
function edit(b){
  $('eName').value=b.name;$('eShelf').value=b.shelf;$('eCover').value='';$('coverTxt').textContent='Choisir une image';$('edit').returnValue='';$('edit').showModal();
  $('edit').onclose=async()=>{
    const a=$('edit').returnValue;
    try{
      if(a==='del'&&confirm('Supprimer ce livre ?')){
        let r=await sb.from('books').delete().eq('id',b.id);if(r.error)fail(r.error);
        await sb.storage.from('books').remove([b.path]);idb('readwrite',s=>s.delete(b.id)).catch(()=>{});
      }
      if(a==='ok'){
        const u={name:$('eName').value,shelf:$('eShelf').value.trim()||'Mes livres'};
        const f=$('eCover').files[0];
        if(f){const img=await createImageBitmap(f),c=document.createElement('canvas');c.width=300;c.height=450;
          const s=Math.max(300/img.width,450/img.height);c.getContext('2d').drawImage(img,(300-img.width*s)/2,(450-img.height*s)/2,img.width*s,img.height*s);u.cover=c.toDataURL('image/jpeg',.82)}
        const r=await sb.from('books').update(u).eq('id',b.id);if(r.error)fail(r.error);
      }
    }catch(err){alert('Erreur : '+err.message)}
    library();
  };
}

/* ---------- Lecteur ---------- */
let book,doc,task,observer,busy=false,session=0,timer,slots=[];
const view=$('view'),rng=$('rng'),cache=new Map();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const anim=(from,to,ms,fn)=>new Promise(ok=>{const t0=performance.now();(function f(t){const k=clamp((t-t0)/ms,0,1);fn(from+(to-from)*ease(k));k<1?requestAnimationFrame(f):ok()})(t0)});

const flush=()=>{clearTimeout(timer);if(!book||!doc)return;book.last_read=new Date().toISOString();book.pages=doc.numPages;
  sb.from('books').update({page:book.page,mode:book.mode,last_read:book.last_read,pages:book.pages}).eq('id',book.id).then(()=>{})};
function paint(n=book.page){
  const N=doc.numPages;rng.max=N;rng.value=n;
  rng.style.setProperty('--p',(N>1?(n-1)/(N-1)*100:100)+'%');
  $('pg').textContent=`Page ${n} sur ${N}`;$('pct').textContent=Math.round(n/N*100)+'%';
}
const setPage=n=>{book.page=n;paint();clearTimeout(timer);timer=setTimeout(flush,800)};

async function openBook(b){
  status('Ouverture…');
  try{
    let buf=await idb('readonly',s=>s.get(b.id)).catch(()=>null);
    if(!buf){const r=await sb.storage.from('books').download(b.path);if(r.error)fail(r.error);buf=await r.data.arrayBuffer();idb('readwrite',s=>s.put(buf.slice(0),b.id)).catch(()=>{})}
    book=b;task=pdfjs.getDocument({data:buf.slice(0)});doc=await task.promise;lang='';
    $('rtitle').textContent=b.name;$('rsub').textContent=b.shelf;
    $('speak').hidden=!('speechSynthesis' in window);
    $('reader').classList.add('on');status('');await show();
  }catch(e){status('');alert('Ouverture impossible : '+e.message)}
}

const reset=s=>{s.style.transform='';s.style.zIndex='';s.querySelector('.shade').style.opacity=0};
function getSheet(n){
  if(!cache.has(n))cache.set(n,(async()=>{
    const d=el('div','sheet'),c=await draw(doc,n,view.clientWidth-28,view.clientHeight-28);
    d.append(c,el('div','shade'));return d})());
  return cache.get(n);
}
function prefetch(){
  const p=book.page;for(const k of [...cache.keys()])if(Math.abs(k-p)>1)cache.delete(k);
  [p+1,p-1].forEach(n=>{if(n>=1&&n<=doc.numPages)getSheet(n)});
}

async function show(){
  const me=++session;observer?.disconnect();view.onscroll=null;view.replaceChildren();cache.clear();view.className=book.mode;busy=false;drag=null;
  $('mode').innerHTML=ic(book.mode==='flip'?'scroll':'bookopen');
  $('mode').title=book.mode==='flip'?'Passer en défilement':'Passer en mode livre';
  setPage(book.page);
  if(book.mode==='flip'){const s=await getSheet(book.page);if(me!==session)return;view.append(s);reset(s);prefetch();return}
  const v=(await doc.getPage(1)).getViewport({scale:1});slots=[];
  if(me!==session)return;
  for(let n=1;n<=doc.numPages;n++){const d=el('div','slot');d.dataset.n=n;d.style.aspectRatio=v.width+'/'+v.height;slots.push(d)}
  view.append(...slots);view.scrollTop=slots[book.page-1].offsetTop-6;
  observer=new IntersectionObserver(es=>es.forEach(async({target:t,isIntersecting:i})=>{
    t.dataset.on=i?1:'';
    if(!i){t.replaceChildren();return}
    const c=await draw(doc,+t.dataset.n,Math.min(view.clientWidth-20,900));
    if(t.dataset.on&&me===session){c.style.width='100%';c.style.height='auto';t.replaceChildren(c)}
  }),{root:view,rootMargin:'700px'});
  slots.forEach(s=>observer.observe(s));
  view.onscroll=()=>{const mid=view.scrollTop+view.clientHeight/2;let cur=1;for(const s of slots){if(s.offsetTop<=mid)cur=+s.dataset.n;else break}if(cur!==book.page)setPage(cur)};
}

/* tourner les pages : suit le doigt, puis termine l'animation */
function place({dir,top,under},p){
  const q=dir>0?p:1-p;
  top.style.transform=`rotateY(${-100*q}deg)`;top.querySelector('.shade').style.opacity=q*.5;
  under.querySelector('.shade').style.opacity=(dir>0?1-p:p)*.45;
  under.style.transform=`scale(${.96+.04*(dir>0?p:1-p)})`;
}
async function begin(dir){
  const n=book.page+dir;if(n<1||n>doc.numPages)return null;
  const [cur,nb]=await Promise.all([getSheet(book.page),getSheet(n)]);
  const ctx={dir,n,cur,nb,top:dir>0?cur:nb,under:dir>0?nb:cur,me:session};
  if(!nb.isConnected)view.append(nb);
  ctx.top.style.zIndex=2;ctx.under.style.zIndex=1;place(ctx,0);return ctx;
}
function settle(ctx,commit){
  const {cur,nb,n}=ctx;
  if(commit){cur.remove();reset(cur);reset(nb);setPage(n)}else{nb.remove();reset(cur);reset(nb)}
}
async function turn(dir,auto){
  if(busy||book.mode!=='flip')return;busy=true;
  const ctx=await begin(dir);if(!ctx||ctx.me!==session){busy=false;return}
  await anim(0,1,650,p=>place(ctx,p));if(ctx.me!==session)return;
  settle(ctx,true);busy=false;prefetch();if(!auto)restartRead();
}
let drag=null;
view.onpointerdown=e=>{if(book.mode!=='flip'||busy||drag)return;drag={x0:e.clientX,t0:performance.now(),id:e.pointerId,dir:0,p:0}};
view.onpointermove=e=>{
  const d=drag;if(!d)return;const dx=e.clientX-d.x0;
  if(!d.dir){
    if(Math.abs(dx)<12)return;const dir=dx<0?1:-1;
    if(book.page+dir<1||book.page+dir>doc.numPages){drag=null;return}
    d.dir=dir;busy=true;try{view.setPointerCapture(d.id)}catch{}
    d.ready=begin(dir).then(c=>{d.ctx=c;if(c)place(c,d.p);return c});
  }
  d.p=clamp(-dx*d.dir/(view.clientWidth*.75),0,1);
  if(d.ctx)place(d.ctx,d.p);
};
const up=async e=>{
  const d=drag;if(!d)return;drag=null;
  if(!d.dir){const r=view.getBoundingClientRect();if(e.type==='pointerup'&&!busy)turn(e.clientX-r.left>r.width/2?1:-1);return}
  const ctx=await d.ready;if(!ctx||ctx.me!==session){busy=false;return}
  const v=Math.abs(e.clientX-d.x0)/Math.max(1,performance.now()-d.t0),p=d.p,commit=p>.35||(v>.45&&p>.08);
  await anim(p,commit?1:0,Math.max(150,420*Math.abs((commit?1:0)-p)),q=>place(ctx,q));
  if(ctx.me!==session)return;
  settle(ctx,commit);busy=false;prefetch();if(commit)restartRead();
};
view.onpointerup=up;view.onpointercancel=up;
document.addEventListener('keydown',e=>{
  if(!$('reader').classList.contains('on'))return;
  if(e.key==='ArrowRight')turn(1);else if(e.key==='ArrowLeft')turn(-1);else if(e.key==='Escape')closeReader();
});

async function goTo(n,auto){
  n=clamp(n,1,doc.numPages);
  if(book.mode==='scroll'){view.scrollTo({top:slots[n-1].offsetTop-6,behavior:auto?'smooth':'auto'});return}
  if(n===book.page||busy)return;busy=true;const me=session;
  const s=await getSheet(n);if(me!==session)return;
  view.replaceChildren(s);reset(s);s.animate([{opacity:0,transform:'scale(.96)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'});
  setPage(n);prefetch();busy=false;if(!auto)restartRead();
}
rng.oninput=()=>{const n=+rng.value;rng.style.setProperty('--p',(doc.numPages>1?(n-1)/(doc.numPages-1)*100:100)+'%');$('pg').textContent=`Page ${n} sur ${doc.numPages}`;$('pct').textContent=Math.round(n/doc.numPages*100)+'%'};
rng.onchange=()=>goTo(+rng.value);
$('mode').onclick=()=>{book.mode=book.mode==='flip'?'scroll':'flip';stopSpeak();show()};
function closeReader(){
  stopSpeak();flush();session++;observer?.disconnect();view.onscroll=null;view.replaceChildren();cache.clear();
  $('reader').classList.remove('on');task?.destroy();render();
}
$('back').onclick=closeReader;
let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if($('reader').classList.contains('on')&&book.mode==='flip')show()},300)});

/* ---------- Lecture audio (voix du téléphone, sans API) ---------- */
let speaking=false,readTok=0,rate=1,lang='';
const RATES=[1,1.25,1.5,.85];
async function pageText(n){const p=await doc.getPage(n),tc=await p.getTextContent();return tc.items.map(i=>i.str+(i.hasEOL?' ':'')).join(' ').replace(/\s+/g,' ').trim()}
function chunk(t){const s=t.match(/[^.!?…]+[.!?…]+["»”)]*\s*|[^.!?…]+$/g)||[t],out=[];let c='';for(const x of s){if(c&&(c+x).length>220){out.push(c);c=x}else c+=x}if(c.trim())out.push(c);return out}
function guessLang(t){const fr=(t.match(/\b(le|la|les|des|une|est|et|que|qui|dans|pour|pas|sur)\b/gi)||[]).length,en=(t.match(/\b(the|and|of|to|is|that|with|for|was|you)\b/gi)||[]).length;return fr>=en?'fr-FR':'en-US'}
function pickVoice(l){const v=speechSynthesis.getVoices().filter(x=>x.lang.toLowerCase().replace('_','-').startsWith(l.slice(0,2).toLowerCase()));return v.find(x=>/enhanced|premium|amélioré/i.test(x.name))||v.find(x=>x.lang.toLowerCase().replace('_','-')===l.toLowerCase())||v[0]}
const say=t=>new Promise(ok=>{const u=new SpeechSynthesisUtterance(t);u.lang=lang;const v=pickVoice(lang);if(v)u.voice=v;u.rate=rate;u.onend=u.onerror=ok;speechSynthesis.speak(u)});
function uiSpeak(){$('speak').classList.toggle('on',speaking);$('speak').innerHTML=ic(speaking?'pause':'speaker');$('rate').hidden=!speaking;$('rate').textContent=rate+'×'}
function stopSpeak(){if(!('speechSynthesis' in window))return;speaking=false;readTok++;speechSynthesis.cancel();uiSpeak()}
async function readFrom(n){
  const tok=++readTok;let empty=0;
  while(speaking&&tok===readTok&&n<=doc.numPages){
    const t=await pageText(n);if(tok!==readTok)return;
    if(t){empty=0;if(!lang)lang=guessLang(t);for(const part of chunk(t)){if(tok!==readTok)return;await say(part)}}
    else if(++empty>=3){stopSpeak();alert('Ce PDF ne contient pas de texte lisible (scan ou images).');return}
    if(tok!==readTok)return;
    if(++n>doc.numPages)break;
    if(book.mode==='flip')await turn(1,true);else await goTo(n,true);
  }
  if(tok===readTok)stopSpeak();
}
function restartRead(){if(speaking){speechSynthesis.cancel();readFrom(book.page)}}
$('speak').onclick=()=>{
  if(speaking){stopSpeak();return}
  speechSynthesis.speak(new SpeechSynthesisUtterance(' '));  // débloque la voix sur iPhone (geste utilisateur)
  speaking=true;uiSpeak();readFrom(book.page);
};
$('rate').onclick=()=>{rate=RATES[(RATES.indexOf(rate)+1)%RATES.length];uiSpeak();restartRead()};

/* ---------- Compte ---------- */
const ui=async()=>{$('auth').hidden=!!user;$('app').hidden=!user;if(user)await library()};
sb.auth.onAuthStateChange((_e,s)=>{const u=s?.user||null;if(u?.id===user?.id)return;user=u;ui()});
user=(await sb.auth.getSession()).data.session?.user||null;await ui();
const cred=()=>({email:$('email').value.trim(),password:$('pwd').value});
$('authForm').onsubmit=async e=>{e.preventDefault();$('authMsg').textContent='';const {error}=await sb.auth.signInWithPassword(cred());if(error)$('authMsg').textContent=error.message};
$('signup').onclick=async()=>{if(!$('authForm').reportValidity())return;const {data,error}=await sb.auth.signUp(cred());
  $('authMsg').textContent=error?error.message:(data.session?'':'Compte créé : confirme ton e-mail puis connecte-toi.')};
$('logout').onclick=()=>sb.auth.signOut();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
