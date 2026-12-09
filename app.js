import * as pdfjs from './pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs';
const sb=supabase.createClient('https://rmlastqlwcnubjvstrgw.supabase.co','sb_publishable_7f47ZQ48ZFVRYDtKkm4gnQ_2vzAFhay');
const $=id=>document.getElementById(id);
const db=await new Promise((ok,ko)=>{const r=indexedDB.open('liseuse',1);r.onupgradeneeded=()=>{r.result.createObjectStore('books',{keyPath:'id'});r.result.createObjectStore('files')};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const idb=(mode,fn)=>new Promise((ok,ko)=>{const t=db.transaction('files',mode),r=fn(t.objectStore('files'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>ko(t.error)});
const fail=e=>{throw new Error(e.message||String(e))};
let user=null;

async function draw(doc,n,w,h){
  const page=await doc.getPage(n),v=page.getViewport({scale:1});
  const s=Math.min(w/v.width,h?h/v.height:Infinity),r=Math.min(devicePixelRatio,2);
  const vp=page.getViewport({scale:s*r}),c=document.createElement('canvas');
  c.width=vp.width;c.height=vp.height;c.style.width=vp.width/r+'px';
  await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;return c;
}
async function library(){
  const {data:books,error}=await sb.from('books').select('*').order('created_at');
  if(error){$('library').textContent='Erreur : '+error.message;return}
  const shelves={};books.forEach(b=>(shelves[b.shelf]??=[]).push(b));
  $('library').replaceChildren();$('shelves').replaceChildren(...Object.keys(shelves).map(n=>new Option(n)));
  if(!books.length)$('library').innerHTML='<h2>Aucun livre. Touche « + PDF ».</h2>';
  for(const [name,list] of Object.entries(shelves)){
    const h=document.createElement('h2'),row=document.createElement('div');h.textContent=name;row.className='shelf';
    for(const b of list){
      const d=document.createElement('div');d.className='book';d.innerHTML='<img alt=""><span></span><button>•••</button>';
      d.querySelector('img').src=b.cover||'icon.png';d.querySelector('span').textContent=b.name;
      d.querySelector('img').onclick=()=>open(b).catch(e=>alert('Ouverture impossible : '+e.message));d.querySelector('button').onclick=()=>edit(b);row.append(d);
    }
    $('library').append(h,row);
  }
}
$('file').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(f.size>30*1024*1024){alert('PDF trop lourd (30 Mo max).');return}
  $('status').textContent='Import en cours…';
  try{
    const buf=await f.arrayBuffer(),task=pdfjs.getDocument({data:buf.slice(0)}),d=await task.promise;
    const cover=(await draw(d,1,150,220)).toDataURL('image/jpeg',.8);await task.destroy();
    const path=user.id+'/'+crypto.randomUUID()+'.pdf';
    let r=await sb.storage.from('books').upload(path,f,{contentType:'application/pdf'});if(r.error)fail(r.error);
    r=await sb.from('books').insert({name:f.name.replace(/\.pdf$/i,''),cover,path});
    if(r.error){await sb.storage.from('books').remove([path]);fail(r.error)}
    await library();
  }catch(err){alert('Import impossible : '+err.message)}
  $('status').textContent='';
};
function edit(b){
  $('eName').value=b.name;$('eShelf').value=b.shelf;$('eCover').value='';$('edit').returnValue='';$('edit').showModal();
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
        if(f){const img=await createImageBitmap(f),c=document.createElement('canvas');c.width=300;c.height=435;
          const s=Math.max(300/img.width,435/img.height);c.getContext('2d').drawImage(img,(300-img.width*s)/2,(435-img.height*s)/2,img.width*s,img.height*s);u.cover=c.toDataURL('image/jpeg',.8)}
        const r=await sb.from('books').update(u).eq('id',b.id);if(r.error)fail(r.error);
      }
    }catch(err){alert('Erreur : '+err.message)}
    library();
  };
}
let book,doc,task,observer,busy=false,session=0,timer;
const view=$('view');
const flush=()=>{clearTimeout(timer);if(book)sb.from('books').update({page:book.page,mode:book.mode}).eq('id',book.id).then(()=>{})};
const setPage=n=>{book.page=n;$('num').textContent=n+' / '+doc.numPages;clearTimeout(timer);timer=setTimeout(flush,800)};
async function open(b){
  let buf=await idb('readonly',s=>s.get(b.id)).catch(()=>null);
  if(!buf){const r=await sb.storage.from('books').download(b.path);if(r.error)fail(r.error);buf=await r.data.arrayBuffer();idb('readwrite',s=>s.put(buf.slice(0),b.id)).catch(()=>{})}
  book=b;task=pdfjs.getDocument({data:buf.slice(0)});doc=await task.promise;
  $('reader').style.display='flex';show();
}
async function sheet(n){const d=document.createElement('div');d.className='sheet';d.append(await draw(doc,n,view.clientWidth-12,view.clientHeight-12));return d}
async function show(){
  const me=++session;observer?.disconnect();view.onscroll=null;view.replaceChildren();view.className=book.mode;busy=false;
  $('mode').textContent=book.mode==='flip'?'Défilement':'Mode livre';setPage(book.page);
  if(book.mode==='flip'){const s=await sheet(book.page);if(me===session)view.append(s);return}
  const v=(await doc.getPage(1)).getViewport({scale:1}),slots=[];
  if(me!==session)return;
  for(let n=1;n<=doc.numPages;n++){const d=document.createElement('div');d.className='slot';d.dataset.n=n;d.style.aspectRatio=v.width+'/'+v.height;slots.push(d)}
  view.append(...slots);view.scrollTop=slots[book.page-1].offsetTop-view.offsetTop;
  observer=new IntersectionObserver(es=>es.forEach(async({target:t,isIntersecting:i})=>{
    t.dataset.on=i?1:'';
    if(!i){t.replaceChildren();return}
    const c=await draw(doc,+t.dataset.n,view.clientWidth);
    if(t.dataset.on&&me===session){c.style.width='100%';t.style.aspectRatio='auto';t.replaceChildren(c)}
  }),{root:view,rootMargin:'600px'});
  slots.forEach(s=>observer.observe(s));
  view.onscroll=()=>{const mid=view.scrollTop+view.clientHeight/2;const s=slots.findLast(s=>s.offsetTop-view.offsetTop<=mid);if(s&&+s.dataset.n!==book.page)setPage(+s.dataset.n)};
}

async function turn(dir){
  const n=book.page+dir,me=session;if(busy||n<1||n>doc.numPages)return;busy=true;
  const next=await sheet(n);if(me!==session)return;
  const old=view.firstChild,opt={duration:600,easing:'ease-in-out'};
  const closed={transform:'rotateY(-110deg)',filter:'brightness(.5)'},flat={transform:'rotateY(0deg)',filter:'brightness(1)'};
  let a;
  if(dir>0){view.prepend(next);a=old.animate([flat,closed],{...opt,fill:'forwards'})}
  else{view.append(next);a=next.animate([closed,flat],opt)}
  await a.finished;if(me!==session)return;old.remove();setPage(n);busy=false;
}
let x0=null;
view.onpointerdown=e=>x0=e.clientX;
view.onpointerup=e=>{if(book.mode!=='flip'||x0===null)return;const d=e.clientX-x0;x0=null;
  if(Math.abs(d)>40)turn(d<0?1:-1);else turn(e.clientX>view.clientWidth/2?1:-1)};
$('mode').onclick=()=>{book.mode=book.mode==='flip'?'scroll':'flip';show()};
$('back').onclick=async()=>{flush();session++;observer?.disconnect();view.onscroll=null;view.replaceChildren();$('reader').style.display='none';await task.destroy()};

const ui=async()=>{$('auth').hidden=!!user;$('app').hidden=!user;if(user)await library()};
sb.auth.onAuthStateChange((_e,s)=>{const u=s?.user||null;if(u?.id===user?.id)return;user=u;ui()});
user=(await sb.auth.getSession()).data.session?.user||null;await ui();
const cred=()=>({email:$('email').value.trim(),password:$('pwd').value});
$('authForm').onsubmit=async e=>{e.preventDefault();$('authMsg').textContent='';const {error}=await sb.auth.signInWithPassword(cred());if(error)$('authMsg').textContent=error.message};
$('signup').onclick=async()=>{if(!$('authForm').reportValidity())return;const {data,error}=await sb.auth.signUp(cred());
  $('authMsg').textContent=error?error.message:(data.session?'':'Compte créé : confirme ton e-mail puis connecte-toi.')};
$('logout').onclick=()=>sb.auth.signOut();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
