const A=require('./anatomy.js');const fs=require('fs');
const SDF=A.raw,hide=A.raw.hide;const {cone,ell,smin,smax,clamp}=A;const Q=+process.env.Q||1;
function nets(f,lo,hi,h){ // naive surface nets with block culling
 const n=lo.map((l,i)=>Math.ceil((hi[i]-l)/h)+1),[X,Y,Z]=n,B=6,F=new Float32Array(X*Y*Z).fill(9);
 const id=(i,j,k)=>i+X*(j+Y*k);
 for(let k0=0;k0<Z;k0+=B)for(let j0=0;j0<Y;j0+=B)for(let i0=0;i0<X;i0+=B){
  const c=(B/2)*h,v=f(lo[0]+i0*h+c,lo[1]+j0*h+c,lo[2]+k0*h+c);
  const skip=Math.abs(v)>B*h*2.2;
  for(let k=k0;k<Math.min(k0+B,Z);k++)for(let j=j0;j<Math.min(j0+B,Y);j++)for(let i=i0;i<Math.min(i0+B,X);i++)F[id(i,j,k)]=skip?v:f(lo[0]+i*h,lo[1]+j*h,lo[2]+k*h);}
 const vid=new Int32Array(X*Y*Z).fill(-1),P=[],I=[];
 const C=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
 for(let k=0;k<Z-1;k++)for(let j=0;j<Y-1;j++)for(let i=0;i<X-1;i++){
  const v=C.map(c=>F[id(i+c[0],j+c[1],k+c[2])]);let s=0;for(const q of v)s+=q<0;if(!s||s===8)continue;
  let x=0,y=0,z=0,m=0;for(const[a,b]of E)if((v[a]<0)!==(v[b]<0)){const t=v[a]/(v[a]-v[b]);x+=C[a][0]+(C[b][0]-C[a][0])*t;y+=C[a][1]+(C[b][1]-C[a][1])*t;z+=C[a][2]+(C[b][2]-C[a][2])*t;m++;}
  vid[id(i,j,k)]=P.length/3;P.push(lo[0]+(i+x/m)*h,lo[1]+(j+y/m)*h,lo[2]+(k+z/m)*h);}
 const quad=(a,b,c,d,fl)=>fl?I.push(a,c,b,a,d,c):I.push(a,b,c,a,c,d);
 for(let k=1;k<Z-1;k++)for(let j=1;j<Y-1;j++)for(let i=1;i<X-1;i++){const a=F[id(i,j,k)]<0;
  if(a!==(F[id(i+1,j,k)]<0))quad(vid[id(i,j-1,k-1)],vid[id(i,j,k-1)],vid[id(i,j,k)],vid[id(i,j-1,k)],!a);
  if(a!==(F[id(i,j+1,k)]<0))quad(vid[id(i-1,j,k-1)],vid[id(i-1,j,k)],vid[id(i,j,k)],vid[id(i,j,k-1)],!a);
  if(a!==(F[id(i,j,k+1)]<0))quad(vid[id(i-1,j-1,k)],vid[id(i,j-1,k)],vid[id(i,j,k)],vid[id(i-1,j,k)],!a);}
 return{P:new Float32Array(P),I:new Uint32Array(I)};}
function normals(f,P,e=.35){const N=new Float32Array(P.length);for(let i=0;i<P.length;i+=3){const[x,y,z]=[P[i],P[i+1],P[i+2]];let a=f(x+e,y,z)-f(x-e,y,z),b=f(x,y+e,z)-f(x,y-e,z),c=f(x,y,z+e)-f(x,y,z-e);const l=Math.hypot(a,b,c)||1;N[i]=a/l;N[i+1]=b/l;N[i+2]=c/l;}return N;}
// ears (hide) and antlers
const earLocal=(x,y,z,s)=>{const a=z*s,b=[73.2,124.2,5.4],u=[-.36,.52,.775],w0=[.80,.58,-.02]; // u length, w cup axis (opening forward)
 const ul=Math.hypot(...u),U=u.map(v=>v/ul);let dt=w0[0]*U[0]+w0[1]*U[1]+w0[2]*U[2],W=w0.map((v,i)=>v-dt*U[i]);const wl=Math.hypot(...W);W=W.map(v=>v/wl);
 const V=[U[1]*W[2]-U[2]*W[1],U[2]*W[0]-U[0]*W[2],U[0]*W[1]-U[1]*W[0]],p=[x-b[0],y-b[1],a-b[2]];const dot=q=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];return[dot(U),dot(V),dot(W)]};
const earOne=(x,y,z,s)=>{let[u,v,w]=earLocal(x,y,z,s);const t=clamp(u/17.5,0,1),half=Math.max(.5,4.5*Math.pow(Math.sin(Math.PI*Math.pow(t*.93+.07,.72)),.8));
 const c=.13*(1-t*.65)*v*v-1.4*Math.sin(Math.PI*t)*.4; // curl toward the opening
 const d2=Math.max(Math.abs(v)-half,-u-1.5,u-17.3);let d=smax(d2,Math.abs(w-c)-.42,.6);return smin(d,cone(x,y,z*s,[74,121.5,4],[73,125.2,6],2.3,1.7),1.5)};
const ears=(x,y,z)=>earOne(x,y,z,z>0?1:-1);
const beam=[[76,126.6,3.5,2.15],[74.2,130,5.4,2],[71.8,136,10,1.75],[72.2,142,15,1.6],[76,147,18.4,1.5],[82.5,149.8,19.4,1.3],[90,151,17.6,1.05],[95.5,151.6,13.6,.6],[96.5,151.8,12,.35]];
const tines=[[[75,129.6,5.2,1.15],[78.5,133.5,5.6,.9],[79.6,139,6.6,.35]],[[71.9,139,12.4,1.3],[69.6,146,13.6,1.1],[69.4,154,14.2,.85],[71.6,162,13.6,.3]],[[76,147,18.4,1.2],[76.2,155,18.2,1],[77.6,162,17,.75],[80,168.5,15.4,.3]],[[84,150.2,19.2,1],[85.4,156,18.8,.75],[87.4,161.5,17.6,.3]]];
const smoothChain=pts=>{const o=[];for(let i=0;i<pts.length-1;i++){const p0=pts[Math.max(i-1,0)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(i+2,pts.length-1)];for(let k=0;k<4;k++){const t=k/4;o.push(p1.map((_,j)=>.5*(2*p1[j]+(p2[j]-p0[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(3*p1[j]-p0[j]-3*p2[j]+p3[j])*t*t*t)))}}o.push(pts.at(-1));return o};
const BE=smoothChain(beam),TI=tines.map(smoothChain);
const antler=(x,y,z)=>{const a=Math.abs(z);const n=.09*Math.sin(x*3.1+Math.sin(y*1.7)*2)*Math.sin(a*3.7+y*.9)+(y<131?.18*Math.sin(x*4)*Math.sin(y*4+a*4):0);
 const ch=p=>{let d=1e9;for(let i=0;i<p.length-1;i++){const v=cone(x,y,a,p[i],p[i+1],p[i][3],p[i+1][3]);if(v<d)d=v}return d};
 let d=ch(BE);for(const t of TI)d=smin(d,ch(t),1.1);d=smin(d,ell(x,y,a,[75.6,127.8,3.8],[2.7,.75,2.6],-.1),.5);return d+n};
// coat colour
const fr=v=>v-Math.floor(v),h3=(x,y,z)=>fr(Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453);
const ns=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let u=x-i,v=y-j,w=z-k;u*=u*(3-2*u);v*=v*(3-2*v);w*=w*(3-2*w);const L=(a,b,t)=>a+(b-a)*t;
 return L(L(L(h3(i,j,k),h3(i+1,j,k),u),L(h3(i,j+1,k),h3(i+1,j+1,k),u),v),L(L(h3(i,j,k+1),h3(i+1,j,k+1),u),L(h3(i,j+1,k+1),h3(i+1,j+1,k+1),u),v),w)};
const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const COAT=[124,101,78],DARK=[84,67,52],PALE=[158,135,108],WHITE=[232,224,210],BLACK=[34,29,27],TAN=[142,113,82];
function color(x,y,z,n,ear){const a=Math.abs(z),w=(ns(x*.12,y*.12,z*.12)-.5)*.8;
 if(ear){const[u,v,wq]=earLocal(x,y,z,z>0?1:-1);const inner=ss(.1,.6,n[0]*.8+n[1]*.5);let c=mix([138,112,86],[206,190,172],inner*(1-ss(3.1,4.4,Math.abs(v))*.8));return mix(c,DARK,ss(13.5,17,u)*.8)}
 let c=mix(COAT,DARK,ss(.45,.95,n[1])*ss(80,92,y)*.75);            // darker along the back
 c=mix(c,PALE,ss(74,58,y+w*10)*.45*ss(-62,-40,x));
 if(x<57&&y>40&&y<70){const b=ss(-.35,-.8,n[1])*ss(38,28,x);c=mix(c,WHITE,b*.95);c=mix(c,WHITE,ss(9.2,6.8,a)*ss(60,54,y)*.85*(x<38?1:0));}
 if(y<62){const inner=ss(.1,.75,-n[2]*Math.sign(z));c=mix(c,TAN,ss(58,44,y)*.8);c=mix(c,WHITE,inner*.75*ss(16,34,y));c=mix(c,DARK,ss(.3,.9,x>0?n[0]:n[0])*.35*ss(50,34,y)*ss(8,14,y));}
 if(x<-46&&y<47&&y>31)c=mix(c,[70,44,28],ss(3.2,1.2,Math.hypot(x+54.5+(z>0?2.6:-3.2),(y-39)*.55))*ss(.0,.6,-n[2]*Math.sign(z)+.3)); // tarsal gland
 if(y<4.6)c=mix(c,BLACK,ss(4.6,3.5,y));if(y>5.2&&y<8.6&&(x<30?1:0)&&x>0&&n[0]<-.2)c=mix(c,BLACK,.7);
 if(x<-55&&y>64){const t=ss(.15,.6,-n[0]-.1);if(x<-62&&y<86){const e=ss(2.6,3.9,a);c=mix(mix(DARK,COAT,.4),WHITE,Math.max(e*.9,ss(.1,.7,n[0])));}
  else c=mix(c,WHITE,ss(6.2,3.6,a)*ss(85,77,y)*t);}
 if(x>38&&y>72){ // neck and head
  const q=x-40,under=(x*.55+(-y)*.45); c=mix(c,[112,94,78],.35);
  if(y>94||x>60){
   const thr=ss(.1,.6,(n[0]*.62-n[1]*.78));
   if(y<113&&x<79)c=mix(c,WHITE,ss(97,105,y)*ss(.0,.75,n[0]*.62-n[1]*.78)*ss(6.8,2.8,a)*.95);                                         // throat patch
   if(x>70){const H=ss(70,79,x);c=mix(c,[126,100,76],.6*H);c=mix(c,[92,70,54],ss(119,123,y)*ss(88,80,x)*.6*H);
    const ey=Math.hypot(x-84.2,(y-118.9)*1.1);if(a>2.6)c=mix(c,WHITE,ss(3.3,2.5,ey)*.6);if(a>3)c=mix(c,BLACK,ss(2.25,1.85,ey));
    c=mix(c,WHITE,ss(-.25,-.7,n[1])*.92);
    const m=(x-84)*.90-(y-117)*.44;                                                                         // distance along the muzzle
    c=mix(c,WHITE,ss(10.6,11.8,m)*ss(14.4,13.6,m)*.85);c=mix(c,[70,54,44],ss(4,10,m)*ss(12,10,m)*ss(.2,.8,n[1])*.6);
    c=mix(c,BLACK,ss(14,15,m)*ss(-.75,-.35,n[1]));
    if(Math.hypot(x-101.8,y-110.1)<1.3&&a>.8&&a<2.3)c=[14,12,12];}
  }else c=mix(c,PALE,ss(.2,.8,n[0])*.35);
 }
 const g=1+w*.22+(ns(x*.7,y*.7,z*.7)-.5)*.12;return c.map(v=>clamp(v*g,0,255));}
(async()=>{const {MeshoptSimplifier:S}=await import('meshoptimizer');await S.ready;const out={};
const add=(name,fs_,tri,col)=>{ // fs_: [[f,lo,hi,h]]
 let P=[],I=[],N=[],C=[];for(const[f,lo,hi,h,ear]of fs_){const m=nets(f,lo,hi,h*(name==='hide'?Q:Q));const nn=normals(f,m.P,ear?.25:.35),o=P.length/3;
  for(let i=0;i<m.P.length;i++){P.push(m.P[i]);N.push(nn[i])}for(const q of m.I)I.push(q+o);for(let i=0;i<m.P.length;i+=3){const X=m.P[i];P[o*3+i]=A.unwarp(X);if(X<12){let a=N[o*3+i]/.86,b2=N[o*3+i+1],c2=N[o*3+i+2],l=Math.hypot(a,b2,c2);N[o*3+i]=a/l;N[o*3+i+1]=b2/l;N[o*3+i+2]=c2/l}}
  if(col)for(let i=0;i<m.P.length;i+=3)C.push(...color(m.P[i],m.P[i+1],m.P[i+2],[nn[i],nn[i+1],nn[i+2]],ear).map(Math.round));}
 P=new Float32Array(P);I=new Uint32Array(I);const raw=I.length/3;
 if(raw>tri){const at=col?new Float32Array(C).map(v=>v/255):null;
  I=(at?S.simplifyWithAttributes(I,P,3,at,3,[.35,.35,.35],null,tri*3,.02):S.simplify(I,P,3,tri*3,.02))[0];}
 const map=new Int32Array(P.length/3).fill(-1);let n=0;for(const q of I)if(map[q]<0)map[q]=n++;
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<P.length;i++){lo[i%3]=Math.min(lo[i%3],P[i]);hi[i%3]=Math.max(hi[i%3],P[i])}
 const p=new Uint16Array(n*3),nn=new Int8Array(n*3),cc=col?new Uint8Array(n*3):null;map.forEach((m,i)=>{if(m<0)return;for(let k=0;k<3;k++){p[m*3+k]=Math.round((P[i*3+k]-lo[k])/(hi[k]-lo[k])*65535);nn[m*3+k]=Math.round(N[i*3+k]*127);if(cc)cc[m*3+k]=C[i*3+k]}});
 const ix=n<65536?Uint16Array.from(I,q=>map[q]):Uint32Array.from(I,q=>map[q]);const b=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
 out[name]={lo,hi,wide:n>=65536,p:b(p),n:b(nn),i:b(ix),...(cc?{c:b(cc)}:{})};console.log(name,raw,'->',I.length/3,'tri',n,'v')};
const box=(l,h)=>[l,h];console.time('t');
add('hide',[[hide,[-76,-1,-22],[106,131,22],.55],[ears,[58,117,-25],[82,140,25],.3,1]],62000,1);
add('antler',[[antler,[64,125,-23],[100,171,23],.36]],9000);
add('lungR',[[SDF.lungR,[-20,48,-1],[50,92,18],.6]],4500);add('lungL',[[SDF.lungL,[-20,48,-18],[50,92,1],.6]],4500);
add('heart',[[(x,y,z)=>SDF.heart(x,y,z)+.12*Math.sin(x*1.3+y)*Math.sin(z*1.5),[16,50,-8],[38,75,8],.4]],3000);
add('liver',[[SDF.liver,[-14,48,-14],[22,86,18],.5]],3500);
add('rumen',[[(x,y,z)=>SDF.rumen(x,y,z)-.5*Math.exp(-Math.pow((y-62-x*.05)/1.6,2))*-1,[-40,48,-20],[18,88,12],.6]],4000);
add('intestines',[[(x,y,z)=>{const d=SDF.intestines(x,y,z);const u=x*.62+1.3*Math.sin(y*.3),v=y*.62+1.3*Math.sin(z*.33+x*.2),w=z*.62+1.1*Math.sin(x*.27);const g=Math.sin(u)*Math.cos(v)+Math.sin(v)*Math.cos(w)+Math.sin(w)*Math.cos(u);return d+1-1.5*Math.pow(Math.min(1,Math.abs(g)),.55)},[-50,46,-18],[18,84,20],.5]],9000);
add('kidneys',[[SDF.kidneys,[-32,78,-9],[-10,90,9],.35]],1200);
add('vessels',[[SDF.vessels,[-44,64,-7],[45,90,7],.4]],4500);
add('neckVessels',[[SDF.neckVessels,[36,66,-5],[78,118,5],.35]],3000);
add('trachea',[[(x,y,z)=>SDF.trachea(x,y,z)+.13*Math.sin((x*.6+y)*3.2),[22,66,-4],[80,118,4],.35]],3500);
add('femoral',[[SDF.femoral,[-54,48,-11],[-36,90,11],.3]],2500);
add('brain',[[SDF.brain,[68,116,-5],[82,126,5],.4]],800);
const vert=(x,y,z)=>{let d=SDF.spine(x,y,z);d+=.0;return d};
const spp=[];{const sp=A.spinePts;let L=0,acc=[];for(let i=0;i<sp.length-1;i++){const l=Math.hypot(sp[i+1][0]-sp[i][0],sp[i+1][1]-sp[i][1]);acc.push([L,l]);L+=l}
 for(let s=1.5;s<L;s+=4.1){const i=acc.findIndex(a=>s<=a[0]+a[1]),t=(s-acc[i][0])/acc[i][1],x=sp[i][0]+(sp[i+1][0]-sp[i][0])*t,y=sp[i][1]+(sp[i+1][1]-sp[i][1])*t;
  let tx=sp[i+1][0]-sp[i][0],ty=sp[i+1][1]-sp[i][1];const q=Math.hypot(tx,ty);tx/=q;ty/=q;
  let h=x>-60&&x<46?A.torsoT.get(x,0)-y-3.2:x<=-60?2.4:2.6;h=clamp(h,1.6,13.5);const back=x>14&&x<46?-.42:x<=14?.1:-.2;
  spp.push([x,y,tx,ty,h,back])}}
const spineMesh=(x,y,z)=>{let d=9;const a=Math.abs(z);for(const[sx,sy,tx,ty,h,bk]of spp){const u=(x-sx)*tx+(y-sy)*ty,v=-(x-sx)*ty+(y-sy)*tx;if(Math.abs(u)>9&&h<9||Math.abs(u)>12)continue;
  let e=smax(Math.hypot(v,z)-1.75,Math.abs(u)-1.65,.8);const px=u-bk*v;const plate=smax(smax(Math.abs(px)-(1.35-.03*v),a-.42,.4),Math.abs(v-1-h/2)-(h/2+1),.6);e=smin(e,plate,.8);
  e=smin(e,cone(u,v,a,[0,.4,1],[-.3,.8,sx<-12&&sx>-38?5.2:3],.75,.4),.6);if(e<d)d=e}return d};
const boneF=(x,y,z)=>{let d=spineMesh(x,y,z);const o=[SDF.scapula,SDF.shoulderBone,SDF.legBone,SDF.pelvis,SDF.ribs,SDF.sternum];for(const f of o){const v=f(x,y,z);d=smin(d,v,.5)}if(x>60)d=min(d,SDF.skull(x,y,z));return d>1.5?d:smax(d,hide(x,y,z)+.9,.3)};const min=Math.min;
add('bone',[[boneF,[-70,-1,-14],[103,128,14],.42]],60000);
console.timeEnd('t');
fs.writeFileSync('buck-model.json',JSON.stringify(out).replace(/"(\w+)":\{"lo/g,'\n"$1":{"lo'));console.log(fs.statSync('buck-model.json').size/1e6,'MB')})();
