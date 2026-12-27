/* Livres libres de droits : Wikisource (texte, mis en page par l'appli) et Internet Archive (livres numérisés). */
const W=(page,title,author)=>({src:'wiki',id:'fr:'+page,page,title,author}),A=(id,title,author)=>({src:'arc',id,title,author});
export const PICKS=[
  {name:'Classiques français',items:[
    W('Candide, ou l’Optimisme/Garnier 1877','Candide','Voltaire'),W('Les Misérables','Les Misérables','Victor Hugo'),W('Le Horla (recueil, Ollendorff 1895)','Le Horla','Guy de Maupassant'),
    W('Le Comte de Monte-Cristo','Le Comte de Monte-Cristo','Alexandre Dumas'),W('Les Fleurs du mal (1861)','Les Fleurs du mal','Charles Baudelaire'),W('Germinal','Germinal','Émile Zola'),
    W('Vingt mille lieues sous les mers','Vingt mille lieues sous les mers','Jules Verne'),W('Madame Bovary','Madame Bovary','Gustave Flaubert'),W('Arsène Lupin gentleman-cambrioleur','Arsène Lupin, gentleman-cambrioleur','Maurice Leblanc'),
    W('Le Rouge et le Noir','Le Rouge et le Noir','Stendhal'),W('Les Trois Mousquetaires','Les Trois Mousquetaires','Alexandre Dumas'),W('Zadig','Zadig','Voltaire'),
    W('Bel-Ami/Édition Ollendorff, 1901','Bel-Ami','Guy de Maupassant'),W('Le Père Goriot (1910)','Le Père Goriot','Honoré de Balzac'),W('Le Tour du monde en quatre-vingts jours','Le Tour du monde en quatre-vingts jours','Jules Verne'),
    W('Notre-Dame de Paris','Notre-Dame de Paris','Victor Hugo'),W('Les Liaisons dangereuses','Les Liaisons dangereuses','Choderlos de Laclos'),W('Du côté de chez Swann','Du côté de chez Swann','Marcel Proust'),
    W('Crime et Châtiment','Crime et Châtiment','Fiodor Dostoïevski'),W('La Bête humaine','La Bête humaine','Émile Zola'),W('Trois Contes (Flaubert)','Trois Contes','Gustave Flaubert')]},
  {name:'Classiques arabes',note:'Livres anciens numérisés, prêtés par archive.org',items:[
    A('brokenwings00gibr_1','الأجنحة المتكسرة','جبران خليل جبران'),A('kalilahetdimna00bdpc','كليلة ودمنة','ابن المقفع'),A('alflaylahwalayla01lnanuoft','ألف ليلة وليلة (١)',''),
    A('alflaylahwalayla02lnanuoft','ألف ليلة وليلة (٢)',''),A('ldpd_5998008_001','رحلة ابن بطوطة (١)','ابن بطوطة'),A('abookoftearsmirt00gibr','دمعة وابتسامة','جبران خليل جبران'),
    A('alkitbalmusammb00vlotgoog','المحاسن والأضداد','الجاحظ'),A('spiritsrebelliou00gibr_0','الأرواح المتمردة','جبران خليل جبران'),A('lubbalkhiyrfsrat0000ghal','لباب الخيار في سيرة المختار','مصطفى الغلاييني'),
    A('kitbmunyatalnafs00antauoft','منية النفس في أشعار عنتر عبس','عنترة بن شداد'),A('iljmalawmmilmalk00ghaz','إلجام العوام عن علم الكلام','الغزالي'),A('riwyatantar00qabbuoft','رواية عنتر','أحمد أبو خليل القباني'),A('musica00gibr','الموسيقى','جبران خليل جبران')]}
];
const MAX=30*1024*1024;
const json=async(u,signal)=>{const r=await fetch(u,{signal});if(!r.ok)throw new Error('le site ne répond pas');return r.json()};
const api=(host,o)=>`https://${host}/w/api.php?`+new URLSearchParams({format:'json',origin:'*',...o});

async function wiki(q,signal){
  const j=await json(api('fr.wikisource.org',{action:'query',generator:'search',gsrsearch:'incategory:"Bon pour export" '+q,gsrnamespace:0,gsrlimit:30,prop:'pageprops',ppprop:'wikibase_item|disambiguation'}),signal);
  const list=Object.values(j.query?.pages||{}).sort((a,b)=>a.index-b.index).filter(p=>p.pageprops?.disambiguation==null&&(!p.title.includes('/')||/^[^/]+\/[^/]*(\d{4}|[ÉEée]dition)[^/]*$/.test(p.title))).slice(0,18)
    .map(p=>({...W(p.title,p.title.replace(/\/.*$/,'').replace(/ \([^)]*\)$/,''),''),q:p.pageprops?.wikibase_item}));
  try{ /* auteurs, d'après Wikidata */
    const ids=list.map(b=>b.q).filter(Boolean);if(!ids.length)return list;
    const e=(await json(api('www.wikidata.org',{action:'wbgetentities',ids:ids.join('|'),props:'claims'}),signal)).entities||{},who=new Map();
    for(const b of list){const a=e[b.q]?.claims?.P50?.[0]?.mainsnak?.datavalue?.value?.id;if(a)who.set(b,a)}
    const n=[...new Set(who.values())];if(!n.length)return list;
    const l=(await json(api('www.wikidata.org',{action:'wbgetentities',ids:n.join('|'),props:'labels',languages:'fr|en'}),signal)).entities||{};
    who.forEach((a,b)=>{b.author=(l[a]?.labels?.fr||l[a]?.labels?.en)?.value||''});
  }catch(err){if(err.name==='AbortError')throw err}
  return list;
}
/* Internet Archive : fonds de bibliothèques, éditions d'avant 1931, téléchargement libre */
const SAFE=' AND mediatype:texts AND format:("Text PDF" OR "Image Container PDF") AND collection:(americana OR toronto OR europeanlibraries OR cdl OR university_of_toronto OR princeton OR getty OR smithsonian OR gallica OR bibliothequesaintegenevieve OR wellcomelibrary OR library_of_congress) AND NOT collection:(inlibrary OR printdisabled OR opensource) AND NOT access-restricted-item:true AND year:[1000 TO 1930]';
const LANG={fr:' AND language:(fre OR fra OR French)',ar:' AND language:(ara OR Arabic)',en:' AND language:(eng OR English)'};
async function archive(q,lang,signal){
  const words=q.replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(w=>w.length>1&&!/^(and|or|not|to)$/i.test(w)).slice(0,8);if(!words.length)return[];
  const query=words.map(w=>`(title:(${w}) OR creator:(${w}))`).join(' AND ')+(LANG[lang]||'')+SAFE;
  const u='https://archive.org/advancedsearch.php?q='+encodeURIComponent(query)+['identifier','title','creator','year'].map(f=>'&fl[]='+f).join('')+'&rows=18&output=json&sort[]=downloads+desc';
  return((await json(u,signal)).response?.docs||[]).map(d=>({...A(d.identifier,String([].concat(d.title)[0]||d.identifier).replace(/[\s;:/,]+$/,''),String([].concat(d.creator||'')[0]).replace(/,?\s*\d{3,4}\??-.*$/,'')),year:d.year}));
}
export async function search(q,lang,signal){
  const jobs=[lang==='ar'||lang==='en'?null:wiki(q,signal),archive(q,lang,signal)],r=await Promise.allSettled(jobs);
  if(signal?.aborted)return null;if(r.every((x,i)=>!jobs[i]||x.status==='rejected'))throw new Error('la recherche ne répond pas');
  return[{name:'Wikisource',note:'Texte net, mis en page par Liseuse',items:r[0].value||[]},{name:'archive.org',note:'Livres anciens numérisés',items:r[1].value||[]}].filter(s=>s.items.length);
}
export const thumb=b=>b.src==='arc'?'https://archive.org/services/img/'+encodeURIComponent(b.id):null;

/* ---------- téléchargement ---------- */
async function body(r,progress){
  const n=+r.headers.get('content-length')||0,rd=r.body.getReader(),parts=[];let k=0;
  if(n>MAX){rd.cancel();throw new Error('ce livre dépasse 30 Mo')}
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);k+=value.length;if(k>MAX){rd.cancel();throw new Error('ce livre dépasse 30 Mo')}if(n)progress(Math.min(1,k/n))}
  return new Blob(parts,{type:'application/pdf'});
}
const files=new Map();
export async function arcFile(id){
  if(!files.has(id))files.set(id,json('https://archive.org/metadata/'+encodeURIComponent(id)+'/files').then(m=>{
    const f=(m.result||[]).filter(f=>/pdf/i.test(f.format)&&!f.private).sort((a,b)=>/_text\.pdf$/.test(a.name)-/_text\.pdf$/.test(b.name)||a.size-b.size)[0];
    return f?{name:f.name,size:+f.size}:null}).catch(e=>{files.delete(id);throw e}));
  return files.get(id);
}
async function arc(id,name,progress){
  const r=await fetch(`https://archive.org/cors/${encodeURIComponent(id)}/${name.split('/').map(encodeURIComponent).join('/')}`);
  if(!r.ok)throw new Error('archive.org ne donne pas ce fichier');return body(r,progress);
}
async function relay(call,data){
  const r=await call(data);if(r.ok)return r;
  throw new Error((await r.json().catch(()=>null))?.error||'le site ne répond pas');
}
/* call(données) appelle le relais avec le compte connecté */
export async function getBook(b,call,progress=()=>{}){
  if(b.src==='arc'){const f=await arcFile(b.id);if(!f)throw new Error('pas de PDF pour ce livre');if(f.size>MAX)throw new Error('ce livre dépasse 30 Mo');return arc(b.id,f.name,progress)}
  const [buf,{toPdf}]=await Promise.all([relay(call,{lang:'fr',title:b.page}).then(r=>r.arrayBuffer()),import('./epub.js?v=8')]);progress(.3);
  return toPdf(buf,{title:b.title,author:b.author,source:'https://fr.wikisource.org/wiki/'+encodeURI(b.page.replace(/ /g,'_'))},p=>progress(.3+p*.7));
}
export async function getLink(link,call,progress=()=>{}){
  let u;try{u=new URL(/^[a-z]+:\/\//i.test(link)?link:'https://'+link)}catch{throw new Error('ce lien est illisible')}
  const path=u.pathname.split('/').map(p=>{try{return decodeURIComponent(p)}catch{return p}});
  if(/^(www\.)?archive\.org$/.test(u.hostname)&&/^(details|download|stream)$/.test(path[1])&&path[2]){
    const own=path[1]==='download'&&/\.pdf$/i.test(path[path.length-1])?path.slice(3).join('/'):'';
    if(own)return{name:path[path.length-1].replace(/\.pdf$/i,''),blob:await arc(path[2],own,progress)};
    const m=await json('https://archive.org/metadata/'+encodeURIComponent(path[2])+'/metadata').catch(()=>null);
    return{name:String([].concat(m?.result?.title||path[2])[0]),blob:await getBook(A(path[2]),call,progress)};
  }
  if(/^fr\.(m\.)?wikisource\.org$/.test(u.hostname)&&path[1]==='wiki'&&path[2]){
    const page=path.slice(2).join('/').replace(/_/g,' '),title=page.replace(/\/.*$/,'').replace(/ \([^)]*\)$/,'');
    return{name:title,blob:await getBook(W(page,title,''),call,progress)};
  }
  const blob=await body(await relay(call,{url:u.href}),progress),last=path[path.length-1]||'';
  return{name:/\.pdf$/i.test(last)?last.replace(/\.pdf$/i,'').replace(/[_+]+/g,' ').trim():u.hostname.replace(/^www\./,''),blob};
}
