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
  expand:'<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  shelf:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M7 12V7M11 12V5M15 12V8M8 21v-6M13 21v-4M17 21v-5"/>',
  up:'<path d="M18 15l-6-6-6 6"/>',
  down:'<path d="M6 9l6 6 6-6"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  pencil:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  brush:'<path d="M9.06 11.9l8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>',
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
  all=data.sort(byPos);refresh();
}
function bar(p){const b=el('div','bar'),i=el('i');i.style.setProperty('--p',p+'%');b.append(i);return b}
function render(){
  const q=$('q').value.trim().toLowerCase(),root=$('library');
  $('count').textContent=all.length+(all.length>1?' livres':' livre');
  $('shelves').replaceChildren(...shelfNames().map(n=>new Option(n)));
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
  const shelves=new Map();shelfNames().forEach(n=>{const it=list.filter(b=>b.shelf===n);if(it.length)shelves.set(n,it)});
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

/* ---------- Bannière & couleurs adaptatives ---------- */
const PAL_KEYS=['--ac','--ac2','--acs','--on','--bg0','--g1','--g2','--g3','--glass','--r1','--r2','--plk1','--plk2'];
function rgb2hsl(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;
  if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return[h,s,l]}
function hsl2rgb(h,s,l){h=((h%360)+360)%360;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return[f(0),f(8),f(4)].map(x=>Math.round(x*255))}
const HSL=(h,s,l,a=1)=>`hsl(${Math.round(((h%360)+360)%360)} ${Math.round(s*100)}% ${Math.round(l*100)}% / ${a})`;
const loadImg=src=>new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ko;i.src=src});
async function paletteFrom(src){
  const im=await loadImg(src),c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d');x.drawImage(im,0,0,32,32);
  const d=x.getImageData(0,0,32,32).data,bk=Array.from({length:12},()=>({w:0,r:0,g:0,b:0}));let R=0,G=0,B=0,n=0;
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2],[h,s,l]=rgb2hsl(r,g,b);R+=r;G+=g;B+=b;n++;
    const w=s*Math.max(0,1-Math.abs(l-.5)*1.7);
    if(w>.03){const k=bk[Math.floor(h/30)%12];k.w+=w;k.r+=r*w;k.g+=g*w;k.b+=b*w}
  }
  const best=bk.reduce((a,b)=>b.w>a.w?b:a),[mh,ms]=rgb2hsl(R/n,G/n,B/n);
  let ah=mh,as=.6;
  if(best.w>.8)[ah,as]=rgb2hsl(best.r/best.w,best.g/best.w,best.b/best.w);
  as=Math.max(.55,Math.min(.9,as));const bh=ms>.15?mh:ah;
  const rgb=hsl2rgb(ah,as,.66),lum=(.299*rgb[0]+.587*rgb[1]+.114*rgb[2])/255;
  return{'--ac':HSL(ah,as,.66),'--ac2':HSL(ah-14,as,.56),'--acs':HSL(ah,as,.6,.4),'--on':lum>.5?'#1b120c':'#ffffff','--bg0':HSL(bh,.5,.055),
    '--g1':HSL(ah,.6,.42,.85),'--g2':HSL(bh+28,.5,.3,.7),'--g3':HSL(bh-22,.5,.17,.95),'--glass':HSL(bh,.35,.13,.5),
    '--r1':HSL(ah,.45,.3,.55),'--r2':HSL(bh,.5,.16,.7),'--plk1':HSL(ah,.35,.75,.22),'--plk2':HSL(bh,.4,.1,.5)};
}
function applyPalette(css){
  const s=document.documentElement.style;PAL_KEYS.forEach(k=>s.removeProperty(k));if(css)for(const k in css)s.setProperty(k,css[k]);
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=css?.['--bg0']||'#1b120c';
  try{css?localStorage.setItem('liseuse.pal',JSON.stringify(css)):localStorage.removeItem('liseuse.pal')}catch{}
}
function setBanner(src){$('banner').style.backgroundImage=src?`url("${src}")`:'';document.documentElement.classList.toggle('has-banner',!!src)}
function cacheBanner(src){try{src?localStorage.setItem('liseuse.banner',src):localStorage.removeItem('liseuse.banner')}catch{}}
async function loadProfile(){
  try{
    const r=await sb.from('profiles').select('banner').maybeSingle(),src=r.data?.banner||null;
    if(src){setBanner(src);applyPalette(await paletteFrom(src))}else{setBanner(null);applyPalette(null)}
    cacheBanner(src);
  }catch{}
}
try{const p=JSON.parse(localStorage.getItem('liseuse.pal')||'null'),b=localStorage.getItem('liseuse.banner');if(p){applyPalette(p);setBanner(b)}}catch{}
async function bannerFromFile(f){
  const im=await createImageBitmap(f),s=Math.min(1,1200/Math.max(im.width,im.height)),c=document.createElement('canvas');
  c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.78);
}
const saveBanner=src=>sb.from('profiles').upsert({user_id:user.id,banner:src,updated_at:new Date().toISOString()});
$('banFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;status('Application de la bannière…');
  try{
    const src=await bannerFromFile(f),css=await paletteFrom(src);
    setBanner(src);applyPalette(css);cacheBanner(src);
    const r=await saveBanner(src);if(r.error)fail(r.error);status('Bannière enregistrée',1600);
  }catch(err){status('');alert('Bannière impossible : '+err.message)}
  $('banDlg').close();
};
$('banDel').onclick=async()=>{setBanner(null);applyPalette(null);cacheBanner(null);$('banDlg').close();try{await saveBanner(null)}catch{}};
const GAPS={air:'16px',normal:'2px',tight:'-20px'};
function setGap(g,save){
  if(!GAPS[g])g='normal';$('shelf').style.setProperty('--gap',GAPS[g]);
  $('segGap').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===g));
  if(save)try{localStorage.setItem('liseuse.gap',g)}catch{}
}
$('segGap').onclick=e=>{const v=e.target.closest('button')?.dataset.v;if(v)setGap(v,true)};
$('gapReset').onclick=async()=>{
  all.forEach(b=>b.gap=null);renderShelf();
  const r=await sb.from('books').update({gap:null}).neq('id','00000000-0000-0000-0000-000000000000');
  status(r.error?'Erreur : '+r.error.message:'Chevauchements retirés',1600);
};
$('brush').onclick=()=>$('banDlg').showModal();
try{setGap(localStorage.getItem('liseuse.gap')||'normal')}catch{setGap('normal')}

/* ---------- Étagère 3D ---------- */
let shelfOrder=[],tab='lib',editing=false;
const byPos=(a,b)=>(a.position??1e9)-(b.position??1e9)||String(a.created_at).localeCompare(String(b.created_at));
function shelfNames(){const out=[...new Set(shelfOrder)];for(const b of all)if(!out.includes(b.shelf))out.push(b.shelf);return out}
const saveShelves=()=>{shelfOrder=shelfNames();sb.auth.updateUser({data:{shelves:shelfOrder}}).then(()=>{},()=>{})};
function refresh(){render();renderShelf()}
const hash=s=>[...String(s)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
const colors=new Map();
function colorOf(b){
  const k=b.id+(b.cover?.length||0);if(colors.has(k))return colors.get(k);
  const p=new Promise(ok=>{
    const fb=()=>ok({css:`hsl(${hash(b.name)%360} 35% 28%)`,dark:true});
    if(!b.cover)return fb();
    const im=new Image();im.onerror=fb;
    im.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(im,0,0,8,8);
      const d=x.getImageData(0,0,8,8).data;let r=0,g=0,bl=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];bl+=d[i+2]}
      const n=d.length/4;r=r/n|0;g=g/n|0;bl=bl/n|0;ok({css:`rgb(${r},${g},${bl})`,dark:.299*r+.587*g+.114*bl<150})}catch{fb()}};
    im.src=b.cover;
  });
  colors.set(k,p);return p;
}
function book3d(b,i){
  const t=Math.max(16,Math.min(44,Math.round((b.pages||140)/9))),d=el('div','b3');
  d.dataset.id=b.id;d.title=b.name;d.style.setProperty('--t',t+'px');d.style.setProperty('--i',i%7);
  d.style.setProperty('--ry',(22+(hash(b.id)%9)-4)+'deg');
  d.innerHTML='<div class="cub"><div class="f front"><img alt=""></div><div class="f back"></div><div class="f left"><span></span></div><div class="f right"></div><div class="f top3"></div></div>';
  d.querySelector('img').src=b.cover||'icon.png';d.querySelector('.left span').textContent=b.name;
  if(b.pages&&b.page>1)d.querySelector('.front').append(bar(pct(b)));
  if(b.gap!=null){d.classList.add('cg');d.style.setProperty('--g',b.gap+'px')}
  colorOf(b).then(c=>{d.style.setProperty('--sp',c.css);d.style.setProperty('--sc',c.dark?'#fff':'#1b120c')});
  return d;
}
function tool(icon,act,label,dis){const b=el('button','mini'+(dis?' dis':''));b.dataset.act=act;b.setAttribute('aria-label',label);b.innerHTML=ic(icon);return b}
function renderShelf(){
  const root=$('shelf');root.replaceChildren();root.classList.toggle('editing',editing);
  const names=shelfNames();
  if(!names.length){root.innerHTML='<div class="empty glass"><span class="ico" data-i="shelf"></span><h2>Ton étagère est vide</h2><p>Importe un PDF avec le bouton +.</p></div>';paintIcons(root);return}
  names.forEach((name,si)=>{
    const items=all.filter(b=>b.shelf===name),sec=el('section','shsec');sec.dataset.shelf=name;
    const head=el('div','shh'),tools=el('div','shtools');
    tools.append(tool('pencil','rename','Renommer'),tool('up','up','Monter',si===0),tool('down','down','Descendre',si===names.length-1));
    if(!items.length)tools.append(tool('trash','del','Supprimer l’étagère'));
    const op=tool('expand','open','Ouvrir l\u2019étagère');op.classList.add('opn');if(!items.length)op.classList.add('dis');
    head.append(el('h2',null,name),el('span','n',items.length+(items.length>1?' livres':' livre')),op,tools);
    const cs=el('div','case'),row=el('div','rowbooks');row.dataset.shelf=name;
    items.forEach((b,i)=>row.append(book3d(b,i)));
    cs.append(row,el('div','plank'));sec.append(head,cs);root.append(sec);
  });
}
function setTab(t){
  tab=t;$('library').hidden=t!=='lib';$('shelf').hidden=t!=='shelf';$('shActions').hidden=t!=='shelf';document.querySelector('.search').hidden=t!=='lib';
  document.documentElement.classList.toggle('on-shelf',t==='shelf');
  $('navHome').classList.toggle('on',t==='lib');$('navShelf').classList.toggle('on',t==='shelf');$('ttl').textContent=t==='lib'?'Bibliothèque':'Étagère';
  if(t!=='shelf'&&editing)toggleEdit(false);scrollTo(0,0);
}
function toggleEdit(on){editing=on;$('shEdit').classList.toggle('on',on);$('shEdit').textContent=on?'Terminé':'Ranger';renderShelf()}
$('navHome').onclick=()=>setTab('lib');$('navShelf').onclick=()=>{setTab('shelf');renderShelf()};
$('shEdit').onclick=()=>toggleEdit(!editing);
$('shNew').onclick=()=>{
  const n=(prompt('Nom de la nouvelle étagère')||'').trim();if(!n)return;
  if(shelfNames().includes(n)){alert('Cette étagère existe déjà.');return}
  shelfOrder=[...shelfNames(),n];saveShelves();if(!editing)toggleEdit(true);else renderShelf();
};
let justDragged=false;
$('shelf').addEventListener('click',async e=>{
  if(justDragged)return;
  const bk=e.target.closest('.b3');
  if(bk){const b=all.find(x=>String(x.id)===bk.dataset.id);if(!b)return;
    if(editing)edit(b);else{bk.classList.add('pull');setTimeout(()=>{openBook(b);setTimeout(()=>bk.classList.remove('pull'),600)},280)}
    return}
  const sh=e.target.closest('.shh');
  if(sh&&!editing&&!e.target.closest('.shtools')){openShelfFocus(sh.parentElement.dataset.shelf);return}
  const cs=e.target.closest('.case');if(cs&&!editing&&!e.target.closest('.mini')){openShelfFocus(cs.parentElement.dataset.shelf);return}
  const t=e.target.closest('.mini');if(!t||t.classList.contains('dis'))return;
  const name=t.closest('.shsec').dataset.shelf,names=shelfNames(),i=names.indexOf(name);
  if(t.dataset.act==='rename'){
    const n=(prompt('Nouveau nom de l’étagère',name)||'').trim();if(!n||n===name)return;
    if(names.includes(n)){alert('Cette étagère existe déjà.');return}
    const r=await sb.from('books').update({shelf:n}).eq('shelf',name);if(r.error){alert(r.error.message);return}
    all.forEach(b=>{if(b.shelf===name)b.shelf=n});names[i]=n;shelfOrder=names;saveShelves();refresh();
  }else if(t.dataset.act==='up'||t.dataset.act==='down'){
    const j=i+(t.dataset.act==='up'?-1:1);[names[i],names[j]]=[names[j],names[i]];shelfOrder=names;saveShelves();refresh();
  }else if(t.dataset.act==='del'){shelfOrder=names.filter(n=>n!==name);saveShelves();refresh()}
});

/* ranger : glisser-déposer un livre (d'une étagère à l'autre ou dans la même) */
let dg=null;
$('shelf').addEventListener('pointerdown',e=>{
  if(!editing||e.button>0)return;const b=e.target.closest('.b3');if(!b)return;
  dg={el:b,x0:e.clientX,y0:e.clientY,on:false,last:e};
});
function flipMove(fn){
  const els=[...document.querySelectorAll('#shelf .b3')],before=new Map(els.map(x=>[x,x.getBoundingClientRect()]));
  fn();
  els.forEach(x=>{if(x.classList.contains('ghost'))return;const a=before.get(x),b=x.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;
    if(dx||dy)x.animate([{translate:`${dx}px ${dy}px`},{translate:'0 0'}],{duration:200,easing:'ease-out'})});
}
function startDrag(e){
  const r=dg.el.getBoundingClientRect(),g=dg.el.cloneNode(true);
  g.classList.add('ghost');g.style.width=r.width+'px';g.style.height=r.height+'px';g.style.left=r.left+'px';g.style.top=r.top+'px';
  document.body.append(g);dg.ghost=g;dg.dx=e.clientX-r.left;dg.dy=e.clientY-r.top;dg.on=true;
  dg.el.classList.add('dragging');navigator.vibrate?.(8);autoScroll();
}
function moveDrag(e){
  dg.last=e;dg.ghost.style.left=(e.clientX-dg.dx)+'px';dg.ghost.style.top=(e.clientY-dg.dy)+'px';
  const row=[...document.querySelectorAll('#shelf .case')].find(c=>{const r=c.getBoundingClientRect();return e.clientY>=r.top-20&&e.clientY<=r.bottom+20})?.querySelector('.rowbooks');
  if(!row)return;
  const ref=[...row.querySelectorAll('.b3:not(.dragging)')].find(s=>{const r=s.getBoundingClientRect();return e.clientX<r.left+r.width/2})||null;
  const inPlace=dg.el.parentElement===row&&(ref?dg.el.nextElementSibling===ref:dg.el===row.lastElementChild);
  if(!inPlace)flipMove(()=>row.insertBefore(dg.el,ref));
}
function autoScroll(){
  if(!dg?.on)return;const e=dg.last,H=innerHeight;
  if(e.clientY<100)scrollBy(0,-14);else if(e.clientY>H-130)scrollBy(0,14);
  const row=dg.el.parentElement;if(row?.classList.contains('rowbooks')){const r=row.getBoundingClientRect();
    if(e.clientX<r.left+50)row.scrollLeft-=12;else if(e.clientX>r.right-50)row.scrollLeft+=12}
  requestAnimationFrame(autoScroll);
}
addEventListener('pointermove',e=>{
  if(!dg)return;
  if(!dg.on){if(Math.hypot(e.clientX-dg.x0,e.clientY-dg.y0)<8)return;startDrag(e)}
  moveDrag(e);
});
async function endDrag(){
  const d=dg;dg=null;if(!d?.on)return;
  /* espace laissé par l'utilisateur entre ce livre et le précédent : négatif = chevauchement */
  const row=d.el.parentElement,prev=d.el.previousElementSibling,gl=parseFloat(d.ghost.style.left);
  let gap,def=parseInt(GAPS[localStorage.getItem('liseuse.gap')||'normal']||'2');
  if(prev&&prev.classList.contains('b3')){gap=gl-prev.getBoundingClientRect().right;gap=Math.max(-Math.round(prev.offsetWidth*.85),Math.min(90,Math.round(gap)))}
  else{gap=Math.max(0,Math.min(160,Math.round(gl-(row.getBoundingClientRect().left+18))))}
  if(Math.abs(gap-def)<=8)gap=null;
  d.ghost.remove();d.el.classList.remove('dragging');justDragged=true;setTimeout(()=>justDragged=false,120);
  const moved=all.find(y=>String(y.id)===d.el.dataset.id),ups=[];
  document.querySelectorAll('#shelf .rowbooks').forEach(r=>[...r.querySelectorAll('.b3')].forEach((x,i)=>{
    const b=all.find(y=>String(y.id)===x.dataset.id);
    if(b&&(b.shelf!==r.dataset.shelf||b.position!==i)){b.shelf=r.dataset.shelf;b.position=i;ups.push(b)}}));
  if(moved&&(moved.gap??null)!==gap){moved.gap=gap;if(!ups.includes(moved))ups.push(moved)}
  if(!ups.length)return;
  all.sort(byPos);
  const rs=await Promise.all(ups.map(b=>sb.from('books').update({shelf:b.shelf,position:b.position,gap:b.gap??null}).eq('id',b.id)));
  const bad=rs.find(r=>r.error);status(bad?'Erreur : '+bad.error.message:'Rangé',1600);
  render();renderShelf();
}
addEventListener('pointerup',endDrag);addEventListener('pointercancel',endDrag);

/* ---------- Vue « dans l'étagère » : tranches, défilement infini ---------- */
const fc=$('focus'),fStage=$('fStage'),fInfo=$('fInfo');
const thick=b=>Math.max(16,Math.min(44,Math.round((b.pages||140)/9)));
const SC=1.45,smooth=t=>t*t*(3-2*t),lerp=(a,b,t)=>a+(b-a)*t,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const mod=(a,n)=>a,wrapD=(d,L)=>d,ease3=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
let F=null;
const hideOriginals=()=>F&&document.querySelectorAll(`#shelf .rowbooks[data-shelf="${CSS.escape(F.name)}"] .b3`).forEach(x=>x.style.visibility='hidden');
function captureStarts(){
  const m=new Map(),vw=fStage.clientWidth,vh=fStage.clientHeight;
  document.querySelectorAll(`#shelf .rowbooks[data-shelf="${CSS.escape(F.name)}"] .b3`).forEach(x=>{
    const r=x.getBoundingClientRect();m.set(x.dataset.id,{x:r.left+r.width/2-vw/2,y:r.top+r.height/2-vh*.46,ry:parseFloat(x.style.getPropertyValue('--ry'))||22})});
  F.items.forEach(it=>{it.s=m.get(String(it.b.id))||{x:0,y:0,ry:22}});
}
function openShelfFocus(name){
  if(F||editing)return;
  const books=all.filter(b=>b.shelf===name);if(!books.length)return;
  fc.classList.add('on');document.documentElement.style.overflow='hidden';
  const vw=fStage.clientWidth,base=books.reduce((a,b)=>a+thick(b)*SC+SC*2+3,0);
  const reps=1,items=[];
  for(let r=0;r<reps;r++)books.forEach(b=>items.push({b,clone:r>0}));
  let pos=0;
  items.forEach((it,i)=>{it.i=i;it.t=thick(it.b)*SC;it.w=40;it.p=pos+it.w/2;pos+=it.w;
    const e=book3d(it.b,0);e.className='fb';e.removeAttribute('title');it.el=e;it.cub=e.querySelector('.cub');fStage.append(e)});
  F={name,items,L:pos,c:0,v:0,P:0,books,vw,last:performance.now(),shown:null,cur:0};
  captureStarts();
  const first=items.filter(i=>!i.clone).reduce((a,b)=>Math.abs(b.s.x)<Math.abs(a.s.x)?b:a);
  F.c=first.p;F.cur=first.i;
  items.forEach(it=>{it.st=cl(Math.abs(wrapD(it.p-first.p,F.L))/Math.max(260,F.L/2),0,1)});
  hideOriginals();$('fName').textContent=name;
  F.anim={from:0,to:1,t0:performance.now(),dur:950};
  kick();
}
function kick(){if(F&&!F.raf){F.last=performance.now();F.raf=requestAnimationFrame(Fframe)}}
function Fclamp(){const a=F.items[0].p,b=F.items[F.items.length-1].p;F.c=cl(F.c,a,b)}
function nearest(c){
  const m=c;let best=0,bd=1e9;
  F.items.forEach((it,i)=>{const d=wrapD(it.p-m,F.L);if(Math.abs(d)<Math.abs(bd)){bd=d;best=i}});
  return{idx:best,target:c+bd};
}
function goIdx(j){F.target=F.items[cl(j,0,F.items.length-1)].p;F.v=0;F.fly=false;F.snap=true;kick()}
function Fframe(now){
  if(!F)return;
  const dt=Math.min(32,Math.max(1,now-F.last));F.last=now;
  if(F.anim){const k=cl((now-F.anim.t0)/F.anim.dur,0,1);F.P=lerp(F.anim.from,F.anim.to,k);if(k>=1){const d=F.anim.done;F.anim=null;d&&d()}}
  if(!F)return;
  if(!F.dragging&&!F.closing){
    if(F.fly){F.c+=F.v*dt;F.v*=Math.exp(-dt*.0032);const o=F.c;Fclamp();if(o!==F.c)F.v=0;if(Math.abs(F.v)<.12){F.fly=false;F.target=nearest(F.c).target;F.snap=true}}
    if(F.snap){const w=.015,x=F.target-F.c;F.v+=(w*w*x-2*w*F.v)*dt;F.c+=F.v*dt;Fclamp();if(Math.abs(x)<.25&&Math.abs(F.v)<.01){F.c=F.target;F.v=0;F.snap=false}}
  }
  Frender(now);
  if(F.anim||F.dragging||F.fly||F.snap||F.drag||F.pull)F.raf=requestAnimationFrame(Fframe);else F.raf=0;
}
function Frender(now){
  const {items,L,vw,P}=F,c=mod(F.c,L);let ci=0,cd=1e9;
  items.forEach((it,i)=>{
    const D=wrapD(it.p-c,L),ad=Math.abs(D);if(ad<cd){cd=ad;ci=i}
    const foc=1-smooth(cl(ad/110,0,1));
    let x=D+cl(D/70,-1,1)*34,y=-10*foc,z=-Math.min(ad,600)*.08+60*foc,ry=68-24*foc,sc=SC*(1+.06*foc);
    if(F.pull&&F.pull.it===it){const k=ease3(cl((now-F.pull.t0)/280,0,1));z+=170*k;ry-=46*k;y-=12*k}
    const m=P>=1?1:ease3(cl((P-it.st*.35)/.65,0,1));
    if(m<1){x=lerp(it.s.x,x,m);y=lerp(it.s.y,y,m);ry=lerp(it.s.ry,ry,m);z=lerp(0,z,m);sc=lerp(1,sc,m)}
    const e=it.el;
    e.style.visibility=(ad<vw*.72||m<1)?'visible':'hidden';
    e.style.opacity=it.clone?Math.min(m,1-cl((ad-vw*.4)/(vw*.3),0,1)):1-cl((ad-vw*.4)/(vw*.3),0,1);
    e.style.zIndex=Math.round(2000-ad);
    e.style.transform=`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,${z.toFixed(2)}px) scale(${sc.toFixed(4)})`;
    it.cub.style.transform=`rotateY(${ry.toFixed(2)}deg)`;
  });
  $('focus').querySelector('.fbg').style.opacity=cl(P*1.5,0,1);
  const ui=cl((P-.55)/.45,0,1);$('focus').querySelector('.fhead').style.opacity=ui;fInfo.style.opacity=ui;fStage.querySelector('.plank').style.setProperty('--po',cl((P-.4)/.5,0,1));
  if(ci!==F.cur||!F.shown){F.cur=ci;Finfo()}
}
function Finfo(){
  const it=F.items[F.cur],b=it.b;if(F.shown===b)return;F.shown=b;
  $('fTitle').textContent=b.name;
  $('fMeta').textContent=b.pages?(b.page>1?`${pct(b)}% lu · page ${b.page} sur ${b.pages}`:`${b.pages} pages`):'';
  $('fBar').style.setProperty('--p',pct(b)+'%');
  $('fCount').textContent=(F.books.indexOf(b)+1)+' / '+F.books.length;
  fInfo.classList.remove('in');void fInfo.offsetWidth;fInfo.classList.add('in');
}
function Fsync(){if(!F)return;F.shown=null;hideOriginals();Finfo()}
function closeFocus(){
  if(!F||F.closing)return;F.closing=true;F.fly=false;F.snap=false;F.v=0;F.pull=null;
  captureStarts();hideOriginals();
  F.anim={from:F.P,to:0,t0:performance.now(),dur:700,done:()=>{
    F.items.forEach(it=>it.el.remove());document.querySelectorAll(`#shelf .rowbooks[data-shelf="${CSS.escape(F.name)}"] .b3`).forEach(x=>x.style.visibility='');
    cancelAnimationFrame(F.raf);F=null;fc.classList.remove('on');document.documentElement.style.overflow='';
    $('focus').querySelector('.fbg').style.opacity=0}};
  kick();
}
function readFocused(){
  if(!F||F.pull||F.closing)return;const it=F.items[F.cur];
  F.pull={it,t0:performance.now()};kick();
  setTimeout(()=>{openBook(it.b);setTimeout(()=>{if(F){F.pull=null;kick()}},700)},300);
}
$('fBack').onclick=closeFocus;$('fRead').onclick=readFocused;
fc.addEventListener('pointerdown',e=>{
  if(!F||F.closing||e.target.closest('button'))return;
  F.drag={x:e.clientX,lx:e.clientX,lt:performance.now(),moved:0,vs:0,el:e.target.closest('.fb')};
  F.fly=false;F.snap=false;F.v=0;kick();
});
fc.addEventListener('pointermove',e=>{
  const d=F?.drag;if(!d)return;
  const dx=e.clientX-d.lx,now=performance.now(),dt=Math.max(1,now-d.lt);
  d.moved+=Math.abs(dx);
  if(d.moved>6&&!F.dragging){F.dragging=true;try{fc.setPointerCapture(e.pointerId)}catch{}}
  if(F.dragging){F.c-=dx;Fclamp();d.vs=d.vs*.6+(-dx/dt)*.4}
  d.lx=e.clientX;d.lt=now;
});
const Fup=()=>{
  const d=F?.drag;if(!d)return;F.drag=null;
  if(!F.dragging){
    if(d.el){const it=F.items.find(i=>i.el===d.el),D=wrapD(it.p-mod(F.c,F.L),F.L);if(Math.abs(D)<it.w*.7)readFocused();else goIdx(it.i)}
    else{F.target=nearest(F.c).target;F.snap=true;kick()}
    return;
  }
  F.dragging=false;
  let v=cl(d.vs,-4,4);if(performance.now()-d.lt>90)v=0;F.v=v;
  if(Math.abs(v)>.25)F.fly=true;else{F.target=nearest(F.c).target;F.snap=true}
  kick();
};
fc.addEventListener('pointerup',Fup);fc.addEventListener('pointercancel',Fup);
fc.addEventListener('wheel',e=>{
  if(!F||F.closing)return;e.preventDefault();
  F.c+=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*.9;Fclamp();F.fly=false;F.snap=false;F.v=0;
  clearTimeout(F.wt);F.wt=setTimeout(()=>{if(F){F.target=nearest(F.c).target;F.snap=true;kick()}},110);kick();
},{passive:false});
document.addEventListener('keydown',e=>{
  if(!F||F.closing||reader.classList.contains('on'))return;
  if(e.key==='ArrowRight')goIdx(nearest(F.c).idx+1);else if(e.key==='ArrowLeft')goIdx(nearest(F.c).idx-1);
  else if(e.key==='Escape')closeFocus();else if(e.key==='Enter')readFocused();
});

/* ---------- Lecteur ---------- */
const prefs=Object.assign({theme:'light',fs:20,font:'serif',voice:'',pitch:.7,rate:.95,pause:1},(()=>{try{return JSON.parse(localStorage.getItem('liseuse.prefs')||'{}')}catch{return{}}})());
const savePrefs=()=>{try{localStorage.setItem('liseuse.prefs',JSON.stringify(prefs))}catch{}};
let book,doc,task,observer,busy=false,session=0,timer,slots=[],imm=false,nativeFs=false,tb={};
const view=$('view'),rng=$('rng'),reader=$('reader'),panel=$('panel'),cache=new Map(),ptext=new Map();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const anim=(from,to,ms,fn)=>new Promise(ok=>{const t0=performance.now();(function f(t){const k=clamp((t-t0)/ms,0,1);fn(from+(to-from)*ease(k));k<1?requestAnimationFrame(f):ok()})(t0)});
const tick=()=>new Promise(r=>setTimeout(r));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const isOpen=()=>reader.classList.contains('on');

const flush=()=>{clearTimeout(timer);if(!book||!doc)return;book.last_read=new Date().toISOString();book.pages=doc.numPages;
  sb.from('books').update({page:book.page,mode:book.mode,last_read:book.last_read,pages:book.pages}).eq('id',book.id).then(()=>{})};
function paint(n=book.page){
  const N=doc.numPages,p=(N>1?(n-1)/(N-1)*100:100)+'%';
  rng.max=N;rng.value=n;rng.style.setProperty('--p',p);$('thin').style.setProperty('--p',p);
  $('pg').textContent=`Page ${n} sur ${N}`;$('pct').textContent=Math.round(n/N*100)+'%';
}
const setPage=n=>{book.page=n;paint();clearTimeout(timer);timer=setTimeout(flush,800)};

async function openBook(b){
  status('Ouverture…');
  try{
    let buf=await idb('readonly',s=>s.get(b.id)).catch(()=>null);
    if(!buf){const r=await sb.storage.from('books').download(b.path);if(r.error)fail(r.error);buf=await r.data.arrayBuffer();idb('readwrite',s=>s.put(buf.slice(0),b.id)).catch(()=>{})}
    book=b;task=pdfjs.getDocument({data:buf.slice(0)});doc=await task.promise;lang='';ptext.clear();
    if(!['flip','scroll','text'].includes(book.mode))book.mode='flip';
    $('rtitle').textContent=b.name;$('rsub').textContent=b.shelf;panel.hidden=true;
    $('speak').hidden=!('speechSynthesis' in window);
    reader.classList.add('on');status('');await show();
  }catch(e){status('');alert('Ouverture impossible : '+e.message)}
}

/* réglages : thème, taille, police, voix */
const fill=r=>r.style.setProperty('--p',((r.value-r.min)/(r.max-r.min)*100)+'%');
function syncPanel(){
  const on=(id,v)=>$(id).querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  on('segMode',book?.mode);on('segTheme',prefs.theme);on('segFont',prefs.font);
  [['fsR','fs','fsV','px'],['pitchR','pitch','pitchV',''],['rateR','rate','rateV','×'],['pauseR','pause','pauseV','×']].forEach(([id,k,lab,u])=>{
    $(id).value=prefs[k];fill($(id));$(lab).textContent=(k==='pitch'?(prefs.pitch<.6?'très grave':prefs.pitch<.85?'grave':prefs.pitch<1.05?'normal':'aigu'):prefs[k]+u)});
}
function applyPrefs(){
  reader.classList.toggle('dark',prefs.theme==='dark');
  view.style.setProperty('--fs',prefs.fs+'px');view.dataset.font=prefs.font;syncPanel();
}
function keepPos(){const s=slots[book.page-1];return book.mode==='text'&&s?{n:book.page,f:(view.scrollTop-s.offsetTop)/Math.max(1,s.offsetHeight)}:null}
function restorePos(k){const s=k&&slots[k.n-1];if(s)view.scrollTop=s.offsetTop+k.f*s.offsetHeight}
function setMode(m){if(book.mode===m)return;book.mode=m;stopSpeak();show();flush()}
function setFs(v){
  const fs=clamp(Math.round(v),14,36),k=keepPos();prefs.fs=fs;savePrefs();applyPrefs();
  if(book.mode!=='text')setMode('text');else restorePos(k);
}
$('segMode').onclick=e=>{const v=e.target.closest('button')?.dataset.v;if(v)setMode(v)};
$('segTheme').onclick=e=>{const v=e.target.closest('button')?.dataset.v;if(v){prefs.theme=v;savePrefs();applyPrefs()}};
$('segFont').onclick=e=>{const v=e.target.closest('button')?.dataset.v;if(v){const k=keepPos();prefs.font=v;savePrefs();applyPrefs();restorePos(k)}};
$('fsR').oninput=()=>setFs(+$('fsR').value);
$('fsDown').onclick=()=>setFs(prefs.fs-2);$('fsUp').onclick=()=>setFs(prefs.fs+2);
[['pitchR','pitch'],['rateR','rate'],['pauseR','pause']].forEach(([id,k])=>{
  $(id).oninput=()=>{prefs[k]=+$(id).value;savePrefs();syncPanel()};
  $(id).onchange=()=>restartRead();
});
$('voiceSel').onchange=()=>{prefs.voice=$('voiceSel').value;savePrefs();restartRead()};
$('sample').onclick=async()=>{
  if(!('speechSynthesis' in window))return;
  speechSynthesis.cancel();const w=speaking;speaking=false;readTok++;
  for(const s of segs('Voici un exemple de lecture, avec une virgule, puis un point. Et ensuite, une question ? Voilà !')){await say(s.t);await sleep(s.pause*prefs.pause)}
  if(w){speaking=true;uiSpeak();readFrom(book.page)}
};
async function populateVoices(){
  if(!('speechSynthesis' in window))return;
  if(!lang&&doc){const ps=await pageParas(book.page).catch(()=>[]);if(ps.length)lang=guessLang(ps.map(p=>p.t).join(' '))}
  const pre=(lang||navigator.language||'fr').slice(0,2).toLowerCase();
  const vs=speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().startsWith(pre));
  $('voiceSel').replaceChildren(new Option('Automatique (voix grave)',''),...vs.map(v=>new Option(`${v.name} (${v.lang})`,v.name)));
  $('voiceSel').value=vs.some(v=>v.name===prefs.voice)?prefs.voice:'';
}
if('speechSynthesis' in window)speechSynthesis.onvoiceschanged=()=>{if(!panel.hidden)populateVoices()};
$('aa').onclick=()=>{if(panel.hidden){syncPanel();panel.hidden=false;populateVoices()}else panel.hidden=true};

/* plein écran (barres masquées + API plein écran quand le navigateur la propose) */
const reflow=()=>{if(isOpen()&&book.mode==='flip')show()};
async function setImm(on,native){
  imm=on;reader.classList.toggle('imm',on);$('full').classList.toggle('on',on);panel.hidden=true;
  try{if(native){if(on){await document.documentElement.requestFullscreen?.({navigationUI:'hide'});nativeFs=!!document.fullscreenElement}else if(document.fullscreenElement)await document.exitFullscreen()}}catch{}
  reflow();
}
$('full').onclick=()=>setImm(!imm,true);
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&imm&&nativeFs){nativeFs=false;setImm(false,false)}});

/* ---------- Affichage des pages ---------- */
const reset=s=>{s.style.transform='';s.style.zIndex='';s.querySelector('.shade').style.opacity=0};
function getSheet(n){
  if(!cache.has(n))cache.set(n,(async()=>{
    const m=imm?12:28,d=el('div','sheet'),c=await draw(doc,n,view.clientWidth-m,view.clientHeight-m);
    d.append(c,el('div','shade'));return d})());
  return cache.get(n);
}
function prefetch(){
  const p=book.page;for(const k of [...cache.keys()])if(Math.abs(k-p)>1)cache.delete(k);
  [p+1,p-1].forEach(n=>{if(n>=1&&n<=doc.numPages)getSheet(n)});
}
function bindScroll(){
  view.onscroll=()=>{const mid=view.scrollTop+view.clientHeight/2;let cur=1;for(const s of slots){if(!s)break;if(s.offsetTop<=mid)cur=+s.dataset.n;else break}if(cur!==book.page)setPage(cur)};
}

/* texte reformaté : paragraphes reconstruits depuis le PDF */
async function pageParas(n){
  if(ptext.has(n))return ptext.get(n);
  const pg=await doc.getPage(n),tc=await pg.getTextContent(),lines=[];let cur=null;
  for(const it of tc.items){
    if(!it.str){if(it.hasEOL)cur=null;continue}
    const y=it.transform[5],h=it.height||Math.abs(it.transform[3])||10;
    if(!cur||Math.abs(y-cur.y)>h*.5){cur={y,h,w:0,t:''};lines.push(cur)}
    cur.t+=it.str;cur.w+=it.width||0;cur.h=Math.max(cur.h,h);
    if(it.hasEOL)cur=null;
  }
  const med=a=>{a=a.filter(x=>x>0).sort((x,y)=>x-y);return a.length?a[a.length>>1]:0};
  const gaps=lines.slice(1).map((l,i)=>lines[i].y-l.y),mg=med(gaps)||12,mh=med(lines.map(l=>l.h))||10,mw=Math.max(0,...lines.map(l=>l.w));
  const paras=[];let p=null;
  lines.forEach((l,i)=>{
    const t=l.t.replace(/\s+/g,' ').trim();if(!t)return;
    if(/^\d{1,4}$/.test(t)&&(i===0||i===lines.length-1))return;
    const head=l.h>mh*1.25&&t.length<90,prev=lines[i-1],gap=prev?prev.y-l.y:0;
    const short=prev&&prev.w<mw*.72&&/[.!?…»”"]\s*$/.test(prev.t);
    let brk;
    if(!p)brk=true;else if(head!==p.h)brk=true;else if(head)brk=gap>mg*1.8||gap<=0;else brk=gap>mg*1.45||gap<=0||short;
    if(brk){p={t,h:head};paras.push(p)}
    else if(/[-­]$/.test(p.t)&&/^[a-zà-ÿœ]/.test(t))p.t=p.t.slice(0,-1)+t;
    else p.t+=' '+t;
  });
  ptext.set(n,paras);return paras;
}
function appendSection(n,paras){
  const s=el('section','tpage');s.dataset.n=n;s.append(el('div','pmark',String(n)));
  if(!paras.length)s.append(el('p','para','—'));
  for(const p of paras)s.append(el(p.h?'h3':'p','para',p.t));
  view.append(s);slots[n-1]=s;
}
function ensureText(n){
  tb.target=Math.max(tb.target,n);
  if(!tb.run)tb.run=(async()=>{
    while(tb.next<=Math.min(tb.target,doc.numPages)){
      const k=tb.next,paras=await pageParas(k);if(tb.me!==session)break;
      appendSection(k,paras);tb.next++;if(k%6===0)await tick();
    }
    tb.run=null})();
  return tb.run||Promise.resolve();
}
async function showText(me){
  tb={next:1,target:0,run:null,me};slots=[];status('Préparation du texte…');
  await ensureText(book.page+1);status('');if(me!==session)return;
  const s=slots[book.page-1];if(s)view.scrollTop=s.offsetTop;
  bindScroll();ensureText(doc.numPages);
}

async function show(){
  const me=++session;observer?.disconnect();view.onscroll=null;view.replaceChildren();cache.clear();view.className=book.mode;busy=false;drag=null;
  applyPrefs();setPage(book.page);
  if(book.mode==='flip'){const s=await getSheet(book.page);if(me!==session)return;view.append(s);reset(s);prefetch();return}
  if(book.mode==='text')return showText(me);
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
  slots.forEach(s=>observer.observe(s));bindScroll();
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
  if(!d.dir){
    if(e.type!=='pointerup'||busy)return;
    if(!panel.hidden){panel.hidden=true;return}
    const r=view.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;
    if(imm&&x>.3&&x<.7)setImm(false);else turn(x>.5?1:-1);
    return;
  }
  const ctx=await d.ready;if(!ctx||ctx.me!==session){busy=false;return}
  const v=Math.abs(e.clientX-d.x0)/Math.max(1,performance.now()-d.t0),p=d.p,commit=p>.35||(v>.45&&p>.08);
  await anim(p,commit?1:0,Math.max(150,420*Math.abs((commit?1:0)-p)),q=>place(ctx,q));
  if(ctx.me!==session)return;
  settle(ctx,commit);busy=false;prefetch();if(commit)restartRead();
};
view.onpointerup=up;view.onpointercancel=up;
/* défilement / texte : un appui affiche ou masque les barres */
view.addEventListener('click',()=>{
  if(book.mode==='flip')return;
  if(!panel.hidden){panel.hidden=true;return}
  if(String(getSelection()))return;
  setImm(!imm,false);
});
document.addEventListener('keydown',e=>{
  if(!isOpen()||e.target.matches('input,select'))return;
  const step=d=>book.mode==='flip'?turn(d):goTo(book.page+d,true);
  if(e.key==='ArrowRight')step(1);else if(e.key==='ArrowLeft')step(-1);
  else if(e.key==='Escape'){if(imm)setImm(false,true);else closeReader()}
});

async function goTo(n,auto){
  n=clamp(n,1,doc.numPages);
  if(book.mode==='text'){await ensureText(n);view.scrollTo({top:slots[n-1].offsetTop,behavior:auto?'smooth':'auto'});return}
  if(book.mode==='scroll'){view.scrollTo({top:slots[n-1].offsetTop-6,behavior:auto?'smooth':'auto'});return}
  if(n===book.page||busy)return;busy=true;const me=session;
  const s=await getSheet(n);if(me!==session)return;
  view.replaceChildren(s);reset(s);s.animate([{opacity:0,transform:'scale(.96)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'});
  setPage(n);prefetch();busy=false;if(!auto)restartRead();
}
rng.oninput=()=>{const n=+rng.value,N=doc.numPages;rng.style.setProperty('--p',(N>1?(n-1)/(N-1)*100:100)+'%');$('pg').textContent=`Page ${n} sur ${N}`;$('pct').textContent=Math.round(n/N*100)+'%'};
rng.onchange=()=>goTo(+rng.value);
function closeReader(){
  stopSpeak();flush();session++;observer?.disconnect();view.onscroll=null;view.replaceChildren();cache.clear();
  reader.classList.remove('on');panel.hidden=true;if(imm)setImm(false,true);task?.destroy();refresh();Fsync();
}
$('back').onclick=closeReader;
let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(reflow,300)});

/* ---------- Lecture audio (voix de l'appareil, sans API) ---------- */
let speaking=false,readTok=0,lang='',hlEl=null;
const PAUSE={',':260,';':380,':':380,'.':620,'!':680,'?':680,'…':800};
const ABBR=/(?:^|\s)(?:M|MM|Mme|Mlle|Dr|Pr|St|Ste|Mr|Mrs|Ms|etc|vs|cf|p|pp|env|n°)\.$/i;
function segs(t){
  const re=/[\s\S]+?(?:[,;:.!?…]+(?=["»”')\]]*(?:\s|$))["»”')\]]*|$)/g,out=[];let m,carry='';
  while((m=re.exec(t))){
    const s=(carry+m[0]).trim();carry='';
    if(/\.$/.test(s)&&ABBR.test(s)){carry=s+' ';continue}
    const ch=s.replace(/["»”')\]\s]+$/,'').slice(-1);
    out.push({t:s,pause:PAUSE[ch]??250});
  }
  if(carry.trim())out.push({t:carry.trim(),pause:250});
  return out;
}
function guessLang(t){const fr=(t.match(/\b(le|la|les|des|une|est|et|que|qui|dans|pour|pas|sur)\b/gi)||[]).length,en=(t.match(/\b(the|and|of|to|is|that|with|for|was|you)\b/gi)||[]).length;return fr>=en?'fr-FR':'en-US'}
const NOVELTY=/albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|rocko|shelley|sandy|\bflo\b/i;
const DEEP=/thomas|reed|eddy|nicolas|henri|paul|antoine|mathieu|daniel|male|homme|david|mark|google.*fran/i,GOOD=/enhanced|premium|amélioré/i;
function pickVoice(l){
  const all=speechSynthesis.getVoices();
  if(prefs.voice){const v=all.find(x=>x.name===prefs.voice);if(v)return v}
  const pre=l.slice(0,2).toLowerCase(),vs=all.filter(x=>x.lang.toLowerCase().replace('_','-').startsWith(pre)&&!NOVELTY.test(x.name));
  return vs.find(x=>DEEP.test(x.name)&&GOOD.test(x.name))||vs.find(x=>DEEP.test(x.name))||vs.find(x=>GOOD.test(x.name))||vs[0];
}
const say=t=>new Promise(ok=>{const u=new SpeechSynthesisUtterance(t);u.lang=lang||navigator.language||'fr-FR';const v=pickVoice(u.lang);if(v)u.voice=v;u.rate=prefs.rate;u.pitch=prefs.pitch;u.onend=u.onerror=ok;speechSynthesis.speak(u)});
function uiSpeak(){$('speak').classList.toggle('on',speaking);$('speak').innerHTML=ic(speaking?'pause':'speaker')}
function hl(n,i){
  hlEl?.classList.remove('reading');hlEl=null;
  if(i==null||book.mode!=='text')return;
  const e=slots[n-1]?.querySelectorAll('.para')[i];
  if(e){e.classList.add('reading');hlEl=e;e.scrollIntoView({block:'center',behavior:'smooth'})}
}
function stopSpeak(){if(!('speechSynthesis' in window))return;speaking=false;readTok++;speechSynthesis.cancel();hl(0,null);uiSpeak()}
async function readFrom(n){
  const tok=++readTok;let empty=0;
  while(speaking&&tok===readTok&&n<=doc.numPages){
    const paras=await pageParas(n);if(tok!==readTok)return;
    if(book.mode==='text')ensureText(n+2);
    if(paras.length){
      empty=0;if(!lang)lang=guessLang(paras.map(p=>p.t).join(' '));
      for(let i=0;i<paras.length;i++){
        if(tok!==readTok)return;hl(n,i);
        for(const s of segs(paras[i].t)){if(tok!==readTok)return;await say(s.t);if(tok!==readTok)return;await sleep(s.pause*prefs.pause)}
        await sleep((paras[i].h?900:650)*prefs.pause);
      }
    }else if(++empty>=3){stopSpeak();alert('Ce PDF ne contient pas de texte lisible (scan ou images).');return}
    if(tok!==readTok)return;
    if(++n>doc.numPages)break;
    if(book.mode==='flip')await turn(1,true);else if(book.mode==='scroll')await goTo(n,true);
  }
  if(tok===readTok)stopSpeak();
}
function restartRead(){if(speaking&&isOpen()){speechSynthesis.cancel();readFrom(book.page)}}
$('speak').onclick=()=>{
  if(speaking){stopSpeak();return}
  speechSynthesis.speak(new SpeechSynthesisUtterance(' '));  // débloque la voix sur iPhone (geste utilisateur)
  speaking=true;uiSpeak();readFrom(book.page);
};

/* ---------- Compte ---------- */
const ui=async()=>{$('auth').hidden=!!user;$('app').hidden=!user;
  if(user){shelfOrder=user.user_metadata?.shelves||[];await library();loadProfile()}else{setBanner(null);applyPalette(null);cacheBanner(null)}};
sb.auth.onAuthStateChange((_e,s)=>{const u=s?.user||null;if(u?.id===user?.id)return;user=u;ui()});
user=(await sb.auth.getSession()).data.session?.user||null;await ui();
const cred=()=>({email:$('email').value.trim(),password:$('pwd').value});
$('authForm').onsubmit=async e=>{e.preventDefault();$('authMsg').textContent='';const {error}=await sb.auth.signInWithPassword(cred());if(error)$('authMsg').textContent=error.message};
$('signup').onclick=async()=>{if(!$('authForm').reportValidity())return;const {data,error}=await sb.auth.signUp(cred());
  $('authMsg').textContent=error?error.message:(data.session?'':'Compte créé : confirme ton e-mail puis connecte-toi.')};
$('logout').onclick=()=>sb.auth.signOut();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
