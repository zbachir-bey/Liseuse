/* Transforme un livre de Wikisource (EPUB) en PDF : pages 2/3 mises en page ici, avec du vrai texte. */
const PW=360,PH=540,MX=36,MT=44,MB=46,FS=13,LH=17.6,TW=PW-2*MX,INK='0.13 0.11 0.09',SOFT='0.45 0.42 0.38';

/* ---------- lecture de l'archive ---------- */
export function unzip(buf){
  const d=new DataView(buf),u=new Uint8Array(buf),m=new Map();
  let e=u.length-22;while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('livre illisible');
  let p=d.getUint32(e+16,true);
  for(let i=d.getUint16(e+10,true);i>0;i--){
    const nl=d.getUint16(p+28,true),o=d.getUint32(p+42,true),s=o+30+d.getUint16(o+26,true)+d.getUint16(o+28,true);
    m.set(new TextDecoder().decode(u.subarray(p+46,p+46+nl)),{z:d.getUint16(p+10,true),b:u.subarray(s,s+d.getUint32(p+20,true))});
    p+=46+nl+d.getUint16(p+30,true)+d.getUint16(p+32,true);
  }
  return m;
}
const pipe=(b,t)=>new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer().then(a=>new Uint8Array(a));
const text=async f=>new TextDecoder().decode(f.z?await pipe(f.b,new DecompressionStream('deflate-raw')):f.b);

/* ---------- du XHTML aux blocs ----------
   bloc : {k:'h'|'p'|'c'|'q'|'v'|'n'|'r', l:niveau de titre, r:[[texte, style]]}, style : 1 italique, 2 exposant ; '\n' = retour à la ligne */
const SKIP='style,script,link,meta,.ws-noexport,.ws-summary,.tableItem,.headertemplate,.headertemplate-journal,.mw-cite-backlink,.pagenum,.mw-editsection,.noprint,img,figure,math';
const BLOCK=/^(p|div|section|article|blockquote|ul|ol|li|dl|dt|dd|table|tbody|thead|tr|h[1-6]|hr|center|pre)$/;
export function blocks(body,first){
  body.querySelectorAll(SKIP).forEach(e=>e.remove());
  const out=[];let cur=null,toc=false;
  const push=()=>{
    if(!cur)return;const t=cur.r.map(x=>x[0]).join(''),n=t.replace(/[\s\u00a0\u200b-\u200f\ufeff]/g,'').length;
    /* première page : on s'arrête à la table des matières */
    if(first&&(cur.links>n*.45||/^\s*table\b/i.test(t)))toc=true;
    if(n&&!toc)out.push(cur);cur=null;
  };
  const add=(t,s,c)=>{if(!cur){if(!/\S/.test(t)&&t!=='\n')return;cur={k:c.k,l:c.l,r:[],links:0}}
    const last=cur.r[cur.r.length-1];if(last&&last[1]===s)last[0]+=t;else cur.r.push([t,s]);if(c.a)cur.links+=t.replace(/\s/g,'').length};
  const walk=(n,s,c)=>{
    for(const e of n.childNodes){
      if(e.nodeType===3){add(e.data.replace(/[ \t\r\n]+/g,' '),s,c);continue}
      if(e.nodeType!==1)continue;
      const tag=e.localName,cls=e.getAttribute('class')||'',st=(e.getAttribute('style')||'').replace(/\s/g,'');
      if(/display:none/.test(st))continue;
      if(tag==='br'){add('\n',s,c);continue}
      if(tag==='hr'){push();if(out.length&&out[out.length-1].k!=='r')out.push({k:'r',r:[]});continue}
      let k=c.k,l=c.l;
      if(/^h[1-6]$/.test(tag)){k='h';l=+tag[1]}
      else if(k!=='h'){
        if(/\b(poem|verse)\b/.test(cls))k='v';else if(tag==='blockquote')k='q';
        else if(/\breferences\b/.test(cls))k='n';else if(k!=='v'&&(tag==='center'||/text-align:center/.test(st)))k='c';
      }
      const it=/^(i|em|cite)$/.test(tag)||/font-style:italic/.test(st)?s|1:s,s2=tag==='sup'?it|2:it,c2={k,l,a:c.a||tag==='a'};
      /* dans un titre, une « div » est un simple retour à la ligne */
      if(c.k==='h'&&BLOCK.test(tag)){add('\n',s,c);walk(e,s2,c2);add('\n',s,c);continue}
      if(!BLOCK.test(tag)){if(tag==='td'||tag==='th')add('  ',s,c);walk(e,s2,c2);continue}
      push();walk(e,s2,c2);push();
    }
  };
  walk(body,0,{k:'p',l:0,a:false});push();
  while(out.length&&(out[out.length-1].k==='r'||first&&out[out.length-1].k==='h'))out.pop();
  return out;
}

/* ---------- police : largeurs et numéros des lettres ---------- */
class Font{
  constructor(buf){
    const d=this.d=new DataView(buf),T={};this.b=new Uint8Array(buf);
    for(let i=0,n=d.getUint16(4);i<n;i++){const o=12+i*16;T[String.fromCharCode(...this.b.subarray(o,o+4))]=d.getUint32(o+8)}
    this.em=d.getUint16(T.head+18);this.box=[36,38,40,42].map(k=>d.getInt16(T.head+k)*1000/this.em|0);
    this.asc=d.getInt16(T.hhea+4)*1000/this.em|0;this.desc=d.getInt16(T.hhea+6)*1000/this.em|0;
    this.nh=d.getUint16(T.hhea+34);this.hmtx=T.hmtx;this.map=new Map();this.used=new Map();this.wc=new Map();
    for(let i=0,n=d.getUint16(T.cmap+2);i<n;i++){
      const s=T.cmap+d.getUint32(T.cmap+8+i*8);if(d.getUint16(s)!==4)continue;
      const c=d.getUint16(s+6)/2,E=s+14,S=E+c*2+2,D=S+c*2,R=D+c*2;
      for(let j=0;j<c;j++){const a=d.getUint16(S+j*2),z=d.getUint16(E+j*2),dl=d.getUint16(D+j*2),ro=d.getUint16(R+j*2);
        for(let k=a;k<=z&&k<65535;k++){let g=ro?d.getUint16(R+j*2+ro+(k-a)*2):k;if(!ro||g)g=(g+dl)&65535;if(g)this.map.set(k,g)}}
      break;
    }
  }
  w(g){return this.d.getUint16(this.hmtx+Math.min(g,this.nh-1)*4)/this.em}
  /* texte -> numéros de lettres ; une lettre absente perd son accent, sinon elle devient « ? » */
  enc(t){
    const out=[];
    for(const ch of t){
      let k=ch.codePointAt(0),g=this.map.get(k);
      if(!g&&k<0x300||!g&&k>0x36f){const b=ch.normalize('NFKD')[0];k=b.codePointAt(0);g=this.map.get(k);if(!g&&/\p{L}|\p{N}/u.test(ch)){k=63;g=this.map.get(63)}}
      if(g){out.push(g);if(!this.used.has(g))this.used.set(g,k)}
    }
    return out;
  }
  width(t){let w=this.wc.get(t);if(w==null){w=0;for(const g of this.enc(t))w+=this.w(g);if(this.wc.size<60000)this.wc.set(t,w)}return w}
}
const hex=n=>n.toString(16).padStart(4,'0'),f2=n=>+n.toFixed(2);

/* ---------- mise en page ---------- */
class Pages{
  constructor(R,I){this.F=[R,I];this.list=[];this.ops=null;this.y=0;this.num=true}
  open(num=true){this.close();this.ops=[];this.num=num;this.y=PH-MT}
  close(){
    if(!this.ops)return;const n=this.list.length+1;
    if(this.num){const s=String(n),w=this.F[0].width(s)*10;this.show([[s,0]],(PW-w)/2,24,10,0,SOFT)}
    this.list.push(this.ops.join('\n'));this.ops=null;
  }
  /* mots d'une ligne : [[texte, style]], extra = espace ajouté entre les mots */
  show(parts,x,y,fs,extra=0,color=INK){
    let o=`BT ${color} rg 1 0 0 1 ${f2(x)} ${f2(y)} Tm`,f=-1,rise=0;
    for(const [t,s] of parts){
      const F=this.F[s&1],up=s&2?fs*.34:0,z=(s&1?1:0)*2+(s&2?1:0);
      if(z!==f){o+=` /F${s&1} ${f2(s&2?fs*.66:fs)} Tf`;f=z}
      if(up!==rise){o+=` ${f2(up)} Ts`;rise=up}
      const size=s&2?fs*.66:fs,bits=t.split(/( )/);let a='',h='';
      for(const b of bits){if(!b)continue;for(const g of F.enc(b))h+=hex(g);if(b===' '&&extra){a+=`<${h}>${f2(-extra*1000/size)}`;h=''}}
      if(h)a+=`<${h}>`;if(a)o+=` [${a}] TJ`;
    }
    this.ops.push(o+(rise?' 0 Ts':'')+' ET');
  }
  room(h){if(this.y-h<MB)this.open()}
}
const clean=t=>t.replace(/[\u2000-\u200a\u202f\u205f]/g,'\u00a0').replace(/[\u200b-\u200f\ufeff\u00ad\u2060]/g,'').replace(/\u2011/g,'-');
/* coupe un bloc en lignes de largeur W ; chaque ligne : {p:[[texte, style]], w, end} */
function lines(P,runs,fs,W,indent=0){
  const out=[];let ln=[],w=0,max=W-indent;
  const sp=P.F[0].width(' ')*fs;
  const flush=end=>{while(ln.length&&ln[ln.length-1][0]===' '){ln.pop();w-=sp}out.push({p:ln,w,end,x:out.length?0:indent});ln=[];w=0;max=W};
  let word=[],ww=0;
  const put=()=>{if(!word.length)return;
    if(w+ww>max&&ln.length)flush(false);
    if(ww>max)for(const [t,s] of word)for(const ch of t){const c=P.F[s&1].width(ch)*fs*(s&2?.66:1);if(w+c>max)flush(false);ln.push([ch,s]);w+=c}
    else{ln.push(...word);w+=ww}
    word=[];ww=0};
  for(const [t0,s] of runs)for(const t of clean(t0).split(/(\n| +|(?<=[\p{L}]-)(?=\p{L}))/u)){
    if(!t)continue;
    if(t==='\n'){put();flush(true);continue}
    if(/^ +$/.test(t)){put();if(ln.length&&ln[ln.length-1][0]!==' '){ln.push([' ',0]);w+=sp}continue}
    word.push([t,s]);ww+=P.F[s&1].width(t)*fs*(s&2?.66:1);
  }
  put();flush(true);return out;
}
function setBlock(P,b,prev){
  let fs=FS,lh=LH,W=TW,x0=MX,mode='j',ind=0,before=0,after=0;
  if(b.k==='r'){if(P.y<PH-MT){P.room(LH*2);P.y-=LH*.8;P.ops.push(`0.72 0.68 0.62 RG 0.7 w ${PW/2-16} ${f2(P.y)} m ${PW/2+16} ${f2(P.y)} l S`);P.y-=LH*.8}return}
  if(b.k==='h'){fs=b.l<=2?20:b.l===3?17:15;lh=fs*1.25;mode='c';before=prev?LH:LH*2.2;after=LH*1.1}
  else if(b.k==='c'){mode='c';before=after=LH*.4}
  else if(b.k==='q'){W-=28;x0+=14;before=prev?.k==='q'?0:LH*.5;ind=0;fs=12.4;lh=16.6}
  else if(b.k==='v'){mode='l';x0+=16;W-=16;before=LH*(prev?.k==='v'?.7:.35)}
  else if(b.k==='n'){fs=10.5;lh=13.6;before=prev?.k==='n'?2:LH*1.2}
  else ind=prev&&prev.k!=='h'&&prev.k!=='r'?16:0;
  const ls=lines(P,b.r,fs,b.k==='v'?W-14:W,ind);while(ls.length&&!ls[0].p.length)ls.shift();while(ls.length&&!ls[ls.length-1].p.length)ls.pop();
  if(!ls.length)return;
  if(P.y<PH-MT-1||b.k==='h')P.y-=before;
  if(b.k==='h'&&P.y-lh*ls.length-LH*3<MB){P.open();P.y-=LH*1.2}
  let cont=false;
  ls.forEach((l,i)=>{
    /* pas de ligne seule en bas ou en haut de page */
    const left=ls.length-i,need=(i===0&&left>1)||left===2?lh*2:lh;
    if(!l.p.length){if(P.y<PH-MT-1)P.y-=lh*.7;cont=false;return}
    P.room(need);
    if(mode==='c')P.show(l.p,x0+(W-l.w)/2,P.y-fs*.8,fs);
    else if(mode==='l')P.show(l.p,x0+(cont?14:0),P.y-fs*.8,fs);
    else{const n=l.p.filter(p=>p[0]===' ').length,ex=n&&!l.end?(W-l.x-l.w)/n:0;P.show(l.p,x0+l.x,P.y-fs*.8,fs,ex>0&&ex<fs*.75?ex:0)}
    P.y-=lh;cont=!l.end;
  });
  P.y-=after;
}

/* ---------- couverture ---------- */
export const TINTS=[['#1f3a4d','#f1e3c4'],['#6b2a2a','#f6e5cd'],['#2f4a3a','#efe6cf'],['#c9a24b','#2a2118'],['#3b2f4f','#eee0cf'],['#d9cdb8','#4a2d1a'],['#8a4b2a','#fbeedb'],['#24282e','#dcc9a0']];
export const tint=s=>TINTS[[...s].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7)%TINTS.length];
const rgb=h=>[1,3,5].map(i=>f2(parseInt(h.slice(i,i+2),16)/255)).join(' ');
function cover(P,title,author){
  const [bg,fg]=tint(title).map(rgb);P.open(false);
  P.ops.push(`${bg} rg 0 0 ${PW} ${PH} re f ${fg} RG 1.2 w 20 20 ${PW-40} ${PH-40} re S 0.5 w 25 25 ${PW-50} ${PH-50} re S`);
  const longest=Math.max(...title.split(/\s+/).map(w=>P.F[0].width(w)));let fs=Math.min(46,(PW-88)/longest),ls;
  for(;;fs-=2){ls=lines(P,[[title,0]],fs,PW-84);if(ls.length*fs*1.12<230||fs<18)break}
  let y=PH-96;for(const l of ls){P.show(l.p,(PW-l.w)/2,y-fs*.8,fs,0,fg);y-=fs*1.12}
  P.ops.push(`${fg} RG 0.8 w ${PW/2-22} ${f2(y-20)} m ${PW/2+22} ${f2(y-20)} l S`);
  if(author){let ay=y-46;for(const l of lines(P,[[author,1]],19,PW-90)){P.show(l.p,(PW-l.w)/2,ay-15,19,0,fg);ay-=24}}
}

/* ---------- écriture du PDF ---------- */
async function write(P,title,author){
  const enc=new TextEncoder(),parts=[],off=[];let len=0;
  const put=b=>{if(typeof b==='string')b=enc.encode(b);parts.push(b);len+=b.length};
  const obj=(n,s)=>{off[n]=len;put(`${n} 0 obj\n${s}\nendobj\n`)};
  const stream=async(n,b,extra='')=>{const z=await pipe(typeof b==='string'?enc.encode(b):b,new CompressionStream('deflate'));off[n]=len;put(`${n} 0 obj\n<</Length ${z.length}/Filter/FlateDecode${extra}>>stream\n`);put(z);put('\nendstream\nendobj\n')};
  const u16=s=>'<feff'+[...Array(s.length)].map((_,i)=>hex(s.charCodeAt(i))).join('')+'>';
  put('%PDF-1.5\n%\u00e2\u00e3\u00cf\u00d3\n');
  const N=P.list.length,base=14,NAMES=['Garamond','Garamond-Italic'];
  obj(1,'<</Type/Catalog/Pages 2 0 R>>');
  obj(2,`<</Type/Pages/Count ${N}/MediaBox[0 0 ${PW} ${PH}]/Resources<</Font<</F0 4 0 R/F1 9 0 R>>>>/Kids[${P.list.map((_,i)=>`${base+i*2} 0 R`).join(' ')}]>>`);
  obj(3,`<</Title${u16(title)}/Author${u16(author||'')}/Creator(Liseuse)>>`);
  for(let k=0;k<2;k++){
    const F=P.F[k],o=4+k*5,nm='/'+NAMES[k],g=[...F.used].sort((a,b)=>a[0]-b[0]);
    obj(o,`<</Type/Font/Subtype/Type0/BaseFont${nm}/Encoding/Identity-H/DescendantFonts[${o+1} 0 R]/ToUnicode ${o+4} 0 R>>`);
    obj(o+1,`<</Type/Font/Subtype/CIDFontType2/BaseFont${nm}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${o+2} 0 R/CIDToGIDMap/Identity/W[${g.map(([i])=>`${i}[${Math.round(F.w(i)*1000)}]`).join('')}]>>`);
    obj(o+2,`<</Type/FontDescriptor/FontName${nm}/Flags ${k?70:6}/FontBBox[${F.box.join(' ')}]/ItalicAngle ${k?-12:0}/Ascent ${F.asc}/Descent ${F.desc}/CapHeight 650/StemV 80/FontFile2 ${o+3} 0 R>>`);
    await stream(o+3,F.b,`/Length1 ${F.b.length}`);
    let cm='/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /A def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n';
    for(let i=0;i<g.length;i+=100){const s=g.slice(i,i+100);cm+=`${s.length} beginbfchar\n${s.map(([a,b])=>`<${hex(a)}> <${hex(b)}>`).join('\n')}\nendbfchar\n`}
    await stream(o+4,cm+'endcmap end end');
  }
  for(let i=0;i<N;i++){obj(base+i*2,`<</Type/Page/Parent 2 0 R/Contents ${base+i*2+1} 0 R>>`);await stream(base+i*2+1,P.list[i])}
  const n=base+N*2,x=len;
  put(`xref\n0 ${n}\n0000000000 65535 f \n${Array.from({length:n-1},(_,i)=>String(off[i+1]).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size ${n}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}

const tick=()=>new Promise(r=>setTimeout(r));
export async function toPdf(buf,{title,author,source},progress=()=>{}){
  const z=unzip(buf),[R,I]=await Promise.all(['garamond.ttf','garamond-italic.ttf'].map(async f=>new Font(await(await fetch(f)).arrayBuffer())));
  const xml=async n=>{const s=await text(z.get(n)),d=new DOMParser().parseFromString(s,'application/xhtml+xml');return d.querySelector('parsererror')?new DOMParser().parseFromString(s,'text/html'):d};
  const path=[...z.keys()].find(k=>k.endsWith('.opf')),opf=await xml(path),dir=path.replace(/[^/]*$/,'');
  const by=t=>[...opf.getElementsByTagNameNS('*',t)],href=new Map(by('item').map(i=>[i.getAttribute('id'),i.getAttribute('href')]));
  author||=by('creator').map(e=>e.textContent.trim()).join(', ');
  const files=by('itemref').map(i=>href.get(i.getAttribute('idref'))).filter(h=>h&&!/^(title|about|nav)\./.test(h)&&z.has(dir+decodeURIComponent(h)));
  const P=new Pages(R,I);cover(P,title,author);let any=0;
  for(const [i,h] of files.entries()){
    const d=await xml(dir+decodeURIComponent(h)),bs=d.body||d.querySelector('body');if(!bs)continue;
    const list=blocks(bs,i===0&&files.length>1);if(!list.length)continue;
    const name=d.querySelector('title')?.textContent.trim();
    if(name&&i>0&&!list.slice(0,4).some(b=>b.k==='h'||b.k==='c'))list.unshift({k:'h',l:3,r:[[name,0]]});
    P.open();let prev=null;for(const b of list){setBlock(P,b,prev);prev=b;any++}
    progress((i+1)/files.length);if(i%4===3)await tick();
  }
  if(any<3)throw new Error('ce livre est vide ou incomplet');
  P.open(false);P.y=PH/2+30;
  for(const t of ['Texte issu de Wikisource, la bibliothèque libre,\nsous licence Creative Commons BY-SA.',source].filter(Boolean))setBlock(P,{k:'c',r:[[t,0]]},null);
  P.close();return write(P,title,author);
}
