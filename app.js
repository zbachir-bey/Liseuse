import * as pdfjs from './pdf.min.mjs';
import {canDesk,createDesk} from './book.js?v=8';
import {decor} from './decor.js?v=8';
import {PICKS,search,thumb,arcFile,getBook,getLink} from './catalogue.js?v=8';
pdfjs.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs';
const API='https://rmlastqlwcnubjvstrgw.supabase.co',KEY='sb_publishable_7f47ZQ48ZFVRYDtKkm4gnQ_2vzAFhay';
const sb=supabase.createClient(API,KEY);
const $=id=>document.getElementById(id);
const ICONS={
  book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
  back:'<path d="M15 18l-6-6 6-6"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  more:'<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>',
  play:'<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  pause:'<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/>',
  expand:'<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  next:'<path d="M9 18l6-6-6-6"/>',
  up:'<path d="M6 15l6-6 6 6"/>',
  down:'<path d="M6 9l6 6 6-6"/>',
  pencil:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  palette:'<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.7-2.2-.4-1.6.5-2.8 2.2-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11.5" r="1" fill="currentColor"/><circle cx="11" cy="7.5" r="1" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor"/>',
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

async function draw(doc,n,w,h,zoom=1){
  const page=await doc.getPage(n),v=page.getViewport({scale:1});
  const s=Math.min(w/v.width,h?h/v.height:Infinity),r=Math.min(Math.min(devicePixelRatio,3)*zoom,4096/(v.height*s),4096/(v.width*s));
  const vp=page.getViewport({scale:s*r}),c=document.createElement('canvas');
  c.width=vp.width;c.height=vp.height;c.style.width=vp.width/r+'px';c.style.height=vp.height/r+'px';
  await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;return c;
}

/* ---------- Bibliothèque ---------- */
let all=[],shelfOrder=[];
const pct=b=>b.pages?Math.min(100,Math.round(b.page/b.pages*100)):0;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const store={get:(k,d)=>{try{return localStorage.getItem('liseuse.'+k)??d}catch{return d}},set:(k,v)=>{try{localStorage.setItem('liseuse.'+k,v)}catch{}}};
const byPos=(a,b)=>(a.position??1e9)-(b.position??1e9)||String(a.created_at).localeCompare(String(b.created_at));
const SORTS={
  read:(a,b)=>String(b.last_read||'').localeCompare(String(a.last_read||''))||byPos(a,b),
  name:(a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true,sensitivity:'base'}),
  added:(a,b)=>String(b.created_at).localeCompare(String(a.created_at)),
  mine:byPos
};
let sort=SORTS[store.get('sort')]?store.get('sort'):'mine',shelfF='';
/* une étagère vide reste affichée */
function shelfNames(){const out=[...new Set(shelfOrder)];for(const b of all)if(!out.includes(b.shelf))out.push(b.shelf);return out}
const saveShelves=async names=>{shelfOrder=names;const {error}=await sb.auth.updateUser({data:{shelves:names}});if(error)status('Erreur : '+error.message,4000)};
async function library(focusId){
  const {data,error}=await sb.from('books').select('*').order('created_at');
  if(error){status('Erreur : '+error.message,4000);return}
  all=data.sort(byPos);refresh(focusId);
}
function refresh(focusId){
  const names=shelfNames();if(shelfF&&!names.includes(shelfF))shelfF='';
  $('shelves').replaceChildren(...names.map(n=>new Option(n)));
  const last=all.filter(b=>b.last_read).sort(SORTS.read)[0];$('resume').hidden=!last;
  if(last){
    $('rCover').src=last.cover||'icon.png';$('rName').textContent=last.name;
    $('rMeta').textContent=last.pages?`Page ${last.page} sur ${last.pages}`:`Page ${last.page}`;
    $('rBar').style.setProperty('--p',pct(last)+'%');$('resume').onclick=()=>openBook(last,$('rCover'));
  }
  renderShelf();if(tab==='cat')markOwned();if(fanOpen()){if(all.length)fillFan(focusId);else closeFan()}
}

/* ---- les deux onglets ---- */
let tab='mine';
function setTab(t){
  if(tab===t)return;tab=t;const c=t==='cat';$('mine').hidden=c;$('cat').hidden=!c;
  for(const [id,on] of [['tabMine',!c],['tabCat',c]])on?$(id).setAttribute('aria-current','page'):$(id).removeAttribute('aria-current');
  $('q').value='';$('q').placeholder=c?'Titre ou auteur':'Rechercher';if(editing)setEditing(false);
  scrollTo(0,0);if(c)showCat();else renderShelf();
}
$('tabMine').onclick=()=>setTab('mine');$('tabCat').onclick=$('goCat').onclick=()=>setTab('cat');
$('q').oninput=()=>tab==='cat'?searchSoon():renderShelf();

/* petite fenêtre : demande un nom, ou une simple confirmation si value est absent */
const ask=({title,text='',value,ok})=>new Promise(done=>{
  const d=$('ask'),i=$('kIn');$('kTitle').textContent=title;$('kText').textContent=text;$('kText').hidden=!text;$('kOk').textContent=ok;
  i.hidden=value==null;i.required=value!=null;i.value=value||'';d.returnValue='';d.onclose=()=>done(d.returnValue==='ok'?(value==null?true:i.value.trim()||null):null);d.showModal();if(value!=null)i.select();
});

/* ---- étagères : les livres debout sur une petite planche ---- */
let editing=false;
const COARSE=matchMedia('(max-width:700px)'),GAP=2;
const shelfH=()=>COARSE.matches?150:184;
const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),toHex=c=>'#'+c.map(v=>cl(Math.round(v),0,255).toString(16).padStart(2,'0')).join(''),lum=c=>.299*c[0]+.587*c[1]+.114*c[2];

/* ---- la tranche d'un livre : style, couleurs et titre, réglables ou choisis d'après la couverture ---- */
const STYLES=['filets','image','filets','simple','image','ornement','filets'],FONTS={classique:'Garamond,Georgia,serif',capitales:'Garamond,Georgia,serif',moderne:'-apple-system,"Segoe UI",Roboto,sans-serif'};
const pen=document.createElement('canvas').getContext('2d'),wide1=(t,f)=>{pen.font=(f==='moderne'?'700':'400')+' 100px '+FONTS[f];return pen.measureText(t).width/100};
async function spineLook(b,j=b.jacket||{}){
  const h=hash(b.id+b.name);let c=j.c?hexRgb(j.c):await rgbOf({...b,jacket:null});if(!j.c&&lum(c)>222)c=[232,222,203];
  return{c,t:j.t||(lum(c)<140?(h%3?'#f1ddb0':'#f6f3ec'):'#2a1d12'),s:j.s||STYLES[h%STYLES.length],f:j.f||['classique','capitales','moderne'][(h>>>3)%3]};
}
function dress(sp,b,l,w,h){
  sp.className='spine3 '+l.s;sp.style.setProperty('--jc',toHex(l.c));sp.style.setProperty('--tc',l.t);sp.replaceChildren();
  if(l.s==='image'){const im=el('img');im.alt='';im.draggable=false;im.src=b.cover||'icon.png';sp.append(im)}
  const cap=l.f==='capitales',full=cap?b.name.toUpperCase():b.name,room=h*({image:.58,ornement:.62,filets:.7}[l.s]||.86),wd=w*(l.s==='ornement'?.6:.8);
  let ln=[full],fs=Math.min(wd*.78,room/wide1(full,l.f));
  const words=full.split(/\s+/);
  if(words.length>1&&fs<wd*.42)for(let i=1;i<words.length;i++){const two=[words.slice(0,i).join(' '),words.slice(i).join(' ')],f=Math.min(wd*.43,room/Math.max(...two.map(t=>wide1(t,l.f))));if(f>fs*1.12){fs=f;ln=two}}
  const t=el('span','tt');t.dir='auto';ln.forEach(x=>t.append(el('span',null,x)));t.style.fontSize=Math.max(8,fs)+'px';t.style.fontFamily=FONTS[l.f];t.style.fontWeight=l.f==='moderne'?700:400;t.style.maxHeight=room+'px';sp.append(t);
}
const spineSize=b=>{const k=shelfH()/144,h=hash(b.id);return{w:cl(Math.round((b.pages||140)/9),21,44)*k,h:Math.round(shelfH()*(.86+h%15/100))}};
function book3d(b){
  const k=shelfH()/144,d=el('button','b3'),sp=el('span','spine3'),{w,h}=spineSize(b);d.type='button';d.dataset.id=b.id;d.title=b.name;d.setAttribute('aria-label',b.name);
  d.style.width=w+'px';d.style.height=h+'px';if(b.gap!=null)d.style.marginLeft=(b.gap-GAP)*k+'px';
  d.append(sp);spineLook(b).then(l=>dress(sp,b,l,w,h));return d;
}
/* le livre sort de l'étagère et tourne pour montrer sa couverture */
async function pullOut(b,src){
  const r=src.getBoundingClientRect(),h=r.height,w=h*2/3,t=r.width,m=el('div','turn');Object.assign(m.style,{left:r.left+t/2+'px',top:r.top+h/2+'px'});
  m.innerHTML='<div class="tc"><img alt=""><div class="ts"></div></div>';const c=m.firstChild,im=c.firstChild,s=c.lastChild;im.src=b.cover||'icon.png';
  Object.assign(im.style,{width:w+'px',height:h+'px',left:-w/2+'px',top:-h/2+'px',transform:`translateZ(${t/2}px)`});Object.assign(s.style,{width:t+'px',height:h+'px',left:-t/2+'px',top:-h/2+'px',transform:`rotateY(-90deg) translateZ(${w/2}px)`});
  s.append(src.firstChild.cloneNode(true));document.body.append(m);src.style.visibility='hidden';
  const x=cl(r.left+t/2,w*.7+8,innerWidth-w*.7-8)-r.left-t/2;
  await c.animate([{transform:`translate3d(0,0,${-w/2}px) rotateY(90deg)`},{transform:`translate3d(${x*.3}px,-12px,${w*.1}px) rotateY(82deg)`,offset:.35},{transform:`translate3d(${x}px,-14px,30px) rotateY(0deg)`}],{duration:560,easing:'cubic-bezier(.4,.1,.2,1)',fill:'forwards'}).finished.catch(()=>{});
  s.style.visibility='hidden';return{cover:im,done(){m.remove();src.style.visibility=''}};
}
function tool(icon,act,label,dis){const b=el('button','icon sm');b.dataset.act=act;b.setAttribute('aria-label',label);b.title=label;b.disabled=!!dis;b.innerHTML=ic(icon);return b}
function renderShelf(){
  $('shelf').classList.toggle('nodeco',!look.deco);
  const root=$('shelf'),q=$('q').value.trim().toLowerCase(),names=shelfNames(),keep=new Map([...root.querySelectorAll('.rowbooks')].map(r=>[r.dataset.shelf,r.scrollLeft]));
  const hit=b=>!q||b.name.toLowerCase().includes(q),n=all.filter(hit).length,empty=!names.length;
  $('emptyBox').hidden=!empty;$('mine').classList.toggle('empty',empty);$('none').hidden=!q||!!n||empty;
  $('count').textContent=n+(n>1?' livres':' livre');root.replaceChildren();if(empty)return;
  /* le meuble : une colonne, ou deux sur grand écran */
  const list=names.filter(x=>!q||all.some(b=>b.shelf===x&&hit(b))),cols=root.clientWidth>=1000&&list.length>1?2:1,units=Array.from({length:cols},()=>el('div','unit'));
  if(!list.length)return;root.append(...units);
  list.forEach((name,li)=>{
    const items=all.filter(b=>b.shelf===name&&hit(b)),i=names.indexOf(name);
    const sec=el('section','shsec'),head=el('div','shh'),open=el('button','shname');sec.dataset.shelf=name;
    open.dataset.act='open';open.disabled=!items.length||editing;open.append(el('h2',null,name),el('span','n',String(items.length)));open.setAttribute('aria-label',`Ouvrir ${name}, ${items.length} livre${items.length>1?'s':''}`);head.append(open);
    if(editing){const t=el('div','shtools');t.append(tool('pencil','rename','Renommer'),tool('up','up','Monter',i===0),tool('down','down','Descendre',i===names.length-1),tool('trash','del','Supprimer l’étagère',names.length<2));head.append(t)}
    const cs=el('div','case'),row=el('div','rowbooks');row.dataset.shelf=name;items.forEach(b=>row.append(book3d(b)));if(look.deco)row.append(decor(i,shelfH()/184));
    const pv=tool('back','pv','Livres précédents'),nx=tool('next','nx','Livres suivants');pv.classList.add('pv');nx.classList.add('nx');
    cs.append(row,el('div','plank'),pv,nx);sec.append(head,cs);units[Math.floor(li/Math.ceil(list.length/cols))].append(sec);
    row.scrollLeft=keep.get(name)||0;row.onscroll=()=>edges(row);edges(row);
  });
}
const edges=row=>{const c=row.parentElement.classList;c.toggle('more-l',row.scrollLeft>4);c.toggle('more-r',row.scrollLeft<row.scrollWidth-row.clientWidth-4)};
let shW=0;new ResizeObserver(()=>{const w=$('shelf').clientWidth;if(w&&w!==shW){shW=w;renderShelf()}}).observe($('shelf'));
function setEditing(on){editing=on;$('shEdit').setAttribute('aria-pressed',on);$('shEdit').textContent=on?'Terminé':'Ranger';$('hint').hidden=!on;$('shelf').classList.toggle('editing',on);renderShelf()}
$('shEdit').onclick=()=>setEditing(!editing);
const taken=(n,but)=>shelfNames().some(x=>x!==but&&x.toLowerCase()===n.toLowerCase());
$('shNew').onclick=async()=>{
  const n=await ask({title:'Nouvelle étagère',value:'',ok:'Créer'});if(!n)return;
  if(taken(n)){status('Cette étagère existe déjà',2200);return}
  $('q').value='';await saveShelves([...shelfNames(),n]);renderShelf();[...document.querySelectorAll('.shsec')].at(-1)?.scrollIntoView({block:'center',behavior:'smooth'});
};
async function moveShelf(from,to){ /* renomme, ou vide une étagère dans une autre */
  const r=await sb.from('books').update({shelf:to}).eq('shelf',from);if(r.error)fail(r.error);all.forEach(b=>{if(b.shelf===from)b.shelf=to});
}
let justDragged=false;
$('shelf').addEventListener('click',async e=>{
  if(justDragged||opening)return;
  const bk=e.target.closest('.b3');
  if(bk){
    const b=all.find(x=>String(x.id)===bk.dataset.id);if(!b)return;if(editing){edit(b);return}
    if(calm()){openBook(b,null);return}
    opening=true;const o=await pullOut(b,bk);opening=false;await openBook(b,o.cover);o.done();return;
  }
  const t=e.target.closest('[data-act]');if(!t)return;
  const act=t.dataset.act,sec=t.closest('.shsec'),name=sec.dataset.shelf,names=shelfNames(),i=names.indexOf(name);
  if(act==='pv'||act==='nx'){const r=sec.querySelector('.rowbooks');r.scrollBy({left:(act==='nx'?.8:-.8)*r.clientWidth,behavior:'smooth'});return}
  if(act==='open'){openFan(name);return}
  try{
    if(act==='rename'){
      const n=await ask({title:'Renommer l’étagère',value:name,ok:'Renommer'});if(!n||n===name)return;
      if(taken(n,name)){status('Cette étagère existe déjà',2200);return}
      await moveShelf(name,n);names[i]=n;await saveShelves(names);
    }else if(act==='up'||act==='down'){const j=i+(act==='up'?-1:1);[names[i],names[j]]=[names[j],names[i]];saveShelves(names)}
    else if(act==='del'){
      const n=all.filter(b=>b.shelf===name).length,to=name!=='Mes livres'&&names.includes('Mes livres')?'Mes livres':names.find(x=>x!==name);
      if(!await ask({title:`Supprimer « ${name} » ?`,text:n?`Tes livres ne sont pas supprimés : ${n>1?`les ${n} livres passent`:'le livre passe'} sur l’étagère « ${to} ».`:'Cette étagère est vide.',ok:'Supprimer'}))return;
      if(n)await moveShelf(name,to);names.splice(i,1);await saveShelves(names);
    }
  }catch(err){status('Erreur : '+err.message,4000)}
  refresh();
});

/* ranger : le livre suit le doigt (ou la souris) et les autres s'écartent */
let dg=null;
$('shelf').addEventListener('pointerdown',e=>{
  const x=e.target.closest('.b3');if(!x||e.button>0||dg||$('q').value||!(editing||e.pointerType==='mouse'))return;
  dg={el:x,id:e.pointerId,x0:e.clientX,y0:e.clientY,on:false};
});
function slide(fn){
  const els=[...document.querySelectorAll('#shelf .b3:not(.dragging)')],was=new Map(els.map(x=>[x,x.getBoundingClientRect()]));fn();if(calm())return;
  els.forEach(x=>{const a=was.get(x),b=x.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;if(dx||dy)x.animate([{translate:`${dx}px ${dy}px`},{translate:'0 0'}],{duration:200,easing:'ease-out'})});
}
function startDrag(e){
  const r=dg.el.getBoundingClientRect(),g=dg.el.cloneNode(true);g.classList.add('ghost');Object.assign(g.style,{width:r.width+'px',height:r.height+'px',left:r.left+'px',top:r.top+'px',margin:0});
  document.body.append(g);Object.assign(dg,{ghost:g,dx:e.clientX-r.left,dy:e.clientY-r.top,on:true});dg.el.classList.add('dragging');$('shelf').classList.add('moving');navigator.vibrate?.(8);
}
function moveDrag(e){
  dg.last=e;dg.ghost.style.left=e.clientX-dg.dx+'px';dg.ghost.style.top=e.clientY-dg.dy+'px';
  const cs=[...document.querySelectorAll('#shelf .case')].find(c=>{const r=c.getBoundingClientRect();return e.clientY>=r.top-20&&e.clientY<=r.bottom+20&&e.clientX>=r.left-60&&e.clientX<=r.right+60}),row=cs?.querySelector('.rowbooks');if(!row)return;
  const ref=[...row.querySelectorAll('.b3:not(.dragging)')].find(s=>{const r=s.getBoundingClientRect();return e.clientX<r.left+r.width/2})||row.querySelector('.deco');
  if(dg.el.parentElement===row&&dg.el.nextElementSibling===ref)return;
  slide(()=>{dg.el.style.marginLeft='';row.insertBefore(dg.el,ref)});document.querySelectorAll('#shelf .rowbooks').forEach(edges);
}
function autoScroll(){
  if(!dg?.on)return;const e=dg.last;
  if(e){if(e.clientY<90)scrollBy(0,-12);else if(e.clientY>innerHeight-90)scrollBy(0,12);
    const row=dg.el.parentElement,r=row.getBoundingClientRect();if(e.clientX<r.left+40)row.scrollLeft-=10;else if(e.clientX>r.right-40)row.scrollLeft+=10}
  requestAnimationFrame(autoScroll);
}
addEventListener('pointermove',e=>{
  if(!dg||dg.id!==e.pointerId)return;
  if(!dg.on){if(Math.hypot(e.clientX-dg.x0,e.clientY-dg.y0)<8)return;startDrag(e);moveDrag(e);autoScroll();return}
  moveDrag(e);
});
async function endDrag(e){
  const d=dg;if(!d||d.id!==e.pointerId)return;dg=null;if(!d.on)return;
  /* place laissée à gauche du livre : négative, il chevauche son voisin */
  const k=shelfH()/144,prev=d.el.previousElementSibling,gl=parseFloat(d.ghost.style.left),row=d.el.parentElement;
  let gap=prev?cl(Math.round((gl-prev.getBoundingClientRect().right)/k),-Math.round(prev.offsetWidth*.8/k),90):cl(Math.round((gl-row.getBoundingClientRect().left+row.scrollLeft-parseFloat(getComputedStyle(row).paddingLeft))/k),0,160);
  if(Math.abs(gap-GAP)<=10)gap=null;
  d.ghost.remove();d.el.classList.remove('dragging');$('shelf').classList.remove('moving');justDragged=true;setTimeout(()=>justDragged=false,120);
  const mv=all.find(b=>String(b.id)===d.el.dataset.id),ups=new Set();
  document.querySelectorAll('#shelf .rowbooks').forEach(r=>[...r.querySelectorAll('.b3')].forEach((x,i)=>{
    const b=all.find(y=>String(y.id)===x.dataset.id);if(b&&(b.shelf!==r.dataset.shelf||b.position!==i)){b.shelf=r.dataset.shelf;b.position=i;ups.add(b)}}));
  if(mv&&(mv.gap??null)!==gap){mv.gap=gap;ups.add(mv)}
  if(!ups.size)return;all.sort(byPos);renderShelf();
  const bad=(await Promise.all([...ups].map(b=>sb.from('books').update({shelf:b.shelf,position:b.position,gap:b.gap??null}).eq('id',b.id)))).find(r=>r.error);
  if(bad){status('Erreur : '+bad.error.message,4000);library()}
}
addEventListener('pointerup',endDrag);addEventListener('pointercancel',endDrag);

/* ---- une étagère ouverte, en grand ---- */
const fanOpen=()=>$('fanView').classList.contains('on');
function fillFan(focusId,recent){
  const names=shelfNames().filter(n=>all.some(b=>b.shelf===n));
  $('fShelf').replaceChildren(new Option('Tous les livres',''),...names.map(n=>new Option(n,n)));if(!names.includes(shelfF))shelfF='';$('fShelf').value=shelfF;$('fSort').value=sort;layout(focusId,recent);
}
function openFan(name){shelfF=name;$('fanView').classList.add('on');document.documentElement.classList.add('lock');fillFan(null,true);$('fanBack').focus({preventScroll:true})}
function closeFan(){$('fanView').classList.remove('on');document.documentElement.classList.remove('lock');C.list=[];C.els.forEach(o=>o.el.remove());C.els.clear();C.cur=-1}
$('fanBack').onclick=closeFan;
$('fShelf').onchange=()=>{shelfF=$('fShelf').value;layout(null,true)};
$('fSort').onchange=()=>{sort=$('fSort').value;store.set('sort',sort);layout(null,false)};

/* ---- éventail : le livre du centre est de face, les autres sont inclinés ---- */
const stage=$('stage'),fan=$('fan'),colors=new Map();
const hash=s=>[...String(s)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
const rgbOf=b=>{
  if(b.jacket?.c)return Promise.resolve(hexRgb(b.jacket.c));
  const k=b.id+(b.cover?.length||0);if(colors.has(k))return colors.get(k);
  const p=new Promise(ok=>{
    const h=hash(b.name),fb=()=>ok([70+h%50,60+h%37,55+h%31]);if(!b.cover)return fb();
    const im=new Image();im.onerror=fb;im.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(im,0,0,8,8);
      const d=x.getImageData(0,0,2,8).data;let r=0,g=0,l=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];l+=d[i+2]}const n=d.length/4;ok([r/n|0,g/n|0,l/n|0])}catch{fb()}};im.src=b.cover;
  });
  colors.set(k,p);return p;
};
const C={list:[],els:new Map(),c:0,v:0,target:0,snap:false,fly:false,drag:null,raf:0,last:0,cur:-1,open:1,t0:0,g:null};
function geom(){
  const w=stage.clientWidth,h=stage.clientHeight,H=cl(Math.min(h*.74,w*.78),150,440),W=H*2/3;
  C.g={w,h,H,W,near:W*.5+H*.25,step:Math.max(20,H*.115),top:Math.max(8,(h-H*1.2)*.42)};
  fan.style.setProperty('--w',W+'px');fan.style.setProperty('--h',H+'px');fan.style.top=C.g.top+H/2+'px';
}
function make(b){
  const d=el('div','bk'),t=cl(Math.round((b.pages||140)/11),9,30)*(C.g.H/400);
  d.dataset.id=b.id;d.style.setProperty('--t',t+'px');
  d.innerHTML='<div class="cub"><div class="f front"><img alt="" draggable="false"></div><div class="f spine"></div><div class="f leaf"></div><div class="f front r"><img alt="" draggable="false"></div><div class="f spine r"></div><div class="f leaf r"></div></div>';
  d.querySelectorAll('img').forEach(i=>i.src=b.cover||'icon.png');
  rgbOf(b).then(c=>d.style.setProperty('--sp',`rgb(${c})`));
  fan.append(d);const o={el:d,cub:d.firstChild,b};C.els.set(b.id,o);return o;
}
function layout(focusId,recent){
  const prev=focusId||C.list[C.cur]?.id;
  C.list=all.filter(b=>!shelfF||b.shelf===shelfF).sort(SORTS[sort]);const n=C.list.length;
  C.els.forEach(o=>o.el.remove());C.els.clear();C.cur=-1;C.shown=null;
  if(!n)return;geom();
  let i=C.list.findIndex(b=>b.id===prev);
  if(i<0&&recent){const l=[...C.list].sort(SORTS.read)[0];i=l.last_read?C.list.indexOf(l):-1}
  if(i<0)i=Math.floor((n-1)/2);
  C.c=C.target=i;C.v=0;C.snap=C.fly=false;$('pos').max=n;$('pos').min=1;$('nav').hidden=n<2;
  C.t0=performance.now();C.open=calm()?1:0;kick();
}
function kick(){if(!C.raf){C.last=performance.now();C.raf=requestAnimationFrame(frame)}}
function goIdx(i){C.target=cl(i,0,C.list.length-1);C.snap=true;C.fly=false;kick()}
function frame(now){
  C.raf=0;const n=C.list.length;if(!n)return;const dt=Math.min(32,Math.max(1,now-C.last));C.last=now;
  if(C.open<1)C.open=cl((now-C.t0)/800,0,1);
  if(!C.drag){
    if(C.fly){C.c+=C.v*dt;C.v*=Math.exp(-dt*.0035);if(C.c<0||C.c>n-1||Math.abs(C.v)<.0022){C.fly=false;C.target=cl(Math.round(C.c+C.v*90),0,n-1);C.snap=true}}
    if(C.snap){const w=.0135,x=C.target-C.c;C.v+=(w*w*x-2*w*C.v)*dt;C.c+=C.v*dt;if(Math.abs(x)<.001&&Math.abs(C.v)<.0001){C.c=C.target;C.v=0;C.snap=false}}
  }
  place3d();if(C.drag||C.fly||C.snap||C.open<1)kick();
}
function place3d(){
  const {w,near,step,H}=C.g,k=1-Math.pow(1-C.open,3),reach=(w/2+H*.6-near)/step+1.5;
  const i0=Math.max(0,Math.floor(C.c-reach)),i1=Math.min(C.list.length-1,Math.ceil(C.c+reach)),live=new Set();
  for(let i=i0;i<=i1;i++){
    const b=C.list[i],o=C.els.get(b.id)||make(b),d=i-C.c,a=Math.abs(d),t=cl(d,-1,1),e=Math.sin(Math.abs(t)*Math.PI/2)*Math.sign(t);live.add(b.id);
    const x=(e*near+(d-t)*step)*lerp(.25,1,k),z=lerp(H*.16,-H*.16,Math.abs(e))-Math.min(a,14)*H*.006,ry=-e*lerp(20,64,k);
    o.el.style.transform=`translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${ry.toFixed(2)}deg)`;
    o.el.style.zIndex=1000-Math.round(a*10);o.el.style.opacity=cl(k*1.6-a*.03*(1-k),0,1);o.el.classList.toggle('on',a<.5);
  }
  C.els.forEach((o,id)=>{if(!live.has(id)){o.el.remove();C.els.delete(id)}});
  const cur=cl(Math.round(C.c),0,C.list.length-1);if(cur!==C.cur||C.shown!==C.list[cur]){C.cur=cur;info()}
}
function info(){
  const b=C.shown=C.list[C.cur],n=C.list.length;
  $('iName').textContent=b.name;
  $('iMeta').textContent=b.pages?(b.page>1?`${pct(b)} % lu · page ${b.page} sur ${b.pages}`:`${b.pages} pages`):'';
  $('pos').value=C.cur+1;$('pos').style.setProperty('--p',(n>1?C.cur/(n-1)*100:100)+'%');$('posN').textContent=`${C.cur+1} / ${n}`;
  $('prev').disabled=C.cur===0;$('next').disabled=C.cur===n-1;
}
const current=()=>C.list[C.cur],centerEl=()=>C.els.get(current()?.id)?.el.querySelector('.front');
const read=()=>{const b=current();if(b)openBook(b,centerEl())};
$('iRead').onclick=read;$('iEdit').onclick=()=>current()&&edit(current());
$('prev').onclick=()=>goIdx(Math.round(C.snap?C.target:C.c)-1);$('next').onclick=()=>goIdx(Math.round(C.snap?C.target:C.c)+1);
$('pos').oninput=()=>goIdx(+$('pos').value-1);
stage.addEventListener('pointerdown',e=>{
  if(e.button>0||!C.list.length)return;const now=performance.now();
  C.drag={id:e.pointerId,x:e.clientX,lx:e.clientX,t:now,v:0,moved:0,el:e.target.closest('.bk')};C.fly=C.snap=false;C.v=0;kick();
});
stage.addEventListener('pointermove',e=>{
  const d=C.drag;if(!d||d.id!==e.pointerId)return;
  const dx=e.clientX-d.lx,now=performance.now(),dt=Math.max(1,now-d.t),per=Math.max(60,C.g.H*.24);
  d.moved=Math.max(d.moved,Math.abs(e.clientX-d.x));d.lx=e.clientX;d.t=now;
  if(d.moved>6){if(!stage.hasPointerCapture(d.id))try{stage.setPointerCapture(d.id)}catch{}
    const n=C.list.length-1,edge=C.c<0||C.c>n?.3:1;C.c=cl(C.c-dx/per*edge,-.45,n+.45);d.v=d.v*.6-dx/dt/per*.4}
});
const release=e=>{
  const d=C.drag;if(!d||d.id!==e.pointerId)return;C.drag=null;
  if(d.moved<=6&&e.type==='pointerup'){
    const i=d.el?C.list.findIndex(b=>String(b.id)===d.el.dataset.id):-1;
    if(i>=0){if(i===C.cur&&Math.abs(C.c-i)<.4){C.target=i;C.snap=true;kick();read()}else goIdx(i);return}
  }
  C.v=performance.now()-d.t>90?0:cl(d.v,-.03,.03);
  if(Math.abs(C.v)>.0025)C.fly=true;else{C.target=cl(Math.round(C.c),0,C.list.length-1);C.snap=true}
  kick();
};
stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
let wheelT;
stage.addEventListener('wheel',e=>{
  if(!C.list.length||e.ctrlKey)return;e.preventDefault();
  const d=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*(e.deltaMode===1?30:1);
  C.c=cl(C.c+cl(d,-160,160)/170,0,C.list.length-1);C.fly=C.snap=false;C.v=0;kick();
  clearTimeout(wheelT);wheelT=setTimeout(()=>goIdx(Math.round(C.c)),120);
},{passive:false});
document.addEventListener('keydown',e=>{
  if(!user||!fanOpen()||isOpen()||opening||document.querySelector('dialog[open]')||e.target.matches('input,select')||!C.list.length)return;
  if(e.key==='Escape'){closeFan();return}
  if(e.key==='ArrowRight')goIdx(Math.round(C.snap?C.target:C.c)+1);else if(e.key==='ArrowLeft')goIdx(Math.round(C.snap?C.target:C.c)-1);
  else if(e.key==='Enter'&&!e.target.matches('button,label'))read();
});
new ResizeObserver(()=>{if(C.list.length&&stage.clientWidth){geom();C.els.forEach(o=>o.el.remove());C.els.clear();place3d()}}).observe(stage);

/* ---- apparence : couleur de l'appli et des étagères, gardées sur le compte ---- */
const LOOK={bg:'#141a5a',sh:'#565c94',deco:true},HEX=/^#[0-9a-f]{6}$/i;
const BGS=[['#141a5a','Bleu nuit'],['#1c1a19','Noir'],['#123a33','Vert forêt'],['#4a1626','Bordeaux'],['#3a2256','Prune'],['#4a3020','Chocolat'],['#e9ddc4','Beige'],['#ffffff','Blanc']],SHS=[['#565c94','Verre bleuté'],['#8a8f9c','Gris'],['#2b2d38','Noir'],['#f1f1f4','Blanc'],['#b8924e','Doré'],['#4f8a72','Vert'],['#a8566c','Rose'],['#7d5bb0','Violet']];
let look={...LOOK};
const theme=()=>document.documentElement.dataset.theme;
function setLook(l,keep){
  look={bg:HEX.test(l?.bg)?l.bg:LOOK.bg,sh:HEX.test(l?.sh)?l.sh:LOOK.sh,deco:l?.deco!==false};
  const r=document.documentElement;r.dataset.theme=lum(hexRgb(look.bg))>140?'light':'dark';r.style.setProperty('--base',look.bg);r.style.setProperty('--shc',look.sh);
  document.querySelector('meta[name=theme-color]').content=getComputedStyle($('notch')).backgroundColor;store.set('look',JSON.stringify(look));
  document.querySelectorAll('.sw').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===look[b.parentElement.dataset.k]));$('lBg').value=look.bg;$('lSh').value=look.sh;$('lDeco').checked=look.deco;
  if(keep){clearTimeout(lookT);lookT=setTimeout(()=>sb.auth.updateUser({data:{look}}).then(({error})=>error&&status('Erreur : '+error.message,4000)),900)}
}
let lookT;
for(const [id,k,list] of [['lBgs','bg',BGS],['lShs','sh',SHS]]){
  $(id).dataset.k=k;$(id).prepend(...list.map(([v,n])=>{const b=el('button','sw');b.type='button';b.dataset.v=v;b.title=n;b.setAttribute('aria-label',n);b.style.setProperty('--c',v);b.onclick=()=>setLook({...look,[k]:v},true);return b}));
}
$('lBg').oninput=()=>setLook({...look,bg:$('lBg').value},true);$('lSh').oninput=()=>setLook({...look,sh:$('lSh').value},true);
$('lDeco').onchange=()=>{setLook({...look,deco:$('lDeco').checked},true);renderShelf()};
$('lReset').onclick=()=>{setLook(LOOK,true);renderShelf()};
$('theme').onclick=()=>$('look').showModal();$('look').onclick=e=>{if(e.target===$('look'))$('look').close()};
setLook((()=>{try{return JSON.parse(store.get('look','null'))}catch{return null}})());
try{['banner','pal','gap'].forEach(k=>localStorage.removeItem('liseuse.'+k))}catch{}

/* ---- ajouter un livre : fichier, lien ou Bibliothèque ---- */
const NEW='\u0000new';let pick=null,adding=false;
function openAdd(book){
  if(adding){status('Un ajout est déjà en cours…',2200);return}
  pick=book||null;const names=shelfNames();if(!names.length)names.push('Mes livres');
  $('aTitle').textContent=book?'Ajouter à tes livres':'Ajouter un PDF';$('aBook').textContent=book?[book.title,book.author].filter(Boolean).join(', '):'';$('aBook').hidden=!book;$('aSrc').hidden=!!book;
  $('file').value='';$('aFileTxt').textContent='Choisir un fichier';$('aLink').value='';
  $('aShelf').replaceChildren(...names.map(n=>new Option(n,n)),new Option('Nouvelle étagère…',NEW));const last=store.get('shelf');$('aShelf').value=names.includes(last)?last:names[0];
  $('aNew').value='';$('aNew').hidden=true;$('aNew').required=false;$('add').returnValue='';$('add').showModal();
}
$('addBtn').onclick=()=>openAdd();
$('aFileBtn').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click()}};
$('file').onchange=()=>{const f=$('file').files[0];$('aFileTxt').textContent=f?f.name:'Choisir un fichier';if(f)$('aLink').value=''};
$('aLink').oninput=()=>{if($('aLink').value){$('file').value='';$('aFileTxt').textContent='Choisir un fichier'}};
$('aShelf').onchange=()=>{const n=$('aShelf').value===NEW;$('aNew').hidden=!n;$('aNew').required=n;if(n)$('aNew').focus()};
$('add').querySelector('form').onsubmit=e=>{if(e.submitter?.value==='ok'&&!pick&&!$('file').files[0]&&!$('aLink').value.trim()){e.preventDefault();status('Choisis un fichier ou colle un lien',2400)}};
$('add').onclose=async()=>{
  if($('add').returnValue!=='ok')return;
  const f=$('file').files[0],link=$('aLink').value.trim(),book=pick,neu=$('aShelf').value===NEW,shelf=neu?$('aNew').value.trim()||'Mes livres':$('aShelf').value;
  adding=true;if(book)markOwned();
  const say=t=>status(t),step=p=>say(`Ajout en cours… ${Math.round(p*100)} %`);
  try{
    let blob=f,name=f?.name.replace(/\.pdf$/i,'');say('Ajout en cours…');
    if(book){name=book.title;blob=await getBook(book,relay,step)}else if(!f)({name,blob}=await getLink(link,relay,step));
    if(blob.size>30*1024*1024)throw new Error('ce PDF dépasse 30 Mo');
    say('Enregistrement…');const id=await savePdf(blob,name,shelf);store.set('shelf',shelf);
    if(!shelfOrder.includes(shelf))await saveShelves([...new Set([...shelfNames(),shelf])]);
    if(!book){setTab('mine');$('q').value=''}
    adding=false;await library();status(`Ajouté sur « ${shelf} »`,2400);if(!book)document.querySelector(`.b3[data-id="${CSS.escape(String(id))}"]`)?.scrollIntoView({block:'center',inline:'center',behavior:'smooth'});
  }catch(err){status('');alert('Ajout impossible : '+err.message)}
  adding=false;if(tab==='cat')markOwned();
};
/* le relais n'accepte que les comptes connectés */
const relay=async data=>{
  const t=(await sb.auth.getSession()).data.session?.access_token;
  return fetch(API+'/functions/v1/catalogue',{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY,Authorization:'Bearer '+t},body:JSON.stringify(data)});
};
async function savePdf(blob,name,shelf){
  const task=pdfjs.getDocument({data:await blob.arrayBuffer()}),d=await task.promise,cover=(await draw(d,1,200,300)).toDataURL('image/jpeg',.82),pages=d.numPages;await task.destroy();
  const path=user.id+'/'+crypto.randomUUID()+'.pdf',position=Math.max(-1,...all.filter(b=>b.shelf===shelf).map(b=>b.position??-1))+1;
  let r=await sb.storage.from('books').upload(path,blob,{contentType:'application/pdf'});if(r.error)fail(r.error);
  r=await sb.from('books').insert({name,cover,path,pages,shelf,position:all.some(b=>b.shelf===shelf&&b.position==null)?null:position});
  if(r.error){await sb.storage.from('books').remove([path]);fail(r.error)}
  return(await sb.from('books').select('id').eq('path',path).maybeSingle()).data?.id;
}

/* ---- onglet Bibliothèque ---- */
let catT,catStop=null;
const owned=b=>all.some(x=>x.name===b.title);
function card(b){
  const d=el('article','card'),cv=el('div','cv'),bt=el('button','btn sm');d.book=b;
  if(b.src==='arc'){const im=el('img');im.loading='lazy';im.alt='';im.src=thumb(b);im.onerror=()=>im.remove();cv.append(im)}
  else{const [bg,fg]=tint(b.title);cv.classList.add('type');cv.style.background=bg;cv.style.color=fg;cv.append(el('b',null,b.title),el('i',null,b.author))}
  const h=el('h3',null,b.title),p=el('p',null,[b.author,b.year].filter(Boolean).join(', '));h.dir=p.dir='auto';h.title=b.title;
  bt.onclick=()=>openAdd(b);bt.setAttribute('aria-label','Ajouter '+b.title);d.append(cv,h,p,bt);return d;
}
/* même couleur que la couverture du PDF fabriqué par epub.js */
const TINTS=[['#1f3a4d','#f1e3c4'],['#6b2a2a','#f6e5cd'],['#2f4a3a','#efe6cf'],['#c9a24b','#2a2118'],['#3b2f4f','#eee0cf'],['#d9cdb8','#4a2d1a'],['#8a4b2a','#fbeedb'],['#24282e','#dcc9a0']],tint=s=>TINTS[hash(s)%TINTS.length];
function markOwned(){
  document.querySelectorAll('#catList .card').forEach(d=>{const b=d.book,t=d.lastChild,on=owned(b),now=adding&&pick===b;t.disabled=on||now||!!b.heavy;t.textContent=on?'Dans tes livres':now?'Ajout…':b.heavy||'Ajouter'});
}
function paintCat(secs){
  $('catList').replaceChildren(...secs.map(s=>{const x=el('section','catsec'),g=el('div','grid');g.append(...s.items.map(card));x.append(el('h2',null,s.name));if(s.note)x.append(el('p','note',s.note));x.append(g);return x}));markOwned();
  /* les livres de plus de 30 Mo sont signalés avant l'ajout */
  secs.flatMap(s=>s.items).filter(b=>b.src==='arc').forEach(b=>arcFile(b.id).then(f=>{b.heavy=!f?'Pas de PDF':f.size>30*1024*1024?`Trop lourd (${Math.round(f.size/1048576)} Mo)`:'';if(b.heavy)markOwned()}).catch(()=>{}));
}
function showCat(){
  clearTimeout(catT);catStop?.abort();catStop=null;const q=$('q').value.trim();$('cLangBox').hidden=!q;$('catNote').textContent=q?'Résultats':'Des livres libres de droits, à ajouter à tes étagères.';
  if(!q){paintCat(PICKS);return}
  runSearch(q);
}
const searchSoon=()=>{clearTimeout(catT);catT=setTimeout(showCat,$('q').value.trim()?500:0)};
$('q').onkeydown=e=>{if(e.key==='Enter'){if(tab==='cat')showCat();$('q').blur()}};$('cLang').onchange=showCat;
async function runSearch(q){
  const stop=catStop=new AbortController();$('catList').replaceChildren(el('p','wait','Recherche…'));
  try{
    const r=await search(q,$('cLang').value,stop.signal);if(!r||stop.signal.aborted)return;
    if(r.length)paintCat(r);else $('catList').replaceChildren(el('p','wait',/[\u0600-\u06ff]/.test(q)?'Aucun livre trouvé. Pour les livres arabes, essaie en lettres latines (kalilah, ibn khaldun…).':'Aucun livre trouvé. Essaie avec le titre seul ou le nom de l’auteur.'));
  }catch(err){if(!stop.signal.aborted)$('catList').replaceChildren(el('p','wait','Erreur : '+err.message+'. Réessaie dans un instant.'))}
}

/* ---- modifier un livre ---- */
let ej={},eb=null;
$('eCover').onchange=()=>{$('coverTxt').textContent=$('eCover').files[0]?.name||'Choisir une image';if($('eCover').files[0])$('eMatch').checked=false};
$('eMatch').onchange=()=>{if($('eMatch').checked){$('eCover').value='';$('coverTxt').textContent='Choisir une image'}};
async function preview(fillIn){
  const b={...eb,name:$('eName').value||eb.name},l=await spineLook(b,ej);if(fillIn){$('eJc').value=toHex(l.c);$('eTc').value=l.t}
  const w=46,h=196,s=$('ePrev');s.style.width=w+'px';s.style.height=h+'px';dress(s.firstElementChild,b,l,w,h);return l;
}
$('eName').oninput=()=>preview();
$('eJc').oninput=()=>{ej.c=$('eJc').value;preview(true)};$('eTc').oninput=()=>{ej.t=$('eTc').value;preview()};
$('eStyle').onchange=()=>{ej.s=$('eStyle').value||undefined;preview()};$('eFont').onchange=()=>{ej.f=$('eFont').value||undefined;preview()};
$('eAuto').onclick=()=>{ej={};$('eStyle').value=$('eFont').value='';preview(true)};
/* couverture unie aux couleurs de la jaquette */
function plainCover(name,l){
  const c=document.createElement('canvas');c.width=300;c.height=450;const x=c.getContext('2d'),fam=FONTS[l.f],cap=l.f==='capitales';x.fillStyle=toHex(l.c);x.fillRect(0,0,300,450);x.strokeStyle=x.fillStyle=l.t;x.lineWidth=2;x.strokeRect(17,17,266,416);x.lineWidth=1;x.strokeRect(22,22,256,406);
  x.textAlign='center';let fs=44,ls;for(;;fs-=2){x.font=(l.f==='moderne'?'700 ':'400 ')+fs+'px '+fam;ls=[''];for(const w of (cap?name.toUpperCase():name).split(/\s+/)){const t=(ls.at(-1)+' '+w).trim();if(x.measureText(t).width<=224||!ls.at(-1))ls[ls.length-1]=t;else ls.push(w)}if(fs<=14||ls.length*fs*1.15<250&&ls.every(t=>x.measureText(t).width<=228))break}
  ls.forEach((t,i)=>x.fillText(t,150,84+fs*.5+i*fs*1.15));return c.toDataURL('image/jpeg',.88);
}
function edit(b){
  eb=b;ej={...(b.jacket||{})};$('eStyle').value=ej.s||'';$('eFont').value=ej.f||'';$('eMatch').checked=false;
  $('eName').value=b.name;$('eShelf').value=b.shelf;$('eCover').value='';$('coverTxt').textContent='Choisir une image';$('eDir').value=b.rtl==null?'':b.rtl?'rtl':'ltr';preview(true);$('edit').returnValue='';$('edit').showModal();$('edit').firstElementChild.scrollTop=0;
  $('edit').onclose=async()=>{
    const a=$('edit').returnValue;
    try{
      if(a==='del'&&confirm('Supprimer ce livre ?')){
        let r=await sb.from('books').delete().eq('id',b.id);if(r.error)fail(r.error);
        await sb.storage.from('books').remove([b.path]);idb('readwrite',s=>s.delete(b.id)).catch(()=>{});
      }
      if(a==='ok'){
        const u={name:$('eName').value.trim()||b.name,shelf:$('eShelf').value.trim()||'Mes livres'};
        const f=$('eCover').files[0],dir=$('eDir').value,rtl=dir?dir==='rtl':null;if(rtl!==(b.rtl??null))u.rtl=rtl;
        const j=Object.fromEntries(Object.entries(ej).filter(([,v])=>v)),jacket=Object.keys(j).length?j:null;if(JSON.stringify(jacket)!==JSON.stringify(b.jacket??null))u.jacket=jacket;
        if($('eMatch').checked)u.cover=plainCover(u.name,await spineLook({...b,name:u.name},ej));
        else if(f){const img=await createImageBitmap(f),c=document.createElement('canvas');c.width=300;c.height=450;
          const s=Math.max(300/img.width,450/img.height);c.getContext('2d').drawImage(img,(300-img.width*s)/2,(450-img.height*s)/2,img.width*s,img.height*s);u.cover=c.toDataURL('image/jpeg',.82)}
        const r=await sb.from('books').update(u).eq('id',b.id);if(r.error)fail(r.error);
      }
    }catch(err){alert('Erreur : '+err.message)}
    if(a)library();
  };
}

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
const spreadText=n=>{if(!desk)return`Page ${n} sur ${doc.numPages}`;const a=2*Math.floor(n/2),p=[a,a+1].filter(x=>x>=1&&x<=doc.numPages);return(p.length>1?`Pages ${p[0]}-${p[1]}`:`Page ${p[0]}`)+` sur ${doc.numPages}`};
function paint(n=book.page){
  const N=doc.numPages,p=(N>1?(n-1)/(N-1)*100:100)+'%';
  rng.max=N;rng.value=n;rng.style.setProperty('--p',p);$('thin').style.setProperty('--p',p);
  $('pg').textContent=spreadText(n);$('pct').textContent=Math.round(n/N*100)+'%';
}
const setPage=n=>{book.page=n;paint();clearTimeout(timer);timer=setTimeout(flush,800)};

/* sens de lecture : réglage du livre, sinon détecté d'après son texte */
const dirs=new Map(),RTL=/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/g;
async function isRtl(b){
  if(b.rtl!=null)return b.rtl;if(dirs.has(b.id))return dirs.get(b.id);
  let r=0,l=0;
  try{for(const n of new Set([b.page,2,3,Math.ceil(doc.numPages/2)].filter(n=>n>=1&&n<=doc.numPages))){
    const t=(await(await doc.getPage(n)).getTextContent()).items.map(i=>i.str||'').join('');r+=(t.match(RTL)||[]).length;l+=(t.match(/[a-zà-ÿ]/gi)||[]).length}}catch{}
  const v=r+l>40?r>l:(b.name.match(RTL)||[]).length>2;dirs.set(b.id,v);return v;
}

/* la couverture quitte l'éventail et vient se poser à la place du livre */
let opening=false,fly=null;
function lift(src,b){
  if(!src||calm())return null;const r=src.getBoundingClientRect();if(!r.width)return null;
  const im=el('img','flycover');im.alt='';im.src=b.cover||'icon.png';Object.assign(im.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
  document.body.append(im);src.style.visibility='hidden';
  im.animate([{transform:'none'},{transform:'scale(1.05)'}],{duration:220,easing:'ease-out',fill:'forwards'});
  return{im,r,done(){im.remove();src.style.visibility=''}};
}
async function land(f,t){
  const {im,r}=f,x=t.left+t.width/2-r.left-r.width/2,y=t.top+t.height/2-r.top-r.height/2;
  im.style.transformOrigin='50% 50%';
  await im.animate([{transform:'scale(1.05)'},{transform:`translate(${x}px,${y}px) scale(${t.width/r.width},${t.height/r.height})`}],{duration:560,easing:'cubic-bezier(.45,.05,.2,1)',fill:'forwards'}).finished.catch(()=>{});
}
async function openBook(b,src){
  if(opening||isOpen())return;opening=true;fly=lift(src,b);const slow=setTimeout(()=>status('Ouverture…'),500);
  try{
    let buf=await idb('readonly',s=>s.get(b.id)).catch(()=>null);
    if(!buf){const r=await sb.storage.from('books').download(b.path);if(r.error)fail(r.error);buf=await r.data.arrayBuffer();idb('readwrite',s=>s.put(buf.slice(0),b.id)).catch(()=>{})}
    book=b;task=pdfjs.getDocument({data:buf.slice(0)});doc=await task.promise;lang='';ptext.clear();
    book.page=clamp(book.page||1,1,doc.numPages);
    if(!['flip','scroll','text'].includes(book.mode))book.mode='flip';
    $('rtitle').textContent=b.name;$('rsub').textContent=b.shelf;panel.hidden=true;
    $('speak').hidden=!('speechSynthesis' in window);
    clearTimeout(slow);reader.classList.add('on');status('');await show(true);
  }catch(e){clearTimeout(slow);reader.classList.remove('on');dropDesk();status('');alert('Ouverture impossible : '+e.message)}
  fly?.done();fly=null;opening=false;
  if(isOpen()&&!desk&&book.mode==='flip'&&matchMedia('(pointer:coarse)').matches&&!store.get('zoomtip')){store.set('zoomtip','1');status('Écarte deux doigts pour zoomer',2800)}
}

/* ---- livre ouvert en double page (ordinateur) ---- */
let desk=null;
const wide=matchMedia('(min-width:900px) and (hover:hover) and (pointer:fine)');
const useDesk=()=>wide.matches&&book?.mode==='flip'&&canDesk();
const dropDesk=()=>{desk?.destroy();desk=null;reader.classList.remove('desk-on')};
const loadCover=async b=>{const im=new Image();im.src=b.cover||'icon.png';await im.decode();return im};
async function showDesk(me,first){
  const v=(await doc.getPage(Math.min(2,doc.numPages))).getViewport({scale:1}),[rtl,color]=await Promise.all([isRtl(book),rgbOf(book)]);if(me!==session)return true;
  reader.classList.add('desk-on');let hinted=false;const W=clamp(v.width/v.height,.5,1.1);
  const mine=desk=createDesk(view,{W,N:doc.numPages,page:book.page,rtl,color,dark:prefs.theme==='dark',lite:theme()==='light',cover:()=>loadCover(book),
    pads:()=>imm?{t:14,b:18,x:24}:{t:78,b:92,x:32},
    draw:async(n,h)=>{const pg=await doc.getPage(n),q=pg.getViewport({scale:1}),w=Math.round(h*W),c=document.createElement('canvas');c.width=w;c.height=h;
      const k=Math.min(w/q.width,h/q.height),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);
      await pg.render({canvasContext:x,viewport:pg.getViewport({scale:k}),transform:[1,0,0,1,(w-q.width*k)/2,(h-q.height*k)/2]}).promise;return c},
    onSpread:k=>setPage(2*k+1>=doc.numPages?doc.numPages:Math.max(1,2*k)),
    onUser:()=>restartRead(),onDown:()=>{if(!panel.hidden){panel.hidden=true;return true}return false},
    onHint:()=>{if(!hinted){hinted=true;status('Tire la page pour la tourner, double-clic pour zoomer',2600)}},
    onZoom:zoomUi,
    onLost:()=>{if(isOpen())show()}});
  if(!mine){reader.classList.remove('desk-on');return false}
  paint();await Promise.race([mine.ready,sleep(4000)]);if(me!==session)return true;
  if(first&&fly){await land(fly,mine.closedRect());if(me!==session)return true;mine.show(false);await tick();await new Promise(requestAnimationFrame);fly.done();fly=null;await mine.open()}
  else if(first&&!calm())await mine.open(1300);
  else mine.show(true);
  return true;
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
$('segTheme').onclick=e=>{const v=e.target.closest('button')?.dataset.v;if(v){prefs.theme=v;savePrefs();applyPrefs();desk?.setTheme(v==='dark',theme()==='light')}};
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
const reflow=()=>{if(!isOpen()||book.mode!=='flip'||opening)return;if(desk&&useDesk())desk.resize();else show()};
async function setImm(on,native){
  imm=on;reader.classList.toggle('imm',on);$('full').classList.toggle('on',on);panel.hidden=true;
  try{if(native){if(on){await document.documentElement.requestFullscreen?.({navigationUI:'hide'});nativeFs=!!document.fullscreenElement}else if(document.fullscreenElement)await document.exitFullscreen()}}catch{}
  reflow();
}
$('full').onclick=()=>setImm(!imm,true);
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&imm&&nativeFs){nativeFs=false;setImm(false,false)}});

/* ---------- Affichage des pages ---------- */
const reset=s=>{s.style.transform='';s.style.zIndex='';s.querySelector('.shade').style.opacity=0};
/* ---------- Zoom (de 1 à 4 fois) ---------- */
const zm={z:1,x:0,y:0},zoomable=()=>isOpen()&&!opening&&book.mode!=='text',zNow=()=>desk?desk.z:zm.z;
function zoomUi(z=zNow()){$('zPct').textContent=Math.round(z*100)+' %';$('zOut').disabled=z<=1;$('zIn').disabled=z>=4;reader.classList.toggle('zoomed',z>1.01)}
function resetZoom(){zm.z=1;zm.x=zm.y=0;view.style.transform='';view.style.removeProperty('--z');zoomUi(1)}
let sharpT;
/* x, y : point de l'écran qui doit rester en place */
function zoomTo(z,x,y,smooth){
  if(!zoomable())return;z=clamp(z,1,4);
  if(desk){const r=view.getBoundingClientRect();desk.zoom(z,x==null?undefined:x-r.left,y==null?undefined:y-r.top);return}
  const cx=reader.clientWidth/2,cy=view.offsetTop+view.clientHeight/2;x??=cx;y??=cy;
  if(book.mode==='scroll'){
    const r=view.getBoundingClientRect(),px=x-r.left,py=y-r.top,top=view.scrollTop+py,s=slots.findLast(s=>s.offsetTop<=top)||slots[0],fy=(top-s.offsetTop)/s.offsetHeight,fx=(view.scrollLeft+px-s.offsetLeft)/s.offsetWidth;
    zm.z=z;view.style.setProperty('--z',z);view.scrollTop=s.offsetTop+fy*s.offsetHeight-py;view.scrollLeft=s.offsetLeft+fx*s.offsetWidth-px;
  }else{const f=z/zm.z;zm.x=x-cx-(x-cx-zm.x)*f;zm.y=y-cy-(y-cy-zm.y)*f;zm.z=z;applyZoom(smooth)}
  zoomUi();clearTimeout(sharpT);sharpT=setTimeout(sharpen,250);
}
function applyZoom(smooth){
  const s=view.querySelector('.sheet');if(!s)return;
  const mx=Math.max(0,(s.offsetWidth*zm.z-view.clientWidth)/2+8),my=Math.max(0,(s.offsetHeight*zm.z-view.clientHeight)/2+8);
  if(zm.z<=1.001){zm.z=1;zm.x=zm.y=0}else{zm.x=clamp(zm.x,-mx,mx);zm.y=clamp(zm.y,-my,my)}
  view.style.transition=smooth?'transform .25s ease-out':'';view.style.transform=zm.z===1?'':`translate(${zm.x}px,${zm.y}px) scale(${zm.z})`;return mx;
}
/* agrandi : la page est redessinée plus finement pour rester nette */
async function sharpen(){
  const me=session,z=zm.z;if(desk||z<1.15||!isOpen())return;
  const list=book.mode==='flip'?[...view.querySelectorAll('.sheet')].slice(0,1):slots.filter(s=>s?.dataset.on);
  for(const s of list){
    const old=s.querySelector('canvas'),n=book.mode==='flip'?book.page:+s.dataset.n;if(!old||(+old.dataset.z||1)>=z*.95)continue;
    const w=book.mode==='flip'?parseFloat(old.style.width):s.offsetWidth/z,h=book.mode==='flip'?parseFloat(old.style.height)+1:undefined;
    const c=await draw(doc,n,w,h,z);if(me!==session||zm.z!==z)return;
    if(!old.isConnected)continue;c.dataset.z=z;c.style.width=old.style.width;c.style.height=old.style.height;old.replaceWith(c);
  }
}
$('zIn').onclick=()=>zoomTo(zNow()*1.35,null,null,true);$('zOut').onclick=()=>zoomTo(zNow()/1.35<1.08?1:zNow()/1.35,null,null,true);$('zPct').onclick=()=>zoomTo(1,null,null,true);
reader.addEventListener('wheel',e=>{
  if(!zoomable()||e.target.closest('#panel'))return;const k=e.deltaMode===1?30:1;
  if(e.ctrlKey||e.metaKey){e.preventDefault();zoomTo(zNow()*Math.exp(-clamp(e.deltaY*k,-25,25)*.01),e.clientX,e.clientY)}
  else if(book.mode==='flip'&&zNow()>1){e.preventDefault();const [dx,dy]=e.shiftKey&&!e.deltaX?[e.deltaY,0]:[e.deltaX,e.deltaY];if(desk)desk.panBy(-dx*k,-dy*k);else{zm.x-=dx*k;zm.y-=dy*k;applyZoom()}}
},{passive:false});
/* deux doigts : pavé tactile sous Safari, puis écran tactile */
let g0=1;
view.addEventListener('gesturestart',e=>{e.preventDefault();g0=zNow()});
view.addEventListener('gesturechange',e=>{e.preventDefault();if(wide.matches)zoomTo(g0*e.scale,e.clientX,e.clientY)});
let pinch=null,mv=null;
const two=t=>({d:Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY),x:(t[0].clientX+t[1].clientX)/2,y:(t[0].clientY+t[1].clientY)/2});
view.addEventListener('touchstart',e=>{
  if(!zoomable()||desk)return;
  if(e.touches.length===2){if(drag?.dir||busy)return;drag=null;mv=null;const p=two(e.touches);pinch={...p,z:zm.z};e.preventDefault()}
  else if(e.touches.length===1&&zm.z>1&&book.mode==='flip'&&!busy)mv={x:e.touches[0].clientX,y:e.touches[0].clientY,over:0};
},{passive:false});
view.addEventListener('touchmove',e=>{
  if(pinch&&e.touches.length>=2){
    e.preventDefault();const p=two(e.touches);
    if(book.mode==='flip'){zm.x+=p.x-pinch.x;zm.y+=p.y-pinch.y}else{view.scrollLeft-=p.x-pinch.x;view.scrollTop-=p.y-pinch.y}
    pinch.x=p.x;pinch.y=p.y;zoomTo(pinch.z*p.d/pinch.d,p.x,p.y);
  }else if(mv&&e.touches.length===1){
    e.preventDefault();const t=e.touches[0];zm.x+=t.clientX-mv.x;zm.y+=t.clientY-mv.y;mv.x=t.clientX;mv.y=t.clientY;
    const x=zm.x;applyZoom();mv.over+=x-zm.x; /* tiré au-delà du bord : page suivante ou précédente */
  }
},{passive:false});
const endTouch=e=>{
  if(pinch&&e.touches.length<2){pinch=null;lastPinch=performance.now();if(zm.z<1.08)zoomTo(1,null,null,true);if(e.touches.length===1&&zm.z>1&&book.mode==='flip')mv={x:e.touches[0].clientX,y:e.touches[0].clientY,over:0};return}
  if(mv&&!e.touches.length){const o=mv.over;mv=null;if(e.type==='touchend'&&Math.abs(o)>70){const d=o<0?1:-1;turn(d).then(()=>{if(zm.z>1){zm.x=d>0?1e5:-1e5;zm.y=1e5;applyZoom(true);sharpen()}})}}
};
let lastPinch=0;
view.addEventListener('touchend',endTouch);view.addEventListener('touchcancel',endTouch);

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

async function show(first){
  const me=++session;dropDesk();observer?.disconnect();view.onscroll=null;view.replaceChildren();cache.clear();view.className=book.mode;busy=false;drag=null;resetZoom();reader.dataset.mode=book.mode;
  applyPrefs();setPage(book.page);
  if(useDesk()&&await showDesk(me,first)){if(me===session)paint();return}
  if(book.mode==='flip'){const s=await getSheet(book.page);if(me!==session)return;view.append(s);reset(s);if(first&&fly)await unfold(s);prefetch();return}
  if(first&&fly){fly.im.animate({opacity:[1,0]},{duration:240,fill:'forwards'});setTimeout(f=>f.done(),240,fly);fly=null}
  if(book.mode==='text')return showText(me);
  const v=(await doc.getPage(1)).getViewport({scale:1});slots=[];
  if(me!==session)return;
  for(let n=1;n<=doc.numPages;n++){const d=el('div','slot');d.dataset.n=n;d.style.aspectRatio=v.width+'/'+v.height;slots.push(d)}
  view.append(...slots);view.scrollTop=slots[book.page-1].offsetTop-6;
  observer=new IntersectionObserver(es=>es.forEach(async({target:t,isIntersecting:i})=>{
    t.dataset.on=i?1:'';
    if(!i){t.replaceChildren();return}
    const z=zm.z,c=await draw(doc,+t.dataset.n,Math.min(view.clientWidth-20,900),undefined,z);c.dataset.z=z;
    if(t.dataset.on&&me===session){c.style.width='100%';c.style.height='auto';t.replaceChildren(c)}
  }),{root:view,rootMargin:'700px'});
  slots.forEach(s=>observer.observe(s));bindScroll();
}

/* téléphone : la couverture se pose sur la page puis s'ouvre */
async function unfold(s){
  s.style.visibility='hidden';await land(fly,s.getBoundingClientRect());s.style.visibility='';
  const im=fly.im,t=getComputedStyle(im).transform,r=fly.r;im.style.transformOrigin='0 50%';
  const m=new DOMMatrix(t),x=m.e+r.width/2*(1-m.a),base=`translate(${x}px,${m.f}px) perspective(1600px)`,sc=`scale(${m.a},${m.d})`;
  await im.animate([{transform:`${base} rotateY(0deg) ${sc}`,opacity:1},{opacity:1,offset:.7},{transform:`${base} rotateY(-105deg) ${sc}`,opacity:0}],{duration:620,easing:'cubic-bezier(.5,0,.3,1)',fill:'forwards'}).finished.catch(()=>{});
  fly?.done();fly=null;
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
  if(desk){const ok=await desk.turn(dir);if(ok&&!auto)restartRead();return}
  if(busy||book.mode!=='flip')return;busy=true;
  const ctx=await begin(dir);if(!ctx||ctx.me!==session){busy=false;return}
  await anim(0,1,650,p=>place(ctx,p));if(ctx.me!==session)return;
  settle(ctx,true);busy=false;prefetch();if(!auto)restartRead();
}
let drag=null;
view.onpointerdown=e=>{if(book.mode!=='flip'||desk||busy||drag||pinch||zm.z>1||!e.isPrimary)return;drag={x0:e.clientX,t0:performance.now(),id:e.pointerId,dir:0,p:0}};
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
  if(book.mode==='flip'||performance.now()-lastPinch<400)return;
  if(!panel.hidden){panel.hidden=true;return}
  if(String(getSelection()))return;
  setImm(!imm,false);
});
document.addEventListener('keydown',e=>{
  if(!isOpen()||opening||e.target.matches('input,select'))return;
  const flipKeys=desk&&dirs.get(book.id)&&book.rtl==null||desk&&book.rtl?-1:1;
  const step=d=>book.mode==='flip'?turn(d):goTo(book.page+d,true);
  if(e.key==='ArrowRight')step(flipKeys);else if(e.key==='ArrowLeft')step(-flipKeys);
  else if((e.key==='+'||e.key==='=')&&!e.ctrlKey&&!e.metaKey)$('zIn').click();else if(e.key==='-'&&!e.ctrlKey&&!e.metaKey)$('zOut').click();else if(e.key==='0'&&!e.ctrlKey&&!e.metaKey)$('zPct').click();
  else if(e.key==='Escape'){if(zNow()>1.01)zoomTo(1,null,null,true);else if(imm)setImm(false,true);else closeReader()}
});

async function goTo(n,auto){
  n=clamp(n,1,doc.numPages);
  if(book.mode==='text'){await ensureText(n);view.scrollTo({top:slots[n-1].offsetTop,behavior:auto?'smooth':'auto'});return}
  if(book.mode==='scroll'){view.scrollTo({top:slots[n-1].offsetTop-6,behavior:auto?'smooth':'auto'});return}
  if(desk){if(await desk.goPage(n)){setPage(n);if(!auto)restartRead()}else paint();return}
  if(n===book.page||busy)return;busy=true;const me=session;
  const s=await getSheet(n);if(me!==session)return;
  view.replaceChildren(s);reset(s);s.animate([{opacity:0,transform:'scale(.96)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'});
  setPage(n);prefetch();busy=false;if(!auto)restartRead();
}
rng.oninput=()=>{const n=+rng.value,N=doc.numPages;rng.style.setProperty('--p',(N>1?(n-1)/(N-1)*100:100)+'%');$('pg').textContent=spreadText(n);$('pct').textContent=Math.round(n/N*100)+'%'};
rng.onchange=()=>goTo(+rng.value);
async function closeReader(){
  if(opening)return;opening=true;stopSpeak();flush();panel.hidden=true;
  if(desk&&!calm())await desk.close();
  resetZoom();session++;observer?.disconnect();view.onscroll=null;reader.classList.add('off');await sleep(calm()?0:220);
  reader.classList.remove('on','off');dropDesk();view.replaceChildren();cache.clear();if(imm)setImm(false,true);task?.destroy();opening=false;refresh(book.id);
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
    if(desk){if(Math.floor(n/2)!==desk.spread())await turn(1,true)}else if(book.mode==='flip')await turn(1,true);else if(book.mode==='scroll')await goTo(n,true);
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
  if(user){shelfOrder=user.user_metadata?.shelves||[];if(user.user_metadata?.look)setLook(user.user_metadata.look);document.fonts?.load('20px Garamond').then(renderShelf,()=>{});await library()}else{all=[];closeFan();setTab('mine')}};
sb.auth.onAuthStateChange((_e,s)=>{const u=s?.user||null;if(u?.id===user?.id)return;user=u;ui()});
user=(await sb.auth.getSession()).data.session?.user||null;await ui();
const cred=()=>({email:$('email').value.trim(),password:$('pwd').value});
$('authForm').onsubmit=async e=>{e.preventDefault();$('authMsg').textContent='';const {error}=await sb.auth.signInWithPassword(cred());if(error)$('authMsg').textContent=error.message};
$('signup').onclick=async()=>{if(!$('authForm').reportValidity())return;const {data,error}=await sb.auth.signUp(cred());
  $('authMsg').textContent=error?error.message:(data.session?'':'Compte créé : confirme ton e-mail puis connecte-toi.')};
$('logout').onclick=()=>sb.auth.signOut();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
