// Terre satellite + ciel étoilé, même projection orthographique que d3.geoOrthographic.
// Repris de monde/site/index.html (à garder pareil, sauf les tuiles, qui n'existent qu'ici). Les images sont dans monde/site/.
const IMAGES='./', SOLEIL=[.34,.56,.755];
const FRAG=`#version 300 es
precision highp float;
uniform vec2 c,rot;uniform float r,px,nuages;uniform vec3 sol,ok;uniform sampler2D jour,nuit,cl;out vec4 o;
const float PI=3.14159265;
vec4 lire(sampler2D t,vec2 p,vec2 dx,vec2 dy){return textureGrad(t,p,dx,dy);}
void main(){
  vec2 p=(gl_FragCoord.xy-c)/r;float d=length(p);
  vec2 q=d>.9995?p*.9995/d:p;float h=sqrt(max(0.,1.-dot(q,q)));vec3 n=vec3(q,h);
  float la0=-rot.y,lo0=-rot.x;
  float la=asin(clamp(h*sin(la0)+q.y*cos(la0),-1.,1.)),lo=lo0+atan(q.x,h*cos(la0)-q.y*sin(la0));
  vec2 uv=vec2(lo/(2.*PI)+.5,.5-la/PI),dx=dFdx(uv),dy=dFdy(uv);dx.x-=round(dx.x);dy.x-=round(dy.x);
  float l=dot(n,sol),j=smoothstep(-.12,.5,l);
  vec3 col=lire(jour,uv,dx,dy).rgb;
  float mer=smoothstep(.0,.12,col.b-col.r*1.15);
  col=pow(col,vec3(.86))*1.12;
  col+=mer*vec3(1.,.9,.72)*pow(max(dot(reflect(-sol,n),vec3(0,0,1)),0.),28.)*.38;
  float k=lire(cl,uv,dx,dy).r*nuages*ok.z;
  vec3 clair=mix(col,vec3(1.),k*.8)*(.07+1.02*j);
  vec3 lum=lire(nuit,uv,dx,dy).rgb;
  clair+=pow(lum,vec3(1.5))*vec3(1.5,1.2,.8)*(1.-smoothstep(-.1,.22,l))*ok.y*(1.-k*.6);
  float bord=pow(1.-h,3.2);
  clair=mix(clair,vec3(.36,.63,1.),bord*.75*smoothstep(-.35,.5,l));
  float dedans=smoothstep(1.+px,1.-px,d);
  // atmosphère : fin halo bleu, plus fort côté soleil
  float cote=smoothstep(-.55,.9,dot(p/max(d,.001),normalize(sol.xy)));
  float halo=exp(-max(d-1.,0.)*26.)*(.12+.75*cote);
  vec3 air=vec3(.3,.58,1.)*halo;
  o=vec4(mix(air,clair*ok.x,dedans),mix(halo*.6,1.,dedans));
}`;
// Images satellite fines (Esri), posées sur la sphère quand on zoome : tuile (n,X,Y) en Web Mercator
const TUILES='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/',NMAX=14;
const FRAG_T=`#version 300 es
precision highp float;uniform vec2 c;uniform float r,a,gam;uniform vec3 sol;uniform sampler2D im;in vec3 v;out vec4 o;
void main(){if(v.z<0.)discard;vec2 q=(gl_FragCoord.xy-c)/r;float h=sqrt(max(0.,1.-dot(q,q))),l=dot(vec3(q,h),sol),j=smoothstep(-.12,.5,l);
  vec3 k=pow(texture(im,v.xy).rgb,vec3(gam))*1.06*(.07+1.02*j);k=mix(k,vec3(.36,.63,1.),pow(1.-h,3.2)*.75*smoothstep(-.35,.5,l));o=vec4(k*a,a);}`;
function creerTuiles(gl,pret){
  const P=gl.createProgram();for(const [t,c] of [[gl.VERTEX_SHADER,`#version 300 es
in vec2 p;in vec3 u;uniform vec2 dim;out vec3 v;void main(){v=u;gl_Position=vec4(p/dim*2.-1.,0,1);}`],[gl.FRAGMENT_SHADER,FRAG_T]]){const s=gl.createShader(t);gl.shaderSource(s,c);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(s));gl.attachShader(P,s)}
  gl.linkProgram(P);const U={};for(const n of ['c','r','a','gam','sol','im','dim'])U[n]=gl.getUniformLocation(P,n);
  const vao=gl.createVertexArray(),pts=gl.createBuffer(),ordre={},cache=new Map();let encours=0;
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,pts);
  for(const [n,k,o] of [['p',2,0],['u',3,8]]){const i=gl.getAttribLocation(P,n);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,k,gl.FLOAT,false,20,o)}
  gl.bindVertexArray(null);
  const indices=g=>ordre[g]||=(()=>{const t=[];for(let j=0;j<g;j++)for(let i=0;i<g;i++){const a=j*(g+1)+i,b=a+g+1;t.push(a,b,a+1,a+1,b,b+1)}const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(t),gl.STATIC_DRAW);return {e,n:t.length}})();
  const lon=(X,n)=>X/2**n*2*Math.PI-Math.PI,lat=(Y,n)=>Math.atan(Math.sinh(Math.PI*(1-2*Y/2**n))),cle=(n,X,Y)=>n+'/'+Y+'/'+X;
  function charger(k){encours++;const q={t:0,vu:performance.now()};cache.set(k,q);const im=new Image();im.crossOrigin='anonymous';
    im.onload=()=>{encours--;q.tex=gl.createTexture();gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,q.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      q.t=performance.now();pret()};
    im.onerror=()=>{encours--;q.rate=performance.now();pret()};im.src=TUILES+k}
  // renvoie true s'il faut redessiner (fondu en cours)
  return (L,H,d,cx,cy,r,rot,force)=>{
    const la0=-rot[1]*Math.PI/180,lo0=-rot[0]*Math.PI/180,s0=Math.sin(la0),c0=Math.cos(la0),now=performance.now();
    const xy=(lo,la)=>{const c=Math.cos(la),s=Math.sin(la),k=Math.cos(lo-lo0);return [cx+r*c*Math.sin(lo-lo0),cy-r*(c0*s-s0*c*k),s0*s+c0*c*k]};
    const veut=[];(function voir(n,X,Y){
      const lo=lon(X+.5,n),la=lat(Y+.5,n),larg=2*Math.PI/2**n*Math.cos(Math.min(Math.abs(lat(Y,n)),Math.abs(lat(Y+1,n)))),ray=larg*.75,[a,b,h]=xy(lo,la);
      if(n>2){if(h<0&&Math.acos(Math.max(-1,h))>Math.PI/2+ray)return;const m=r*ray;if(n>3&&(a+m<0||a-m>L||b+m<0||b-m>H))return}
      if(n<3||n<NMAX&&r*larg*Math.min(1,Math.max(.3,h+ray))*Math.min(d,1.5)>380){for(let i=0;i<4;i++)voir(n+1,2*X+(i&1),2*Y+(i>>1));return}
      veut.push({n,X,Y,k:cle(n,X,Y),e:Math.hypot(a-cx,b-cy)})})(0,0,0);
    const dessin=new Map(),manque=[];let anime=false;
    for(const w of veut){let q=cache.get(w.k);if(q?.rate&&now-q.rate>3e4){cache.delete(w.k);q=null}
      if(!q)manque.push(w);else q.vu=now;
      const f=q?.t?Math.min(1,(now-q.t)/250):0;if(f<1&&q?.t)anime=true;
      if(f)dessin.set(w.k,{...w,q,f});
      if(f<1){let {n,X,Y}=w,trouve=false;while(n>3){n--;X>>=1;Y>>=1;const k=cle(n,X,Y),p=cache.get(k);if(p?.t){p.vu=now;if(!dessin.has(k))dessin.set(k,{n,X,Y,k,q:p,f:1});trouve=true;break}}
        if(!trouve&&w.n>5){const m=w.n-3,X=w.X>>3,Y=w.Y>>3,k=cle(m,X,Y);if(!cache.has(k)&&!manque.some(v=>v.k===k))manque.push({k,e:-1})}}}
    manque.sort((a,b)=>a.e-b.e);for(const w of manque){if(encours>=12)break;charger(w.k)}
    if(cache.size>260)for(const [k,q] of [...cache].filter(([,q])=>q.t&&q.vu<now).sort((a,b)=>a[1].vu-b[1].vu).slice(0,cache.size-220)){gl.deleteTexture(q.tex);cache.delete(k)}
    if(!dessin.size)return anime;
    gl.useProgram(P);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,pts);gl.activeTexture(gl.TEXTURE3);gl.uniform1i(U.im,3);
    gl.uniform2f(U.c,cx*d,(H-cy)*d);gl.uniform1f(U.r,r*d);gl.uniform1f(U.gam,1.5-.6*Math.min(1,Math.max(0,Math.log2(r/1000)/4)));   // vues de loin, ces images sont trop pâles
    gl.uniform2f(U.dim,L,H);gl.uniform3fv(U.sol,SOLEIL);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    for(const w of [...dessin.values()].sort((a,b)=>a.n-b.n)){const g=w.n<5?16:w.n<8?8:w.n<11?4:2,v=new Float32Array((g+1)*(g+1)*5);let o=0;
      for(let j=0;j<=g;j++){const la=lat(w.Y+j/g,w.n);for(let i=0;i<=g;i++){const p=xy(lon(w.X+i/g,w.n),la);v[o++]=p[0];v[o++]=H-p[1];v[o++]=i/g;v[o++]=j/g;v[o++]=p[2]}}
      const t=indices(g);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,t.e);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);gl.bindTexture(gl.TEXTURE_2D,w.q.tex);gl.uniform1f(U.a,w.f*force);gl.drawElements(gl.TRIANGLES,t.n,gl.UNSIGNED_SHORT,0)}
    gl.disable(gl.BLEND);gl.bindVertexArray(null);return anime};
}
function creerTerre(toile,ciel,pret){
const T=toile,gl=T.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false}),prets=[0,0,0];let u=null,P0=null,tuiles=null;
if(gl){
  const P=gl.createProgram(),sh=(t,c)=>{const s=gl.createShader(t);gl.shaderSource(s,c);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(s));gl.attachShader(P,s)};
  sh(gl.VERTEX_SHADER,`#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}`);sh(gl.FRAGMENT_SHADER,FRAG);gl.linkProgram(P);
  if(gl.getProgramParameter(P,gl.LINK_STATUS)){gl.useProgram(P0=P);tuiles=creerTuiles(gl,pret);u=n=>gl.getUniformLocation(P,n);
    const lieux={};for(const n of ['c','rot','r','px','nuages','sol','ok'])lieux[n]=u(n);
    ['jour','nuit','cl'].forEach((n,i)=>gl.uniform1i(u(n),i));gl.uniform3fv(lieux.sol,SOLEIL);u=lieux;
    ['terre','nuit','nuages'].forEach((n,i)=>{const im=new Image();im.onload=()=>{
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      const a=gl.getExtension('EXT_texture_filter_anisotropic');if(a)gl.texParameterf(gl.TEXTURE_2D,a.TEXTURE_MAX_ANISOTROPY_EXT,8);
      prets[i]=1;pret()};im.src=IMAGES+n+'.jpg'})}
}
return {
 taille(L,H,d,cx,cy,R0){if(gl){T.width=L*d;T.height=H*d;gl.viewport(0,0,T.width,T.height)}peindreCiel(ciel,L,H,d,cx,cy,R0)},
 // false tant que l'image n'est pas là, ou sans WebGL2
 rendre(L,cx,cy,r,rot,nuages){
  if(!gl||!u||!prets[0])return false; const d=T.width/L;gl.useProgram(P0);
  gl.uniform2f(u.c,cx*d,T.height-cy*d);gl.uniform1f(u.r,r*d);gl.uniform1f(u.px,1/(r*d));gl.uniform2f(u.rot,rot[0]*Math.PI/180,rot[1]*Math.PI/180);
  gl.uniform1f(u.nuages,nuages);gl.uniform3fv(u.ok,prets);gl.drawArrays(gl.TRIANGLES,0,3);return true},
 // par-dessus : les images fines, force = opacité ; true s'il faut redessiner
 detail(L,H,cx,cy,r,rot,force){return !!tuiles&&!!prets[0]&&force>0&&tuiles(L,H,T.width/L,cx,cy,r,rot,force)}
};
}
function peindreCiel(K,L,H,d,cx,cy,R0){
  const k=K.getContext('2d');K.width=L*d;K.height=H*d;k.setTransform(d,0,0,d,0,0);
  let g=7;const h=()=>(g=(g*16807)%2147483647)/2147483647;
  for(let i=0,n=L*H/1500;i<n;i++){const m=Math.pow(h(),7),t=h();k.globalAlpha=.16+.35*h()+.45*m;k.fillStyle=t<.14?'#FFD9B0':t<.34?'#BFD4FF':'#FFF';k.beginPath();k.arc(h()*L,h()*H,.35+1.15*m,0,7);k.fill()}
  // soleil, à demi caché derrière la Terre
  const n=Math.hypot(SOLEIL[0],SOLEIL[1]),sx=cx+R0*1.03*SOLEIL[0]/n,sy=cy-R0*1.03*SOLEIL[1]/n;
  k.globalAlpha=1;k.globalCompositeOperation='lighter';
  for(const [q,a] of [[1.5,[[0,'rgba(255,190,110,.30)'],[.25,'rgba(255,160,90,.10)'],[1,'rgba(0,0,0,0)']]],[.42,[[0,'rgba(255,240,210,1)'],[.16,'rgba(255,225,170,.75)'],[.5,'rgba(255,180,100,.18)'],[1,'rgba(0,0,0,0)']]],[.13,[[0,'#FFF'],[.45,'#FFF'],[1,'rgba(255,255,255,0)']]]]){
    const e=k.createRadialGradient(sx,sy,0,sx,sy,R0*q);for(const [t,c] of a)e.addColorStop(t,c);k.fillStyle=e;k.fillRect(sx-R0*q,sy-R0*q,2*R0*q,2*R0*q)}
  k.globalCompositeOperation='source-over';
}
