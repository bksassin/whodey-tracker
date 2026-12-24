// Original 3D football, rendered in code: ray-marched surface of revolution with leather grain, seams and raised laces.
const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}, enc=v=>{v=Math.min(1,Math.max(0,v));return 255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)}
const hex=h=>{const n=parseInt(h.slice(1),16);return[lin(n>>16),lin(n>>8&255),lin(n&255)]}
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)}
const R=.575, YAW=.30, ROLL=.56, LACE=.26, H=.026
const prof=x=>{const a=Math.min(1,Math.abs(x));return R*Math.max(0,1-a**2.1)**.66}
// distance to the laces in surface coordinates (x along the ball, s around it)
const LX=[-.225,-.135,-.045,.045,.135,.225]
const lace=(x,s)=>{let d=Math.hypot(Math.max(0,Math.abs(x)-.29),s)-.024;for(const c of LX)d=Math.min(d,Math.hypot(x-c,Math.max(0,Math.abs(s)-.088))-.026);return d}
const coords=(x,y,z)=>{const p=Math.atan2(y,z)-LACE;return[p,Math.atan2(Math.sin(p),Math.cos(p))*Math.max(.05,prof(x))]}
const disp=(x,y,z)=>{const[p,s]=coords(x,y,z);const d=lace(x,s);let h=H*Math.sqrt(Math.max(0,1-(ss(-.028,.006,d))**2));const q=Math.abs(Math.sin(2*p))/2*Math.max(.05,prof(x));if(!(Math.abs(s)<.06&&Math.abs(x)<.34))h-=.012*(1-ss(0,.016,q));return h}
const F=(x,y,z)=>Math.hypot(y,z)-prof(x)-disp(x,y,z)
const rnd=(i,j,k)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(k,2147483647);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296}
const pebble=(x,y,z)=>{const f=34;x*=f;y*=f;z*=f;const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);let m=9;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++){const u=a+i,v=b+j,w=c+k;const d=(u+rnd(u,v,w)-x)**2+(v+rnd(v,w,u)-y)**2+(w+rnd(w,u,v)-z)**2;if(d<m)m=d}return Math.sqrt(m)}
const N3=v=>{const l=Math.hypot(...v);return v.map(a=>a/l)}
const cy=Math.cos(YAW),sy=Math.sin(YAW),cr=Math.cos(ROLL),sr=Math.sin(ROLL)
const toL=(X,Y,Z)=>{const px=cr*X+sr*Y,py=-sr*X+cr*Y;return[cy*px+sy*Z,py,-sy*px+cy*Z]}
const L1=N3(toL(-.45,.8,.75)),L2=N3(toL(.8,-.2,.55)),V=N3(toL(0,0,1)),H1=N3(L1.map((a,i)=>a+V[i])),UP=toL(0,1,0)
/** Shading passes for a size x size picture; every team reuses them. */
export function render(size,aa=3,fit=.93){
 const n=size*aa,reg=new Uint8Array(n*n),dif=new Float32Array(n*n),spc=new Float32Array(n*n),D=V.map(a=>-a)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const X=((i+.5)/n*2-1)/fit,Y=(1-(j+.5)/n*2)/fit;let[x,y,z]=toL(X,Y,1.3),hit=0
  for(let k=0,t=0;k<140&&t<2.8;k++){const d=F(x,y,z)*(Math.abs(x)>.93?.35:.6);if(d<.0007){hit=1;break}t+=d;x+=D[0]*d;y+=D[1]*d;z+=D[2]*d}
  if(!hit||Math.abs(x)>1.01)continue
  const e=.002,[p,s]=coords(x,y,z),ld=lace(x,s),isL=ld<0
  let g=[F(x+e,y,z)-F(x-e,y,z),F(x,y+e,z)-F(x,y-e,z),F(x,y,z+e)-F(x,y,z-e)]
  if(Math.abs(x)>.985)g=[Math.sign(x),y*3,z*3]
  if(!isL){const w=.006,b0=pebble(x,y,z),am=.00042/.006*e*2*1.5;g=[g[0]-am*(pebble(x+w,y,z)-b0)*4,g[1]-am*(pebble(x,y+w,z)-b0)*4,g[2]-am*(pebble(x,y,z+w)-b0)*4]}
  const N=N3(g),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const k1=Math.max(0,dot(N,L1)),k2=Math.max(0,dot(N,L2)),nv=Math.max(0,dot(N,V)),sky=.5+.5*dot(N,UP)
  const ao=isL?1:.45+.55*ss(0,.05,ld)
  const a=Math.abs(x),q=j*n+i
  reg[q]=isL?5:a<.36?1:a<.40?4:a<.585?2:a<.625?4:3
  dif[q]=(.16+.20*sky+.80*k1+.12*k2)*ao*(.72+.28*ss(0,.5,nv))
  spc[q]=(.16*Math.max(0,dot(N,H1))**22+.10*(1-nv)**3*sky)*ao*(isL?.4:1)
 }
 return{size,aa,n,reg,dif,spc}
}
/** One team's icon as RGBA pixels: [tile, center, stripe, tip, laces]. */
export function paint(r,[b,c,s,t,l]){
 const{size,aa,n}=r,T=hex(b),A=[T,hex(c),hex(s),hex(t),T.map(v=>v*.55),hex(l??b)],out=Buffer.alloc(size*size*4),cov=new Float32Array(size*size)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(r.reg[j*n+i])cov[(j/aa|0)*size+(i/aa|0)]+=1/aa/aa
 // soft shadow: the ball's outline, moved down and blurred
 let sh=new Float32Array(cov);const rad=Math.max(1,Math.round(size*.022));for(let pass=0;pass<3;pass++)for(const[dx,dy]of[[1,0],[0,1]]){const o=new Float32Array(size*size);for(let y=0;y<size;y++)for(let x=0;x<size;x++){let v=0;for(let k=-rad;k<=rad;k++){const X=x+dx*k,Y=y+dy*k;if(X>=0&&Y>=0&&X<size&&Y<size)v+=sh[Y*size+X]}o[y*size+x]=v/(2*rad+1)}sh=o}
 const off=Math.round(size*.045)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size-.38,v=y/size-.25,gl=1.16-.42*Math.hypot(u,v),S=1-.5*(y>=off?sh[(y-off)*size+x]:0);const bg=T.map(k=>(k+.006)*gl*S);let o=[0,0,0]
  for(let a=0;a<aa;a++)for(let d=0;d<aa;d++){const q=(y*aa+a)*n+x*aa+d,g=r.reg[q];for(let k=0;k<3;k++)o[k]+=g?(A[g][k]+.004)*r.dif[q]+r.spc[q]:bg[k]}
  const q=(y*size+x)*4;for(let k=0;k<3;k++)out[q+k]=enc(o[k]/aa/aa);out[q+3]=255
 }
 return out
}
