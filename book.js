/* Livre ouvert en double page (ordinateur) : pages souples dessinées en WebGL. */
const VS=`#version 300 es
in vec3 p;in vec3 n;in vec2 t;uniform mat4 M;uniform vec2 sh;uniform vec3 zm;out vec3 P;out vec3 N;out vec2 T;
void main(){P=p;N=n;T=t;gl_Position=M*vec4(p,1.);gl_Position.xy=(gl_Position.xy+sh*gl_Position.w)*zm.x+zm.yz*gl_Position.w;}`;
const FS=`#version 300 es
precision highp float;
in vec3 P;in vec3 N;in vec2 T;out vec4 o;
uniform int kind;uniform sampler2D A,B;uniform vec2 has;uniform float sd,flip,force,dark,lite;
uniform vec4 S;uniform vec4 bk;uniform vec3 col;
const vec3 L=vec3(-.30,.42,.86);
vec3 paper(sampler2D t,float h,float u){
  vec3 c=vec3(1.);if(h>.5)c=texture(t,vec2(u,1.-T.y)).rgb;
  if(dark>.5){c=1.-c;float g=dot(c,vec3(.299,.587,.114));c=clamp(2.*g-c,0.,1.);return c*.86+vec3(.075,.072,.068);}
  return c*vec3(.992,.965,.915);
}
void main(){
  vec3 n=normalize(N);vec3 c;
  if(kind==0){
    bool ff=force>.5||(gl_FrontFacing!=(flip>.5));
    if(!ff)n=-n;
    float r=ff?sd:1.-sd,u=r>.5?T.x:1.-T.x;
    c=ff?paper(A,has.x,u):paper(B,has.y,u);
    float lit=.56+.44*max(dot(n,L),0.)/L.z;
    c*=min(lit,1.06);
    c*=1.-(dark>.5?.5:.36)*exp(-T.x*22.);
    c*=1.-.10*smoothstep(.55,1.5,length(P.xy-vec2(-.1,.62)));
  }else if(kind==1){
    float s=.5+.5*sin(P.z*1500.);
    c=mix(vec3(.80,.74,.62),vec3(.93,.89,.80),s)*(n.y<-.5?.86:.74);
    if(dark>.5)c*=.42;
  }else if(kind==2){
    c=texture(A,T).rgb;
    vec2 q=abs(P.xy-bk.xy)-bk.zw;float d=length(max(q,0.))+min(max(q.x,q.y),0.);
    c*=1.-.62*exp(-max(d,0.)*9.);
    float v=length((T-vec2(.46,.5))*vec2(2.6,2.3));
    c*=mix(1.18,.38,smoothstep(.1,1.35,v));
    c*=lite>.5?1.:.62;
  }else{
    c=col;if(has.x>.5)c=texture(A,vec2(sd>.5?T.x:1.-T.x,1.-T.y)).rgb;
    c*=.5+.5*max(dot(n,L),0.)/L.z;
    if(has.x>.5)c*=1.-.3*exp(-T.x*55.)+.12*exp(-pow((T.x-.045)*70.,2.));
  }
  if(kind!=2&&S.w>0.){
    float a=smoothstep(S.x-S.z,S.x+S.z*.3,P.x)*(1.-smoothstep(S.y-S.z*.3,S.y+S.z,P.x));
    c*=1.-S.w*a;
  }
  o=vec4(c,1.);
}`;
const WOOD=`#version 300 es
precision highp float;in vec2 T;out vec4 o;uniform float lite;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){
  float k=T.y*9.,b=floor(k),e=abs(fract(k)-.5)*2.;vec2 q=vec2(T.x*7.+h(vec2(b,3.))*40.,T.y*9.);
  float g=fb(vec2(q.x*.9,q.y*9.+fb(q*vec2(.5,2.))*2.6)),f=fb(vec2(q.x*5.,q.y*70.));
  float r=.5+.5*sin((g*9.+q.y*1.5)*3.1);
  vec3 a=lite>.5?vec3(.60,.42,.26):vec3(.20,.105,.055),d=lite>.5?vec3(.80,.62,.42):vec3(.40,.235,.13);
  vec3 c=mix(a,d,clamp(g*.75+r*.18+f*.28-.12,0.,1.));
  c*=.88+.2*h(vec2(b,9.));c*=1.-.5*smoothstep(.972,1.,e);
  o=vec4(c,1.);}`;
const WVS=`#version 300 es
in vec3 p;out vec2 T;void main(){T=p.xy*.5+.5;gl_Position=vec4(p.xy,0.,1.);}`;

const PI=Math.PI,cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),sm=t=>{t=cl(t);return t*t*(3-2*t)},io=t=>{t=cl(t);return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2},mix=(a,b,t)=>a+(b-a)*t;
const FOV=30*PI/180,TILT=21*PI/180,NU=44,NV=8;
const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o};

export const canDesk=(()=>{let ok=null;return()=>{if(ok==null){try{const g=document.createElement('canvas').getContext('webgl2');ok=!!g;g?.getExtension('WEBGL_lose_context')?.loseContext()}catch{ok=false}}return ok}})();

/* opts : W (largeur d'une page pour une hauteur de 1), N, page, rtl, cover, color, dark, lite, pads(), draw(n,h), onSpread(k), onHint() */
export function createDesk(host,opts){
  const {W,N,rtl}=opts,s=rtl?-1:1,K=Math.floor(N/2),TH=cl(N*.00013,.014,.055);
  const cv=document.createElement('canvas');cv.className='desk';host.append(cv);
  const gl=cv.getContext('webgl2',{antialias:true,alpha:false});if(!gl){cv.remove();return null}
  const prog=(v,f)=>{const p=gl.createProgram();[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(([t,src])=>{const x=gl.createShader(t);gl.shaderSource(x,src);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));gl.attachShader(p,x)});
    ['p','n','t'].forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);return p};
  const main=prog(VS,FS),wood=prog(WVS,WOOD),U={};
  ['M','sh','zm','kind','A','B','has','sd','flip','force','dark','lite','S','bk','col'].forEach(n=>U[n]=gl.getUniformLocation(main,n));
  const vbo=gl.createBuffer(),ibo=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
  [[0,3,0],[1,3,12],[2,2,24]].forEach(([i,n,o])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,o)});
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic'),maxA=aniso?Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):0,maxT=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const params=()=>{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,maxA)};
  const upload=src=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);params();return t};

  let dark=opts.dark,lite=opts.lite,k=Math.floor(opts.page/2),dead=false,raf=0,woodT=null,coverT=null,cam=null,vw=1,vh=1,dpr=1;
  let o=0,hidden=true,ctx=null,drag=null,last=0,intro=null;
  const tex=new Map(),Z={z:1,x:0,y:0},G={z:1,x:0,y:0}; /* zoom affiché et zoom visé */
  let pan=null,sharpT=0;

  function makeWood(){
    if(woodT)gl.deleteTexture(woodT);const w=Math.min(2048,maxT),h=w/2;woodT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,woodT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,woodT,0);
    gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.useProgram(wood);gl.uniform1f(gl.getUniformLocation(wood,'lite'),lite?1:0);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,0,0,0,0,0,3,-1,0,0,0,0,0,0,-1,3,0,0,0,0,0,0]),gl.STREAM_DRAW);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,woodT);gl.generateMipmap(gl.TEXTURE_2D);params();
  }

  /* ---- pages du PDF en textures ---- */
  const L=j=>2*j,R=j=>2*j+1,valid=n=>n>=1&&n<=N;
  const texH=()=>Math.min(2600,maxT,Math.max(900,Math.round(cv.height*1.15)));
  function want(n){
    if(!valid(n)||tex.has(n))return tex.get(n)?.ready||Promise.resolve();
    const e={t:null};tex.set(n,e);
    e.ready=opts.draw(n,texH()).then(c=>{if(dead||tex.get(n)!==e)return;e.t=upload(c);c.width=c.height=0;kick()}).catch(()=>{});
    return e.ready;
  }
  function trim(){
    const keep=new Set([k-1,k,k+1].flatMap(j=>[L(j),R(j)]));if(ctx)[ctx.a,ctx.b].forEach(j=>{keep.add(L(j));keep.add(R(j))});
    for(const [n,e] of tex){if(e.s&&n!==L(k)&&n!==R(k)&&!ctx){gl.deleteTexture(e.s);e.s=null;e.h=0}if(!keep.has(n)){if(e.t)gl.deleteTexture(e.t);if(e.s)gl.deleteTexture(e.s);tex.delete(n)}}
  }
  async function prefetch(){trim();const j=k;await Promise.all([want(L(j)),want(R(j))]);for(const n of [L(j+1),R(j+1),R(j-1),L(j-1)]){if(dead||k!==j)return;await want(n)}sharpen()}
  /* zoomé : les deux pages visibles sont redessinées plus finement */
  function sharpen(){
    clearTimeout(sharpT);if(G.z<1.15)return;
    sharpT=setTimeout(async()=>{const j=k,h=Math.min(5600,maxT,Math.round(cv.height*1.1*G.z));
      for(const n of [L(j),R(j)]){const e=tex.get(n);if(!valid(n)||!e||h<=Math.max(e.h||0,texH())*1.1)continue;
        try{const c=await opts.draw(n,h);if(dead||k!==j||tex.get(n)!==e){c.width=c.height=0;continue}if(e.s)gl.deleteTexture(e.s);e.s=upload(c);e.h=h;c.width=c.height=0;kick()}catch{}}
    },220);
  }

  /* ---- caméra ---- */
  function matrix(tilt,D,sx){
    const f=1/Math.tan(FOV/2),a=vw/vh,n=.1,F=30,P=new Float32Array([f/a,0,0,0,0,f,0,0,0,0,(F+n)/(n-F),-1,0,0,2*F*n/(n-F),0]);
    const c=Math.cos(tilt),q=Math.sin(tilt); /* le haut du livre s'éloigne */
    const V=new Float32Array([1,0,0,0, 0,c,-q,0, 0,q,c,0, sx,-.5*c,.5*q-D,1]);
    return mul(P,V);
  }
  const proj=(M,x,y,z)=>{const w=M[3]*x+M[7]*y+M[11]*z+M[15];return[(M[0]*x+M[4]*y+M[8]*z+M[12])/w,(M[1]*x+M[5]*y+M[9]*z+M[13])/w]};
  function fit(tilt,half,sx,room){
    const p=opts.pads(),aw=(vw-p.x*2)/vw,ah=(vh-p.t-p.b)/vh,cy=(p.b-p.t)/vh;
    const ext=D=>{const M=matrix(tilt,D,0);let x=0,y0=9,y1=-9;for(const X of [-half,half])for(const Y of [-.02,1.02])for(const Z of [0,.05]){const q=proj(M,X,Y,Z);x=Math.max(x,Math.abs(q[0]));y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}return{x,y0,y1}};
    let a=.8,b=14;for(let i=0;i<30;i++){const m=(a+b)/2,e=ext(m);if(e.x<=aw*room&&(e.y1-e.y0)/2<=ah*room)b=m;else a=m}
    const e=ext(b);return{D:b,sy:cy-(e.y0+e.y1)/2};
  }
  let fO=null,fC=null;
  function setCam(){
    const e=io(cl((o-.02)/.78));
    const tilt=TILT*e,sx=-s*W/2*(1-e);
    cam={M:matrix(tilt,mix(fC.D,fO.D,e),sx),sh:[0,mix(fC.sy,fO.sy,e)],sx};
  }
  const toPx=(x,y,z)=>{const q=proj(cam.M,x,y,z);const X=(q[0]+1)/2*vw,Y=(1-(q[1]+cam.sh[1]))/2*vh;return[vw/2+(X-vw/2)*Z.z+Z.x,vh/2+(Y-vh/2)*Z.z+Z.y]};

  /* ---- maillages ---- */
  const V=new Float32Array((NU+1)*(NV+1)*8),idx={};
  function grid(nu,nv,fn,up){
    const w=nu+1,pos=new Array(w*(nv+1));let q=0;
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)pos[q++]=fn(i/nu,j/nv);
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const a=pos[j*w+Math.min(nu,i+1)],b=pos[j*w+Math.max(0,i-1)],c=pos[Math.min(nv,j+1)*w+i],d=pos[Math.max(0,j-1)*w+i],e=pos[j*w+i];
      const ux=a[0]-b[0],uy=a[1]-b[1],uz=a[2]-b[2],vx=c[0]-d[0],vy=c[1]-d[1],vz=c[2]-d[2];
      let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;let g=s/l;if(up&&nz*g<0)g=-g;
      const m=(j*w+i)*8;V[m]=e[0];V[m+1]=e[1];V[m+2]=e[2];V[m+3]=nx*g;V[m+4]=ny*g;V[m+5]=nz*g;V[m+6]=i/nu;V[m+7]=j/nv;
    }
    const key=nu+'x'+nv;if(!idx[key]){const t=[];for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*w+i;t.push(a,a+1,a+w,a+1,a+w+1,a+w)}idx[key]=new Uint16Array(t)}
    gl.bufferData(gl.ARRAY_BUFFER,V.subarray(0,w*(nv+1)*8),gl.STREAM_DRAW);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx[key],gl.STREAM_DRAW);
    gl.drawElements(gl.TRIANGLES,idx[key].length,gl.UNSIGNED_SHORT,0);
  }
  const quad=(a,b,c,d,n,uv)=>{ /* a-b en bas, d-c en haut */
    const t=uv||[0,0,1,0,1,1,0,1],v=[];[a,b,c,a,c,d].forEach((p,i)=>{const j=[0,1,2,0,2,3][i];v.push(...p,...n,t[j*2],t[j*2+1])});
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STREAM_DRAW);gl.drawArrays(gl.TRIANGLES,0,6)};
  /* profil d'une page au repos : creux à la reliure puis léger bombé */
  const prof=(u,T)=>T*(1-Math.exp(-u/.035))+.021*(u/.16)*Math.exp(1-u/.16);
  /* page en mouvement : le bord mène, la reliure suit */
  function row(p,v,gv,T0,T1){
    const q=cl(p+(gv-.5)*(v-.5)*.30*4*p*(1-p)),a1=PI*sm(q/.74),a0=PI*sm((q-.2)/.8),out=[];let x=0,z=0;
    for(let i=0;i<=NU;i++){const u=i/NU;out.push([s*x*W,v,z*W+mix(prof(u,T0),prof(u,T1),q)+.0025]);const c=(i+.5)/NU,a=a0+(a1-a0)*Math.pow(c,1.35);x+=Math.cos(a)/NU;z+=Math.sin(a)/NU}
    return out;
  }
  function setTex(A,B){const g=n=>{const e=n&&tex.get(n);return e&&(e.s||e.t)},a=g(A),b=g(B);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,b||woodT);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,a||woodT);gl.uniform2f(U.has,a?1:0,b?1:0)}
  function sheet(p,gv,A,B,T0,T1){
    const rows=[];for(let j=0;j<=NV;j++)rows.push(row(p,j/NV,gv,T0,T1));
    gl.uniform1i(U.kind,0);gl.uniform1f(U.force,0);gl.uniform1f(U.flip,s<0?1:0);gl.uniform1f(U.sd,s>0?1:0);setTex(A,B);gl.uniform4f(U.S,0,0,1,0);
    grid(NU,NV,(u,v)=>rows[Math.round(v*NV)][Math.round(u*NU)]);
    let a=9,b=-9;rows.forEach(r=>r.forEach(q=>{a=Math.min(a,q[0]);b=Math.max(b,q[0])}));return[a,b];
  }
  /* pile de pages d'un côté : dir=1 pages à venir, -1 pages lues */
  function stack(dir,T,n,S){
    if(T<=0)return;const d=dir*s;
    gl.uniform4f(U.S,...S);gl.uniform1i(U.kind,0);gl.uniform1f(U.force,1);gl.uniform1f(U.sd,d>0?1:0);setTex(n);
    grid(NU,1,(u,v)=>[d*u*W,v,prof(u,T)],true);
    gl.uniform1i(U.kind,1);const w=[];
    for(let i=0;i<NU;i++){const a=i/NU,b=(i+1)/NU,x0=d*a*W,x1=d*b*W,z0=prof(a,T),z1=prof(b,T);[[x0,0,0],[x1,0,0],[x1,0,z1],[x0,0,0],[x1,0,z1],[x0,0,z0]].forEach(q=>w.push(...q,0,-1,0,0,0))}
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(w),gl.STREAM_DRAW);gl.drawArrays(gl.TRIANGLES,0,w.length/8);
    const e=d*W,z=prof(1,T);quad([e,0,0],[e,1,0],[e,1,z],[e,0,z],[d,0,0]);
  }
  /* plat de couverture, tourné d'un angle a autour de la reliure */
  function board(a,zp,cover){
    const c=Math.cos(a),q=Math.sin(a),H=.011,E=.011,r1=W+E,P=(r,y,h)=>[s*(c*r-q*h),y,zp+q*r+c*h],nr=(r,h)=>[s*(c*r-q*h),0,q*r+c*h];
    gl.uniform1i(U.kind,3);gl.uniform1f(U.sd,s>0?1:0);gl.uniform3f(U.col,...opts.color.map(x=>x/255));gl.uniform2f(U.has,cover&&coverT?1:0,0);
    if(cover&&coverT){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,coverT)}
    quad(P(0,-E,H),P(r1,-E,H),P(r1,1+E,H),P(0,1+E,H),nr(0,1));
    gl.uniform2f(U.has,0,0);quad(P(0,-E,0),P(r1,-E,0),P(r1,1+E,0),P(0,1+E,0),nr(0,-1));
    quad(P(0,-E,0),P(r1,-E,0),P(r1,-E,H),P(0,-E,H),[0,-1,0]);quad(P(r1,-E,0),P(r1,1+E,0),P(r1,1+E,H),P(r1,-E,H),nr(1,0));
    /* page de garde collée à l'intérieur */
    const h=a>1.5?-.0008:cover?0:H+.0008;if(h){const m=dark?[40,38,35]:[236,226,206];gl.uniform3f(U.col,...m.map(x=>x/255));quad(P(0,0,h),P(W,0,h),P(W,1,h),P(0,1,h),nr(0,a>1.5?-1:1))}
  }
  const thick=j=>K?TH*j/K:0;

  function render(){
    setCam();gl.viewport(0,0,cv.width,cv.height);gl.enable(gl.DEPTH_TEST);gl.clearColor(.05,.04,.03,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main);gl.uniformMatrix4fv(U.M,false,cam.M);gl.uniform2f(U.sh,...cam.sh);gl.uniform3f(U.zm,Z.z,2*Z.x/vw,-2*Z.y/vh);gl.uniform1i(U.A,0);gl.uniform1i(U.B,1);gl.uniform1f(U.dark,dark?1:0);gl.uniform1f(U.lite,lite?1:0);gl.uniform4f(U.S,0,0,1,0);
    /* bureau */
    const e=io(cl((o-.05)/.55)),x0=-(W+.011)*e,x1=W+.011;
    gl.uniform1i(U.kind,2);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,woodT);
    if(hidden)gl.uniform4f(U.bk,99,99,.1,.1);else gl.uniform4f(U.bk,s*(x0+x1)/2,.49,(x1-x0)/2,.51);
    {const X=4.2,Y=2.1,c=-cam.sx,z=-.0125;quad([c-X,.6-Y,z],[c+X,.6-Y,z],[c+X,.6+Y,z],[c-X,.6+Y,z],[0,0,1])}
    if(hidden)return;
    board(0,-.012,false);
    if(o<1)return opening();
    board(PI,-.001,false);
    const c=ctx,a=c?c.a:k,b=c?c.b:k,p=c?c.p:0,none=[0,0,1,0];
    /* a<b : la feuille porte à droite R(a) et à gauche L(b) */
    let S=none;const Tl=mix(thick(a),thick(b),p),Tr=TH-Tl;
    if(c){const r=sheet(p,c.gv,R(a),L(b),TH-thick(a),thick(b));S=[r[0],r[1],.16,.42*Math.sin(PI*cl(p))]}
    if(valid(L(a)))stack(-1,Math.max(.004,Tl),L(a),S);
    if(valid(R(b)))stack(1,Math.max(.004,Tr),R(b),S);
  }
  function opening(){
    const m=Math.min(3,k),ps=[];for(let i=0;i<m;i++)ps.push(io((o-.26-.11*i)/(.74-.11*(m-1))));
    const mv=ps.reduce((a,b)=>a+b,0)/(m||1),Tl=k?thick(k)*mv:0,Tr=TH-Tl,a=PI*io(cl((o-.04)/.62));let S=[0,0,1,0];
    board(a,mix(Tr+.0215,-.0005,sm(a/PI)),true);
    ps.forEach((p,i)=>{if(p<=0||p>=1&&i<m-1)return;const end=i===m-1,r=sheet(p,.35,0,end?L(k):0,Tr,Math.max(.004,Tl));if(p<1)S=[r[0],r[1],.16,.35*Math.sin(PI*p)]});
    if(!m&&a<PI){const x=s*Math.cos(a)*W;S=[Math.min(0,x),Math.max(0,x),.16,.35*Math.sin(a)]}
    if(m&&ps[0]>=1)stack(-1,Math.max(.004,Tl),0,S);
    stack(1,Math.max(.004,Tr),m&&ps[m-1]<=0?0:R(k),S);
  }

  /* ---- boucle ---- */
  function kick(){if(!raf&&!dead){last=performance.now();raf=requestAnimationFrame(frame)}}
  function frame(now){
    raf=0;if(dead)return;const dt=Math.min(40,Math.max(1,now-last));last=now;let go=false;
    if(intro){const t=cl((now-intro.t0)/intro.ms);o=mix(intro.from,intro.to,t);if(t>=1){const f=intro.done;intro=null;f()}else go=true}
    if(ctx){
      if(ctx.auto){const t=cl((now-ctx.t0)/ctx.ms);ctx.p=mix(ctx.from,ctx.to,ctx.ease(t));if(t>=1){const c=ctx;finish(c.to===c.goal)}else go=true}
      else{const d=ctx.tp-ctx.p;ctx.p+=d*(1-Math.exp(-dt/55));go=true}
    }
    if(Z.z!==G.z||Z.x!==G.x||Z.y!==G.y){const f=1-Math.exp(-dt/(pan?20:75));['z','x','y'].forEach(a=>Z[a]+=(G[a]-Z[a])*f);
      if(Math.abs(Z.z-G.z)<.0008&&Math.hypot(Z.x-G.x,Z.y-G.y)<.2)Object.assign(Z,G);else go=true}
    render();if(go||ctx||intro)kick();
  }
  function begin(j){
    const fwd=j>k;ctx={a:fwd?k:j,b:fwd?j:k,p:fwd?0:1,from:0,goal:fwd?1:0,next:j,gv:.3,auto:false};ctx.tp=ctx.p;
    [R(ctx.a),L(ctx.b),L(ctx.a),R(ctx.b)].forEach(want);return ctx;
  }
  function run(to,ms,ease){return new Promise(ok=>{Object.assign(ctx,{auto:true,from:ctx.p,to,ms,t0:performance.now(),ease,ok});kick()})}
  function finish(done){const c=ctx;ctx=null;if(done){k=c.next;opts.onSpread(k)}prefetch();c.ok?.(done)}
  const free=()=>!ctx&&!intro&&o>=1&&!dead;
  async function go(j,ms=820){if(!free()||j<0||j>K||j===k)return false;if(j===K&&!valid(L(j)))return false;begin(j);await Promise.race([Promise.all([want(L(j)),want(R(j))]),new Promise(r=>setTimeout(r,350))]);if(!ctx||dead)return false;return run(ctx.goal,ms,io)}

  /* ---- zoom et déplacement ---- */
  function bound(){ /* le livre ne sort jamais de l'écran */
    const p=opts.pads(),B=Z.z,X=Z.x,Y=Z.y;Z.z=1;Z.x=Z.y=0;const a=toPx(-(W+.012),-.012,0),b=toPx(W+.012,-.012,0),t=toPx(0,1.02,.03);Z.z=B;Z.x=X;Z.y=Y;
    const ax=(lo,hi,c,m,M,v)=>{const u=m-c-(lo-c)*G.z,w=M-c-(hi-c)*G.z;return u>=w?cl(v,w,u):(u+w)/2};
    if(G.z<=1.001){G.z=1;G.x=G.y=0;return}
    G.x=ax(a[0],b[0],vw/2,p.x,vw-p.x,G.x);G.y=ax(t[1],a[1],vh/2,p.t,vh-p.b,G.y);
  }
  function zoom(z,x=vw/2,y=vh/2){
    if(o<1||dead)return;z=cl(z,1,4);const f=z/G.z;G.x=(x-vw/2)-((x-vw/2)-G.x)*f;G.y=(y-vh/2)-((y-vh/2)-G.y)*f;G.z=z;bound();opts.onZoom?.(G.z);sharpen();kick();
  }
  const panBy=(dx,dy)=>{G.x+=dx;G.y+=dy;bound();kick()};
  cv.addEventListener('dblclick',e=>{const [x,y]=local(e);zoom(G.z>1.05?1:2,x,y)});

  /* ---- souris : maintenir et tirer ---- */
  const local=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  const at=(p,ug,gv,c)=>{const r=row(p,gv,gv,TH-thick(c.a),thick(c.b)),q=r[Math.round(ug*NU)];return toPx(q[0],q[1],q[2])[0]};
  function hit(x,y){ /* position sur la page : u depuis la reliure, v depuis le bas */
    const [a,yb]=toPx(0,0,.02),[,yt]=toPx(0,1,.02);let lo=0,hi=1;const v=cl((yb-y)/(yb-yt));
    const c=toPx(0,v,.02)[0],w=Math.abs(toPx(W,v,.02)[0]-c),u=(x-c)/w;return{u,v,in:Math.abs(u)<=1.04&&y>yt-10&&y<yb+14};
  }
  const edge=h=>h.in&&Math.abs(h.u)>.86; /* zoomé, seul le bord tourne la page */
  cv.addEventListener('pointerdown',e=>{
    if(e.button>0)return;if(opts.onDown?.())return;
    const [x,y]=local(e),h=hit(x,y);
    if(G.z>1.01&&!edge(h)){pan={id:e.pointerId,x,y};cv.setPointerCapture(e.pointerId);cv.classList.add('grab');return}
    if(!free()||!h.in)return;
    const fwd=h.u*s>0,j=k+(fwd?1:-1);if(j<0||j>K||fwd&&!valid(L(j)))return;
    const c=begin(j);c.gv=h.v;const ug=cl(Math.abs(h.u),.6,1);
    drag={id:e.pointerId,x0:x,x,t:performance.now(),v:0,ug,fwd,moved:0,off:at(fwd?0:1,ug,h.v,c)-x};
    cv.setPointerCapture(e.pointerId);cv.classList.add('grab');c.tp=fwd?.07:.93;kick();
  });
  cv.addEventListener('pointermove',e=>{
    const [x,y]=local(e);
    if(pan){panBy(x-pan.x,y-pan.y);pan.x=x;pan.y=y;return}
    if(!drag){if(G.z>1.01){cv.classList.add('can');return}if(free()){const h=hit(x,y),f=h.u*s>0,j=k+(f?1:-1);cv.classList.toggle('can',h.in&&j>=0&&j<=K&&(!f||valid(L(j))))}return}
    if(!ctx||ctx.auto)return;
    const now=performance.now(),dt=Math.max(1,now-drag.t);drag.v=drag.v*.6+(x-drag.x)/dt*.4;drag.x=x;drag.t=now;drag.moved=Math.max(drag.moved,Math.abs(x-drag.x0));
    if(drag.moved<4)return;
    const g=p=>(at(p,drag.ug,ctx.gv,ctx)-drag.off*(drag.fwd?1-p:p)-x)*s;let a=0,b=1;
    for(let i=0;i<14;i++){const m=(a+b)/2;if(g(m)>0)a=m;else b=m}
    ctx.tp=drag.fwd?Math.max(.05,a):Math.min(.95,a);
  });
  const up=e=>{
    if(pan){pan=null;cv.classList.remove('grab');return}
    const d=drag;if(!d)return;drag=null;cv.classList.remove('grab');if(!ctx||ctx.auto)return;
    if(e.type!=='pointercancel'&&d.moved<4)opts.onHint?.();
    const v=performance.now()-d.t>90?0:-d.v*s*(d.fwd?1:-1),q=d.fwd?ctx.p:1-ctx.p,ok=e.type!=='pointercancel'&&d.moved>=4&&(v>.5&&q>.06||q>.46&&v>-.4);
    const to=ok?ctx.goal:1-ctx.goal,c=ctx;c.ok=r=>{if(r)opts.onUser?.()};
    const ms=Math.max(220,620*Math.abs(to-c.p)),f=c.ok;run(to,ms,t=>1-Math.pow(1-t,2.4)).then(f);
  };
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!dead)opts.onLost?.()});

  function resize(){
    vw=host.clientWidth||1;vh=host.clientHeight||1;dpr=Math.min(devicePixelRatio||1,2);cv.width=Math.round(vw*dpr);cv.height=Math.round(vh*dpr);cv.style.width=vw+'px';cv.style.height=vh+'px';
    fO=fit(TILT,W+.02,0,1);fC=fit(0,W/2+.02,0,.86);setCam();bound();sharpen();kick();
  }
  makeWood();resize();
  const ready=Promise.all([want(L(k)),want(R(k)),opts.cover().then(c=>{if(!dead&&c)coverT=upload(c)}).catch(()=>{})]);
  return{
    ready,go,resize,canvas:cv,
    turn:d=>go(k+d),
    goPage:n=>go(Math.floor(n/2),700),
    spread:()=>k,zoom,panBy,get z(){return G.z},
    setTheme(d,l){dark=d;if(l!==lite){lite=l;makeWood()}kick()},
    closedRect(){const q=o;o=0;setCam();const z=TH+.03,a=toPx(0,1.011,z),b=toPx(s*(W+.011),-.011,z);o=q;setCam();const r=cv.getBoundingClientRect();return{left:r.left+Math.min(a[0],b[0]),top:r.top+a[1],width:Math.abs(b[0]-a[0]),height:b[1]-a[1]}},
    show(open){hidden=false;o=open?1:0;kick();if(open)prefetch()},
    open:(ms=1650)=>new Promise(ok=>{hidden=false;intro={from:0,to:1,t0:performance.now(),ms,done(){o=1;prefetch();ok()}};kick()}),
    close:(ms=850)=>new Promise(ok=>{if(ctx)ctx=null;drag=pan=null;Object.assign(G,{z:1,x:0,y:0});if(o<1&&!intro)return ok();intro={from:o,to:0,t0:performance.now(),ms,done(){o=0;ok()}};kick()}),
    destroy(){dead=true;clearTimeout(sharpT);cancelAnimationFrame(raf);tex.clear();cv.remove();gl.getExtension('WEBGL_lose_context')?.loseContext()},
    get p(){return ctx?ctx.p:null}
  };
}
