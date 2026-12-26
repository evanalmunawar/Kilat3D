// Karakter anime, diambil dari base-model-anime_v12.html. Dibangun dari kode, tanpa file model.
// Tidak dijalankan di HP: tools/ekspor mengubahnya menjadi aset/*.glb saat build.
// document dikirim dari luar karena wajahnya digambar di canvas 2D.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function buatKarakter(document) {
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const H=0.007; // ukuran voxel. Aslinya 0.004 (448 ribu segitiga, terlalu berat untuk HP)

/* ---------- Tulang ---------- */
const J={hips:[null,0,.90,0],spine:['hips',0,1.04,0],chest:['spine',0,1.17,0],neck:['chest',0,1.31,0],head:['neck',0,1.39,.005]};
for(const [s,n] of [[1,'L'],[-1,'R']]){
  J['arm'+n]=['chest',s*.14,1.272,-.008];
  J['elbow'+n]=['arm'+n,s*.232,1.05,-.012];
  J['hand'+n]=['elbow'+n,s*.302,.845,.004];
  J['leg'+n]=['hips',s*.074,.87,0];
  J['knee'+n]=['leg'+n,s*.072,.47,.004];
  J['foot'+n]=['knee'+n,s*.07,.07,-.012];
}
const names=Object.keys(J);

/* ---------- Bentuk tubuh: kapsul meruncing yang dilebur ---------- */
const P=[], NAILS=[];
function cap(bone,a,b,r1,r2,k=.02,sx=1,sz=1){P.push({bone:names.indexOf(bone),a,b,r1,r2,k,sx,sz});}
const ball=(bone,c,r,k,sx=1,sy=0,sz=1)=>cap(bone,[c[0],c[1]-sy,c[2]],[c[0],c[1]+sy,c[2]],r,r,k,sx,sz);
// satu profil halus (Catmull-Rom), tanpa sambungan menggembung
function limb(st,k){
  const segs=[], lo=[9,9,9], hi=[-9,-9,-9]; let R=0;
  const at=(i,t)=>[1,2,3,4].map(c=>{
    const [a,b,d,e]=[i-1,i,i+1,i+2].map(n=>st[Math.max(0,Math.min(st.length-1,n))][c]);
    return .5*(2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t*t*t);
  });
  for(let i=0;i<st.length-1;i++)for(let j=0;j<6;j++){
    const u=at(i,j/6), v=at(i,(j+1)/6);
    segs.push({bone:names.indexOf(st[i][0]),a:u.slice(0,3),b:v.slice(0,3),r1:u[3],r2:v[3],sx:1,sz:1});
    for(const q of [u,v]){R=Math.max(R,q[3]);for(let c=0;c<3;c++){lo[c]=Math.min(lo[c],q[c]);hi[c]=Math.max(hi[c],q[c]);}}
  }
  P.push({segs,a:lo,b:hi,r1:R,r2:R,k,sx:1,sz:1});
}
// torso
cap('hips',[0,.895,-.004],[0,.96,0],.112,.103,.04,1.12,.74);
cap('spine',[0,.95,0],[0,1.06,0],.103,.08,.04,1.05,.76);
cap('spine',[0,1.06,0],[0,1.17,0],.08,.099,.04,1.06,.72);
cap('chest',[0,1.17,0],[0,1.258,-.004],.099,.09,.035,1.14,.7);
for(const s of [-1,1]){
  ball('chest',[s*.047,1.183,.045],.043,.03);
  ball('hips',[s*.052,.878,-.035],.066,.035);
  cap('chest',[s*.02,1.29,-.012],[s*.128,1.268,-.008],.042,.035,.03);
}
// leher dan kepala
cap('neck',[0,1.27,-.003],[0,1.402,.006],.036,.034,.022);
for(const s of [-1,1]) cap('chest',[s*.012,1.279,.025],[s*.092,1.29,.01],.0055,.005,.018);
// tengkuk: transisi halus tengkorak ke leher (lebih sempit dari leher, depan tidak berubah)
cap('neck',[0,1.34,-.012],[0,1.402,-.026],.024,.022,.022);
// kepala mengikuti garis pembanding: satu penampang per ketinggian
P.push({skull:true,bone:names.indexOf('head'),a:[-.088,1.366,-.105],b:[.088,1.585,.096],r1:.012,r2:.012,k:.014,sx:1,sz:1});
// hidung: batang landai ke ujung kecil yang membulat
cap('head',[0,1.450,.0875],[0,1.4315,.0958],.0022,.0036,.011);
// bibir: tipis, hampir rata dengan wajah
// lengan, jari, kaki
for(const [s,n] of [[1,'L'],[-1,'R']]){
  const p=k=>J[k+n].slice(1), sh=p('arm'), el=p('elbow'), wr=p('hand');
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const A=(bone,pt,r)=>[bone+n,...pt,r];
  limb([A('arm',sh,.034),A('arm',mix(sh,el,.33),.0295),A('arm',mix(sh,el,.7),.0255),
    A('elbow',el,.0232),A('elbow',mix(el,wr,.28),.0245),A('elbow',mix(el,wr,.65),.0204),A('elbow',wr,.0162)],.016);
  const d=V(...wr).sub(V(...el)).normalize();
  const at=(t,z,x=0)=>[wr[0]+d.x*t-s*x,wr[1]+d.y*t,wr[2]+z];
  const h=(a,b,r1,r2,k,sx=1,sz=1)=>cap('hand'+n,a,b,r1,r2,k,sx,sz);
  h(at(-.004,0),at(.052,0),.0165,.0195,.012,.68,1.34);
  [[.0198,.058],[.0066,.066],[-.0066,.061],[-.0196,.049]].forEach(([z,len])=>{
    const a=at(.051,z), m=at(.051+len*.55,z*1.27,.003), b=at(.051+len,z*1.5,.01);
    h(a,m,.0063,.0054,.0028); h(m,b,.0054,.0046,.001);
    NAILS.push({c:at(.051+len-.005,z*1.47,.0085),n:[s,0,0],r:.0047});
  });
  h(at(.01,.014),at(.038,.033,.006),.0105,.0075,.008);
  h(at(.038,.033,.006),at(.066,.043,.013),.0075,.0055,.001);
  NAILS.push({c:at(.061,.0435,.012),n:[s*.6,0,.8],r:.0055});
  const L=(bone,x,y,z,r)=>[bone+n,s*x,y,z,r];
  limb([L('leg',.074,.87,0,.074),L('leg',.074,.75,.001,.064),L('leg',.073,.62,.003,.052),
    L('leg',.072,.53,.003,.043),L('knee',.072,.47,.004,.0385),L('knee',.072,.41,-.004,.039),
    L('knee',.072,.35,-.01,.042),L('knee',.071,.25,-.01,.033),L('knee',.07,.14,-.012,.0235),L('knee',.07,.07,-.012,.0225)],.026);
  // telapak: u positif = sisi luar kaki
  const F=(u,y,z)=>[s*(.07+u),y,z], f=(a,b,r1,r2,k)=>cap('foot'+n,a,b,r1,r2,k);
  P.push({foot:s,bone:names.indexOf('foot'+n),a:F(-.02,.02,-.05),b:F(.02,.04,.118),r1:.045,r2:.045,k:.018,sx:1,sz:1});
  f(F(0,.085,-.012),F(0,.045,-.018),.0228,.025,.02);
  [[-.025,.0108,.155],[-.0045,.0074,.150],[.0108,.0069,.142],[.0253,.0064,.133],[.0388,.006,.123]]
    .forEach(([u,r,z])=>{
      f(F(u*.9,r+.003,.098),F(u,r,z-r),r*1.04,r,.0025);
      NAILS.push({c:F(u,r*1.85,z-r*1.1),n:[0,1,0],r:r*.72});
    });
}

// [z, pusat u, setengah lebar, dasar, puncak]
const FOOT=[[-.047,0,.015,.012,.046],[-.038,0,.025,.003,.06],[-.018,0,.029,0,.072],[.012,0,.029,.001,.066],
  [.045,.002,.034,.001,.05],[.075,.003,.041,0,.038],[.092,.004,.043,0,.029],[.103,.004,.042,.001,.023],[.11,.004,.033,.004,.017]];
function footDist(s,x,y,z){
  const e=FOOT.length-1, zz=Math.max(FOOT[0][0],Math.min(FOOT[e][0],z));
  let i=0; while(i<e-1&&zz>FOOT[i+1][0]) i++;
  const t=(zz-FOOT[i][0])/(FOOT[i+1][0]-FOOT[i][0]);
  const [,uc,w,lo,hi]=FOOT[i].map((v,c)=>v+(FOOT[i+1][c]-v)*t);
  const u=s*x-.07-uc;
  // lengkung telapak di sisi dalam
  const low=lo+.013*Math.exp(-(((zz-.022)/.028)**2))*Math.max(0,Math.min(1,-u/w+.2));
  const h=(hi-low)/2, q=Math.abs(u/w)**2.3+Math.abs((y-low-h)/h)**2.3;
  const d=(q**(1/2.3)-1)*Math.min(w,h), dz=Math.abs(z-zz);
  return Math.hypot(Math.max(d,0),dz)+Math.min(d,0);
}
// [y, setengah lebar, depan, belakang, pusat z]
const HEAD=[[1.368,.003,.079,.062,.07],[1.371,.011,.085,.048,.067],[1.378,.0248,.087,.026,.06],[1.39,.0443,.0885,-.018,.043],
  [1.403,.0583,.0902,-.049,.022],[1.415,.0664,.0912,-.061,.01],[1.428,.0709,.0922,-.072,.004],[1.441,.0747,.092,-.083,0],
  [1.466,.0818,.091,-.095,-.002],[1.479,.0849,.093,-.099,-.003],[1.497,.0861,.095,-.101,-.004],[1.517,.0854,.096,-.100,-.004],
  [1.542,.0785,.089,-.093,-.004],[1.567,.0557,.066,-.074,-.004],[1.578,.032,.044,-.056,-.004],[1.583,.004,.01,-.015,-.004]];
function skullDist(x,y,z){
  const e=HEAD.length-1, yy=Math.max(HEAD[0][0],Math.min(HEAD[e][0],y));
  let i=0; while(i<e-1&&yy>HEAD[i+1][0]) i++;
  const t=(yy-HEAD[i][0])/(HEAD[i+1][0]-HEAD[i][0]);
  // interpolasi Hermite supaya kontur tidak patah-patah
  const [,w,f,b,zc]=HEAD[i].map((v,c)=>{
    const p0=HEAD[Math.max(0,i-1)], p1=HEAD[i], p2=HEAD[i+1], p3=HEAD[Math.min(e,i+2)], h=p2[0]-p1[0];
    const m1=(p2[c]-p0[c])/(p2[0]-p0[0])*h, m2=(p3[c]-p1[c])/(p3[0]-p1[0])*h, t2=t*t, t3=t2*t;
    return (2*t3-3*t2+1)*p1[c]+(t3-2*t2+t)*m1+(3*t2-2*t3)*p2[c]+(t3-t2)*m2;
  });
  const D=Math.max(.003,z>zc?f-zc:zc-b), m=z>zc?2.25:2.05;
  const q=Math.abs(x/w)**m+Math.abs((z-zc)/D)**m;
  const d=(q**(1/m)-1)*Math.min(w,D), dy=Math.abs(y-yy);
  return Math.hypot(Math.max(d,0),dy)+Math.min(d,0);
}
function dist(p,x,y,z){
  if(p.skull) return skullDist(x,y,z);
  if(p.foot) return footDist(p.foot,x,y,z);
  if(p.segs){let m=9;for(const g of p.segs)m=Math.min(m,dist(g,x,y,z));return m;}
  const cx=(p.a[0]+p.b[0])/2, cz=(p.a[2]+p.b[2])/2;
  x=cx+(x-cx)/p.sx; z=cz+(z-cz)/p.sz;
  const ax=p.a[0],ay=p.a[1],az=p.a[2],bx=p.b[0]-ax,by=p.b[1]-ay,bz=p.b[2]-az;
  const l=bx*bx+by*by+bz*bz;
  const t=l?Math.max(0,Math.min(1,((x-ax)*bx+(y-ay)*by+(z-az)*bz)/l)):0;
  return (Math.hypot(x-ax-bx*t,y-ay-by*t,z-az-bz*t)-p.r1-(p.r2-p.r1)*t)*Math.min(1,p.sx,p.sz);
}
// cekungan: nilai positif mendorong permukaan ke dalam
function sink(x,y,z){
  if(z<.04||y<1.38||y>1.49) return 0;
  const g=(u,v)=>Math.exp(-((u*u+v*v)**2));
  return .0042*g((Math.abs(x)-.035)/.023,(y-1.4535)/.018);
}
function smin(a,b,k){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}

/* ---------- Surface nets: permukaan mulus dari medan jarak ---------- */
function build(P0=P,O=[-.42,-.02,-.16],S=[.84,1.64,.34],H0=H){
  const H=H0, N=S.map(v=>Math.ceil(v/H)+1);
  const [nx,ny,nz]=N, step=[1,nx,nx*ny], F=new Float32Array(nx*ny*nz).fill(1);
  for(const p of P0){
    const m=Math.max(p.r1,p.r2)*Math.max(1,p.sx,p.sz)+p.k+3*H;
    const lo=[0,1,2].map(i=>Math.max(0,Math.floor((Math.min(p.a[i],p.b[i])-m-O[i])/H)));
    const hi=[0,1,2].map(i=>Math.min(N[i]-1,Math.ceil((Math.max(p.a[i],p.b[i])+m-O[i])/H)));
    for(let k=lo[2];k<=hi[2];k++)for(let j=lo[1];j<=hi[1];j++)for(let i=lo[0];i<=hi[0];i++){
      const q=i+nx*(j+ny*k);
      F[q]=smin(F[q],dist(p,O[0]+i*H,O[1]+j*H,O[2]+k*H),p.k);
    }
  }
  if(P0===P) for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)
    F[i+nx*(j+ny*k)]+=sink(O[0]+i*H,O[1]+j*H,O[2]+k*H);
  const id=new Int32Array(F.length).fill(-1), pos=[], nor=[], idx=[];
  const off=[0,1,2,3,4,5,6,7].map(c=>(c&1)+((c>>1)&1)*nx+(c>>2)*nx*ny);
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const q=i+nx*(j+ny*k), v=off.map(o=>F[q+o]);
    let mask=0; v.forEach((f,c)=>{if(f<0)mask|=1<<c;});
    if(!mask||mask===255) continue;
    let x=0,y=0,z=0,n=0;
    for(let c=0;c<8;c++)for(const b of [1,2,4]){
      if(c&b) continue; const e=c|b;
      if((v[c]<0)===(v[e]<0)) continue;
      const t=v[c]/(v[c]-v[e]);
      x+=(c&1)+(b===1?t:0); y+=((c>>1)&1)+(b===2?t:0); z+=(c>>2)+(b===4?t:0); n++;
    }
    x/=n;y/=n;z/=n; id[q]=pos.length/3;
    pos.push(O[0]+(i+x)*H,O[1]+(j+y)*H,O[2]+(k+z)*H);
    const L=(a,b,t)=>a+(b-a)*t;
    const gx=L(L(v[1]-v[0],v[3]-v[2],y),L(v[5]-v[4],v[7]-v[6],y),z);
    const gy=L(L(v[2]-v[0],v[3]-v[1],x),L(v[6]-v[4],v[7]-v[5],x),z);
    const gz=L(L(v[4]-v[0],v[5]-v[1],x),L(v[6]-v[2],v[7]-v[3],x),y);
    const g=Math.hypot(gx,gy,gz)||1; nor.push(gx/g,gy/g,gz/g);
  }
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const q=i+nx*(j+ny*k);
    for(let a=0;a<3;a++){
      const inside=F[q]<0;
      if(inside===(F[q+step[a]]<0)) continue;
      const u=step[(a+1)%3], w=step[(a+2)%3];
      const c=[id[q-u-w],id[q-w],id[q],id[q-u]];
      if(!inside) c.reverse();
      idx.push(c[0],c[1],c[2],c[0],c[2],c[3]);
    }
  }
  // penghalusan Taubin: menghilangkan garis-garis voxel tanpa menyusutkan bentuk
  const sum=new Float32Array(pos.length), cnt=new Uint16Array(pos.length/3);
  for(const l of [.6,-.62,.6,-.62,.6,-.62,.6,-.62]){
    sum.fill(0); cnt.fill(0);
    for(let t=0;t<idx.length;t+=3)for(let e=0;e<3;e++){
      const a=idx[t+e], b=idx[t+(e+1)%3];
      for(let c=0;c<3;c++){sum[a*3+c]+=pos[b*3+c];sum[b*3+c]+=pos[a*3+c];} cnt[a]++;cnt[b]++;
    }
    for(let i=0;i<pos.length;i++){const n=cnt[i/3|0]; if(n)pos[i]+=l*(sum[i]/n-pos[i]);}
  }
  const g=new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.computeVertexNormals();
  return {pos,nor:Array.from(g.attributes.normal.array),idx};
}

/* ---------- Gabungkan badan dengan tangan dan kaki beresolusi tinggi ---------- */
function fullMesh(){
  const out={pos:[],nor:[],idx:[]};
  const add=(m,keep)=>{
    const map=new Map();
    for(let t=0;t<m.idx.length;t+=3){
      const tri=[m.idx[t],m.idx[t+1],m.idx[t+2]];
      const c=[0,1,2].map(a=>(m.pos[tri[0]*3+a]+m.pos[tri[1]*3+a]+m.pos[tri[2]*3+a])/3);
      if(!keep(...c)) continue;
      for(const v of tri){
        if(!map.has(v)){map.set(v,out.pos.length/3);for(let a=0;a<3;a++){out.pos.push(m.pos[v*3+a]);out.nor.push(m.nor[v*3+a]);}}
        out.idx.push(map.get(v));
      }
    }
  };
  const hands=['L','R'].map(n=>{
    const w=V(...J['hand'+n].slice(1)), d=w.clone().sub(V(...J['elbow'+n].slice(1))).normalize();
    // jarak sepanjang lengan dari pergelangan
    return {n,w,d,t:(x,y,z)=>{
      const a=(x-w.x)*d.x+(y-w.y)*d.y+(z-w.z)*d.z;
      const r=Math.hypot(x-w.x-d.x*a,y-w.y-d.y*a,z-w.z-d.z*a);
      return r<.062&&a<.18?a:-9; // hanya permukaan di sekitar sumbu lengan
    }};
  });
  add(build(),(x,y,z)=>y>.105&&hands.every(h=>h.t(x,y,z)<-.018));
  for(const h of hands){
    const b=names.indexOf('hand'+h.n), e=names.indexOf('elbow'+h.n);
    const prims=P.filter(p=>p.bone===b||(p.segs&&p.segs.some(g=>g.bone===e)));
    const c=h.w.clone().addScaledVector(h.d,.055);
    add(build(prims,[c.x-.07,c.y-.1,c.z-.08],[.14,.2,.16],.0022),(x,y,z)=>h.t(x,y,z)>-.021);
  }
  for(const [n,x] of [['L',.07],['R',-.07]]){
    const f=names.indexOf('foot'+n), k=names.indexOf('knee'+n);
    const prims=P.filter(p=>p.bone===f||(p.segs&&p.segs.some(g=>g.bone===k)));
    add(build(prims,[x-.065,-.008,-.07],[.13,.14,.24],.0026),(x,y,z)=>y<=.108);
  }
  return out;
}

/* ---------- Bobot tulang dan warna ---------- */
function skin({pos,nor,idx}){
  const si=[],sw=[],col=[],d=new Float32Array(names.length);
  const skinC=new THREE.Color('#ffd9c7'), baseC=new THREE.Color('#8f8aa8'), nailC=new THREE.Color('#f5b2ae');
  for(let v=0;v<pos.length;v+=3){
    // ratakan tepi bawah lapisan dasar
    if(Math.abs(pos[v+1]-.8)<.0032) pos[v+1]=.8;
    const x=pos[v],y=pos[v+1],z=pos[v+2];
    d.fill(9);
    for(const p of P) for(const g of p.segs||[p]) d[g.bone]=Math.min(d[g.bone],dist(g,x,y,z));
    const min=Math.min(...d);
    const top=[...d].map((q,b)=>[Math.exp(-(q-min)/.012),b]).sort((a,b)=>b[0]-a[0]).slice(0,4);
    const sum=top.reduce((s,t)=>s+t[0],0);
    for(const [w,b] of top){si.push(b);sw.push(w/sum);}
    // lapisan dasar menutup badan, menyatu dengan permukaan
    const arm=/arm|elbow|hand/.test(names[top[0][1]]);
    const c=(!arm && y>=.80 && y<1.225 && Math.abs(x)<.17)?baseC:skinC;
    const nail=NAILS.some(q=>Math.hypot(x-q.c[0],y-q.c[1],z-q.c[2])<q.r&&nor[v]*q.n[0]+nor[v+1]*q.n[1]+nor[v+2]*q.n[2]>.62);
    const cc=nail?nailC:c; col.push(cc.r,cc.g,cc.b);
  }
  const g=new THREE.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));
  return g;
}

/* ---------- Mata, alis, mulut menempel di permukaan wajah ---------- */
const headPrims=P.filter(p=>p.bone===names.indexOf('head'));
function faceZ(x,y){
  for(let z=.17;z>0;){
    let f=1; for(const p of headPrims) f=smin(f,dist(p,x,y,z),p.k);
    f+=sink(x,y,z);
    if(f<.0001) return z;
    z-=Math.max(f*.35,.0002);
  }
  return .08;
}
function decal(name,cx,cy,w,h,draw,blink){
  const cv=document.createElement('canvas'); cv.width=cv.height=512;
  draw(cv.getContext('2d'));
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=8;
  const g=new THREE.PlaneGeometry(w,h,24,24), a=g.attributes.position, shut=[];
  const o=J.head;
  for(let i=0;i<a.count;i++){
    const x=cx+a.getX(i), dy=a.getY(i), y=cy+dy, cy2=cy-h*.18+dy*.08;
    a.setXYZ(i,x-o[1],y-o[2],faceZ(x,y)+.0012-o[3]);
    shut.push(x-o[1],cy2-o[2],faceZ(x,cy2)+.0016-o[3]);
  }
  g.computeVertexNormals();
  if(blink){
    g.morphAttributes.position=[new THREE.Float32BufferAttribute(shut,3)];
  }
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:tex,transparent:true,roughness:.6,depthWrite:false}));
  m.name=name; return m;
}
const eye=s=>c=>{
  if(s<0){c.translate(512,0);c.scale(-1,1);}
  const oval=(x,y,rx,ry,f)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,rx,ry,0,0,7);c.fill();};
  const white=()=>{c.beginPath();c.moveTo(70,270);c.bezierCurveTo(110,105,370,90,448,225);c.bezierCurveTo(420,400,130,425,70,270);};
  white();c.fillStyle='#fdfbfc';c.fill();
  c.save();white();c.clip();
  const gr=c.createLinearGradient(0,135,0,400);
  gr.addColorStop(0,'#27314f');gr.addColorStop(.5,'#5d7fae');gr.addColorStop(1,'#bfe4f2');
  oval(250,262,112,140,'#2c3a5c'); oval(250,264,101,129,gr);
  c.fillStyle='#19213d';c.beginPath();c.moveTo(250,195);c.lineTo(292,262);c.lineTo(250,335);c.lineTo(208,262);c.fill();
  oval(250,120,230,75,'rgba(30,30,60,.3)');
  c.restore();
  oval(s<0?298:200,208,30,36,'#fff'); oval(s<0?208:296,338,15,13,'rgba(255,255,255,.9)');
  c.lineCap='round';c.strokeStyle='#4a3038';c.lineWidth=27;
  c.beginPath();c.moveTo(66,262);c.bezierCurveTo(108,105,370,88,450,222);c.lineTo(486,212);c.stroke();
  c.lineWidth=9;c.beginPath();c.moveTo(105,160);c.bezierCurveTo(190,70,330,70,410,135);c.strokeStyle='rgba(120,75,75,.55)';c.stroke();
  c.lineWidth=8;c.beginPath();c.moveTo(150,385);c.quadraticCurveTo(260,418,370,378);c.stroke();
};
const line=(wd,color,pts)=>c=>{
  c.strokeStyle=color;c.lineWidth=wd;c.lineCap='round';c.beginPath();
  c.moveTo(pts[0],pts[1]);c.quadraticCurveTo(pts[2],pts[3],pts[4],pts[5]);c.stroke();
};

/* ---------- Rambut bob perak: helaian meruncing ---------- */
function makeHair(){
  const pos=[],col=[],idx=[], C=V(0,1.478,-.002);
  const dark=new THREE.Color('#a9a7bd'), mid=new THREE.Color('#d3d2e0'), lit=new THREE.Color('#f6f5fc'), t3=new THREE.Color();
  const on=(a,f,m=1)=>V(C.x+.107*m*Math.sin(f)*Math.sin(a),C.y+.117*m*Math.cos(f),C.z+.113*m*Math.sin(f)*Math.cos(a));
  const paint=y=>{
    t3.copy(dark).lerp(mid,THREE.MathUtils.smoothstep(y,1.37,1.47));
    t3.lerp(lit,Math.max(0,1-Math.abs(y-1.538)/.016)*.9); col.push(t3.r,t3.g,t3.b);
  };
  const quads=(o,n,m,wrap)=>{for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const w=wrap?m:m+1, a=o+i*w+j, b=o+i*w+(j+1)%w;
    idx.push(a,a+w,b, b,a+w,b+w);
  }};
  // lapisan dasar menutup kulit kepala
  const nA=72,nF=24;
  for(let i=0;i<=nF;i++)for(let j=0;j<=nA;j++){
    const a=-Math.PI+j/nA*Math.PI*2, sm=THREE.MathUtils.smoothstep, ab=Math.abs(a);
    const v=on(a,i/nF*(.82+sm(ab,.85,1.2)*.7+sm(ab,1.8,2.2)*.4),.975); pos.push(v.x,v.y,v.z); paint(v.y);
  }
  quads(0,nF,nA,false);
  function lock(pts,w){
    const cv=new THREE.CatmullRomCurve3(pts), o=pos.length/3, n=28, m=10;
    for(let i=0;i<=n;i++){
      const t=i/n, p=cv.getPoint(t), T=cv.getTangent(t);
      const out=p.clone().sub(C); out.y*=.5; out.normalize();
      const side=T.clone().cross(out).normalize(), up=side.clone().cross(T).normalize();
      const k=w*Math.min(1,.25+t*3)*Math.pow(1-t,.55)+.0002;
      for(let j=0;j<m;j++){
        const a=j/m*Math.PI*2;
        const v=p.clone().addScaledVector(side,Math.cos(a)*k).addScaledVector(up,Math.sin(a)*k*.22);
        pos.push(v.x,v.y,v.z); paint(v.y);
      }
    }
    quads(o,n,m,true);
  }
  const rnd=i=>Math.sin(i*12.9898)*.5;
  // belakang dan samping, dua lapis
  for(const [layer,count,m] of [[0,30,1],[1,23,1.035]]) for(let i=0;i<count;i++){
    const a=1.86+i/(count-1)*(Math.PI*2-3.72), r=rnd(i+layer*40);
    const low=on(a,1.72,m*1.05), tip=on(a,1.6,m*(.9+r*.06));
    tip.y=1.368+layer*.014+r*.012;
    lock([on(a,.06,m*.98),on(a,.6,m),on(a,1.15,m*1.03),low.setY(1.43),tip],.022);
  }
  // poni: [sudut akar, sudut ujung, tinggi ujung, lebar]
  [[-.5,-.98,1.452,.018],[-.3,-.66,1.482,.019],[-.12,-.34,1.492,.017],[.05,-.1,1.474,.011],
   [.1,.12,1.489,.017],[.28,.4,1.494,.018],[.45,.7,1.48,.019],[.62,1.0,1.455,.018]].forEach(([a0,a1,y,w])=>{
    const tip=on(a1,1.4,1.0); tip.y=y;
    lock([on(a0*.4,.1,1),on(a0,.62,1.04),on((a0+a1)/2,1.05,1.06),tip],w);
  });
  // helai samping membingkai wajah
  for(const s of [-1,1]) for(const [a,y,w] of [[.96,1.385,.017],[1.16,1.362,.023]]){
    const tip=on(s*a,1.55,.93); tip.y=y;
    lock([on(s*.25,.12,1),on(s*a*.85,.8,1.06),on(s*a,1.4,1.07),tip],w);
  }
  // pelipis: menutup sela di atas telinga
  for(const s of [-1,1]) [1.28,1.48,1.68,1.86].forEach((a,i)=>{
    const tip=on(s*(a+.08),1.5,1.04); tip.y=1.488-i*.003;
    lock([on(s*a*.6,.08,1),on(s*a,.65,1.04),on(s*a,1.15,1.07),tip],.022);
  });
  const g=new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.computeVertexNormals(); g.translate(-J.head[1],-J.head[2],-J.head[3]);
  const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,side:THREE.DoubleSide}));
  mesh.name='hair'; return mesh;
}

/* ---------- Animasi idle 8 detik, berulang mulus ---------- */
function idleClip(bones,eyes){
  const T=8, n=241, times=[...Array(n).keys()].map(i=>i*T/(n-1));
  const rot={}, hipPos=[], blink=[];
  const ss=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u);};
  const win=(a,b,t)=>ss(a,a+.7,t)*(1-ss(b-.7,b,t));
  const e=new THREE.Euler(), q=new THREE.Quaternion();
  for(const t of times){
    const w=t/T*Math.PI*2, br=Math.sin(w*2), sway=Math.sin(w)*.016;
    const look=win(1,3.6,t)*.5-win(4.2,6.8,t)*.45, tilt=win(4.2,6.8,t)*.12;
    const lean=-sway/.82;
    const R={hips:[0,look*.06,0],spine:[br*.008,0,-sway*.8],chest:[-br*.018,look*.12,-sway*.4],
      neck:[br*.006,look*.35,tilt*.4],head:[win(1,3.6,t)*-.05,look*.65,tilt+sway*.7]};
    for(const [s,m] of [[1,'L'],[-1,'R']]){
      R['arm'+m]=[Math.sin(w+s)*.025,0,s*(br*.016-.04)];
      R['elbow'+m]=[-.09-Math.sin(w*2+s)*.02,0,0];
      R['hand'+m]=[0,0,s*Math.sin(w*2-1)*.04];
      R['leg'+m]=[0,-look*.06,lean]; R['knee'+m]=[0,0,0]; R['foot'+m]=[0,0,-lean];
    }
    for(const k in R){e.set(...R[k]);q.setFromEuler(e);(rot[k]??=[]).push(...q.toArray());}
    hipPos.push(sway,J.hips[2]+br*.0012,0);
    blink.push(Math.max(...[.6,3.9,4.2,7.1].map(c=>Math.max(0,1-Math.abs(t-c)/.11))));
  }
  const tr=Object.entries(rot).map(([k,v])=>new THREE.QuaternionKeyframeTrack(k+'.quaternion',times,v));
  tr.push(new THREE.VectorKeyframeTrack('hips.position',times,hipPos));
  for(const m of eyes) tr.push(new THREE.NumberKeyframeTrack(m.name+'.morphTargetInfluences',times,blink));
  return new THREE.AnimationClip('idle',T,tr);
}

  const model=new THREE.Group(); model.name='BaseModel';
  const bones={};
  for(const k of names){
    const [par,x,y,z]=J[k], b=bones[k]=new THREE.Bone(); b.name=k;
    if(par){const o=J[par];b.position.set(x-o[1],y-o[2],z-o[3]);bones[par].add(b);}
    else b.position.set(x,y,z);
  }
  const body=new THREE.SkinnedMesh(skin(fullMesh()),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,emissive:'#5a2a22',emissiveIntensity:.6}));
  body.name='body'; body.frustumCulled=false;
  model.add(bones.hips,body); model.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton(names.map(k=>bones[k])));
  const kulit=body.material.clone(); kulit.side=THREE.DoubleSide;
  const mk=(rows,color)=>{ // grid titik -> mesh mulus
    const n=rows[0].length, pos=[], col=[], idx=[], c=new THREE.Color();
    rows.forEach((r,j)=>r.forEach((p,i)=>{
      pos.push(p[0]-J.head[1],p[1]-J.head[2],p[2]-J.head[3]); c.set(color(j,i)); col.push(c.r,c.g,c.b);
      if(j&&i){const d=j*n+i,a=d-n-1;idx.push(a,a+1,d,a,d,d-1);}
    }));
    const g=new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    g.computeVertexNormals(); return g;
  };
  /* mata 3D: bola mata cembung, kelopak atas-bawah, bulu mata; kelopak atas berkedip */
  const eyes=[];
  for(const s of [1,-1]){
    const bez=(P,t)=>[0,1].map(k=>(1-t)**3*P[0][k]+3*(1-t)**2*t*P[1][k]+3*(1-t)*t*t*P[2][k]+t**3*P[3][k]);
    const UP=[[70,270],[110,105],[370,90],[448,225]], LO=[[70,270],[130,425],[420,400],[448,225]];
    const XY=([px,py])=>[s*(.035+(px/512-.5)*.05),1.454-(py/512-.5)*.045];
    const skinZ=(x,y)=>faceZ(x,y);                       // permukaan cekung
    const orig=(x,y)=>faceZ(x,y)+sink(x,y,.09);          // permukaan sebelum dicekungkan
    const ball=(x,y)=>skinZ(x,y)+.0007+.0022*Math.sqrt(Math.max(0,1-((Math.abs(x)-.035)/.02)**2-((y-1.453)/.015)**2));
    const N=28, T=[...Array(N+1).keys()].map(i=>i/N);
    const uv=[], rows=[...Array(11).keys()].map(j=>T.map(t=>{
      const u=bez(UP,t), l=bez(LO,t), v=j/10, p=[l[0]+(u[0]-l[0])*v,l[1]+(u[1]-l[1])*v], [x,y]=XY(p);
      uv.push(s>0?p[0]/512:1-p[0]/512,1-p[1]/512); return [x,y,ball(x,y)];
    }));
    const g=mk(rows,()=>'#ffffff'); g.deleteAttribute('color'); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    const cv=document.createElement('canvas'); cv.width=cv.height=512; eye(s)(cv.getContext('2d'));
    const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=8;
    const nm='eye'+(s>0?'L':'R');
    const iris=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:tex,roughness:.3,side:THREE.DoubleSide,emissive:'#ffffff',emissiveMap:tex,emissiveIntensity:.18}));
    iris.name=nm; bones.head.add(iris);
    const taper=t=>Math.sqrt(Math.sin(Math.PI*t));
    const lid=shut=>T.map(t=>{
      const [x,y]=XY(bez(UP,t)), [,yl]=XY(bez(LO,t)), k=taper(t), ye=shut?yl-.0011:y, ym=shut?(y+yl)/2:y;
      const y1=y+.0016*k, y2=y+.003*k, y3=y+.0058*k+.0003;
      return [[x,ye,ball(x,ye)+(shut?.0016:.001)],[x,ym,ball(x,ym)+(shut?.0022:.001)],
        [x,y1,shut?ball(x,y)+.002:orig(x,y1)-.0014],[x,y2,skinZ(x,y2)+.0005],[x,y3,skinZ(x,y3)]];
    });
    const tr=a=>a[0].map((_,j)=>a.map(c=>c[j]));
    const addBlink=(open,closed,mat,name)=>{
      open.morphAttributes.position=[closed.attributes.position];
      open.morphAttributes.normal=[closed.attributes.normal];
      const m=new THREE.Mesh(open,mat); m.name=name; bones.head.add(m); eyes.push(m);
    };
    addBlink(mk(tr(lid(false)),()=>'#ffd9c7'),mk(tr(lid(true)),()=>'#ffd9c7'),kulit,nm+'_lid');
    const low=T.map(t=>{const [x,y]=XY(bez(LO,t)),k=taper(t),y1=y-.0015*k,y2=y-.005*k-.0003;
      return [[x,y,ball(x,y)+.0006],[x,y1,skinZ(x,y1)+.0004],[x,y2,skinZ(x,y2)]];});
    bones.head.add(new THREE.Mesh(mk(tr(low),()=>'#fdd2c1'),kulit));
    // bulu mata gaya referensi: pita pipih tebal ke luar, sayap runcing, helai lancip, sudut luar plum
    const lash=shut=>{
      const dir=shut?-1:1;
      const pt=t=>{const [x,y]=XY(bez(UP,t)),[,yl]=XY(bez(LO,t)),yy=shut?yl-.0008:y;return [x,yy,ball(x,yy)+(shut?.0022:.0016)];};
      const move=(p,dx,dy,dz=0)=>[p[0]+s*dx,p[1]+dy,p[2]+dz];
      // penampang lonjong: w = setengah tebal (tegak), kedalaman tipis
      const ribbon=(path,w,color)=>mk([...Array(9).keys()].map(j=>path.map((p,i)=>{
        const a=j/8*Math.PI*2, r=w(i/(path.length-1),i);
        return [p[0],p[1]+Math.cos(a)*r,p[2]+Math.sin(a)*Math.min(r,.00045)];})),()=>color);
      // helai melengkung dari akar p, ujung runcing
      const strand=(p,dx,dy,w,color='#24131d')=>ribbon(
        [0,.2,.4,.6,.8,1].map(q=>move(p,dx*q,dir*dy*q*q+dir*.0006*q,.0012*q)),q=>w*(1-q)+.00003,color);
      const smooth=THREE.MathUtils.smoothstep;
      // pita utama + sayap (diteruskan melewati sudut luar)
      const end=pt(1), main=T.map(pt).concat([1,2,3,4,5,6].map(i=>move(end,.00022*i,dir*.00012*i)));
      const thick=(q,i)=>i<=N?.0003+.00115*smooth(i/N,.05,.7)*(1-.22*smooth(i/N,.8,1)):.00113*Math.pow(1-(i-N)/6,1.2)+.00003;
      const parts=[ribbon(main,thick,'#2a1620')];
      // sudut luar plum: bentuk mengikuti gambar referensi (koordinat tekstur mata 512px)
      const lift=(x,y)=>[x,y,Math.max(orig(x,y)+.0012,ball(x,y)+.0018)];
      const K=[...Array(41).keys()].map(i=>i/40);
      let outer, inner;
      if(shut){
        const tip=lift(end[0]+s*.0026,end[1]-.0004);
        const half=(t0,t1,u)=>u<.65?pt(t0+(t1-t0)*u/.65):(()=>{const c=pt(t1),k=(u-.65)/.35;return k?lift(c[0]+(tip[0]-c[0])*k,c[1]+(tip[1]-c[1])*k):c;})();
        outer=inner=K.map(q=>q<=.5?half(.7,1,q*2):half(.74,1,(1-q)*2));
      }else{
        const poly=(P,u)=>{const n=P.length-1,i=Math.min(n-1,Math.floor(u*n)),f=u*n-i;return [0,1].map(k=>P[i][k]+(P[i+1][k]-P[i][k])*f);};
        const side=(a,b)=>K.map(q=>q<=.5?poly(a,q*2):poly(b,q*2-1));
        outer=side([[340,139],[405,140],[456,166],[506,208]],[[506,208],[452,272],[410,325],[368,364]]);
        inner=side([[340,147],[392,172],[420,198],[438,218]],[[438,218],[432,262],[408,310],[368,364]]);
      }
      const rows=[0,.25,.5,.75,1].map(v=>inner.map((p,i)=>shut?p:lift(...XY([0,1].map(k=>p[k]+(outer[i][k]-p[k])*v)))));
      parts.push(mk(rows,()=>'#5f4650'));
      // helai atas, makin panjang ke luar
      for(const [t,dx,dy,w] of [[.6,.0016,.0024,.00038],[.72,.0026,.0029,.0005],[.84,.0037,.003,.00065],[.93,.0046,.0026,.0007]])
        parts.push(strand(move(pt(t),0,dir*.0008),dx,dy,w));
      // helai tipis terpisah di atas sayap
      parts.push(strand(move(pt(.96),.001,dir*.0021),.0036,.0013,.0003,'#4a2838'));
      return mergeGeometries(parts);
    };
    // bulu mata bawah: garis pendek di sisi luar + dua helai kecil
    const under=t=>{const [x,y]=XY(bez(LO,t));return [x,y,ball(x,y)+.0014];};
    const lowLash=(path,r)=>mk([...Array(7).keys()].map(j=>path.map((p,i)=>{
      const a=j/6*Math.PI*2, w=r(i/(path.length-1));return [p[0],p[1]+Math.cos(a)*w,p[2]+Math.sin(a)*w];})),()=>'#4a2838');
    const lp=[lowLash([0,.2,.4,.6,.8,1].map(q=>under(.55+.4*q)),q=>.00005+.00038*Math.sin(Math.PI*q))];
    for(const t of [.74,.83]){const p=under(t);
      lp.push(lowLash([0,.5,1].map(q=>[p[0]+s*.0009*q,p[1]-.0015*q,p[2]+.0004*q]),q=>.00028*(1-q)+.00003));}
    bones.head.add(new THREE.Mesh(mergeGeometries(lp),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,side:THREE.DoubleSide})));
    // garis lipatan kelopak dan garis bawah mata
    for(const [C,col,r] of [[[[105,160],[190,70],[330,70],[410,135]],'#b07a76',.00024],[[[150,385],[223,407],[297,405],[370,378]],'#8a5c60',.00022]]){
      const path=new THREE.CatmullRomCurve3(T.map(t=>{const [x,y]=XY(bez(C,t));return V(x-J.head[1],y-J.head[2],faceZ(x,y)+.0004-J.head[3]);}));
      bones.head.add(new THREE.Mesh(new THREE.TubeGeometry(path,28,r,5),new THREE.MeshStandardMaterial({color:col,roughness:.8})));
    }
    addBlink(lash(false),lash(true),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,side:THREE.DoubleSide}),nm+'_lash');
  }
  for(const s of [1,-1]) bones.head.add(decal('brow'+s,s*.036,1.487,.038,.012,
    line(29,'#85808f',s>0?[60,285,230,190,465,265]:[47,265,282,190,452,285])));
  // bayangan kecil di bawah ujung hidung
  bones.head.add(decal('nose',0,1.4268,.012,.007,line(46,'rgba(190,105,100,.5)',[190,250,256,300,322,250])));
  /* mulut 3D: netral, A, E, I, O, U, senyum. Lubang di wajah diisi rongga, gigi, lidah, bibir */
  const MY=1.404, RX=.025, RY=.018;
  {const g=body.geometry, p=g.attributes.position, ix=g.index.array, keep=[];
   const inHole=i=>p.getZ(i)>.04 && (p.getX(i)/.016)**2+((p.getY(i)-MY)/.0105)**2<1;
   for(let i=0;i<ix.length;i+=3) if(!(inHole(ix[i])||inHole(ix[i+1])||inHole(ix[i+2]))) keep.push(ix[i],ix[i+1],ix[i+2]);
   g.setIndex(keep);}
  const soft=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.38,side:THREE.DoubleSide,emissive:'#5a2a28',emissiveIntensity:.5});
  const gigiMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3,side:THREE.DoubleSide,emissive:'#6a605c',emissiveIntensity:.5});
  const dalam=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  const seq=(n,a=0,b=1)=>[...Array(n+1).keys()].map(i=>a+(b-a)*i/n);
  const mix=(a,b,t)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),t).getHexString();
  // kontur dijiplak dari gambar referensi (piksel): [luar atas, dalam atas, dalam bawah, luar bawah]
  // nilai pada t = 0, .2, .4, .6, .8, 1 (tengah -> sudut). half: setengah lebar di gambar, ref: baris pusat mulut
  const KT=[0,.2,.4,.6,.8,1];
  const kurva=(v,t)=>{t=Math.min(1,Math.abs(t)); const i=Math.min(4,Math.floor(t*5)), u=(t-KT[i])*5;
    const m=j=>j===0?0:j===5?v[5]-v[4]:(v[j+1]-v[j-1])/2, u2=u*u, u3=u2*u;
    return v[i]*(2*u3-3*u2+1)+m(i)*(u3-2*u2+u)+v[i+1]*(-2*u3+3*u2)+m(i+1)*(u3-u2);};
  const mulut=({lebar=1,w,half,ref,oa,ia,ib,ob,bulat,gigi=0,lg=.8,lidah=0})=>{
    const grp=new THREE.Group(), T=seq(48,-1,1).map(t=>Math.sin(t*Math.PI/2)), s=w*.95/half; w*=.95*lebar;
    const garis=v=>t=>MY+(ref-kurva(v,t))*s;
    // bulat (O, U): [pusat, tinggi atas dalam, bawah dalam, atas luar, bawah luar]
    const elips=(h,e)=>t=>MY+(ref-bulat[0]+h*Math.sqrt(Math.max(0,1-t*t))**e)*s;
    const top=bulat?elips(bulat[1],1):garis(ia), bot=bulat?elips(-bulat[2],1):garis(ib);
    const outT=bulat?elips(bulat[3],.95):garis(oa), outB=bulat?elips(-bulat[4],.95):garis(ob);
    const buka=top(0)-bot(0), k=t=>Math.max(0,1-t*t);
    const at=(x,y,dz)=>[x,y,faceZ(x,y)+dz];
    const add=(rows,color,mat)=>grp.add(new THREE.Mesh(mk(rows,color),mat));
    // bibir: penampang membulat, tepi dalam masuk ke rongga
    for(const [dalamY,luarY,h] of [[top,outT,lebar>1?.0012:.0018],[bot,outB,lebar>1?.00205:.0025]]){
      const V2=[-.2,0,.12,.28,.45,.62,.8,.92,1];
      add(V2.map(v=>T.map(t=>{const u=Math.max(v,0), y=dalamY(t)+(luarY(t)-dalamY(t))*u;
        return at(w*t,y,v<0?-.0028:.0003+h*Math.sin(Math.PI*u**.8)*k(t)**.35);})),
        (j,i)=>{const v=V2[j], u=Math.max(v,0), tengah=Math.exp(-((T[i]/.62)**2)), bawah=h>.002;
          if(v<=0) return '#9a4453';
          let col=mix(mix('#eba39d','#c95f70',tengah),mix('#eda7a0','#e4878c',tengah),Math.min(1,u*2.2));
          col=mix(col,'#ffd9c7',THREE.MathUtils.smoothstep(u,.45,1));
          const kilap=bawah?Math.exp(-(((Math.abs(T[i]-.08)-.1)/.09)**2)-(((u-.46)/.14)**2)):0;
          return mix(col,'#fff0ee',kilap*.8);},soft);
    }
    // kulit sekitar bibir, menutup tepi lubang
    const loop=T.map(t=>[w*t,outT(t)]).concat(T.slice(0,-1).reverse().map(t=>[w*t,outB(t)]));
    const yc=(outT(0)+outB(0))/2, ring=seq(14).map(v=>loop.map(([x,y])=>{const q=Math.atan2((y-yc)/RY,x/RX);
      return at(x+(RX*Math.cos(q)-x)*v,y+(MY+RY*Math.sin(q)-y)*v,.0007*(1-v*v)+.00005+(y>yc?.0005*Math.exp(-(((Math.abs(x)-.0026)/.0012)**2))*Math.sin(Math.PI*Math.min(1,v*1.4)):0));}));
    add(ring,(j,i)=>{const v=j/14, [x,y]=loop[i], tengah=Math.exp(-((x/(w*.7))**2));
      let col=mix('#ffd9c7','#f4b8ae',Math.max(0,1-v*2.6)**2*.7);
      if(y<yc) return mix(col,'#d8998c',.55*tengah*Math.exp(-(((v-.3)/.17)**2))*(v<1?1:0));
      return mix(col,'#eab6a6',.45*Math.exp(-((x/.0016)**2))*Math.sin(Math.PI*Math.min(1,v*1.4)));},kulit);
    // normal mengikuti permukaan wajah asli supaya sambungan tidak terlihat
    {const g=grp.children[grp.children.length-1].geometry, p=g.attributes.position, n=g.attributes.normal, o=J.head, h=.0015;
     for(let i=0;i<p.count;i++){const x=p.getX(i)+o[1], y=p.getY(i)+o[2];
       const v=V(faceZ(x-h,y)-faceZ(x+h,y),faceZ(x,y-h)-faceZ(x,y+h),2*h).normalize(); n.setXYZ(i,v.x,v.y,v.z);}}
    // garis tepi gelap seperti di referensi, tipis di sudut
    for(const f of buka<.0005?[top]:[top,bot]){
      add([...Array(7).keys()].map(j=>T.map(t=>{const q=j/6*Math.PI*2, r=.00005+.00015*k(t)**.3;
        return at(w*t,f(t)+Math.cos(q)*r,.0011+Math.sin(q)*r);})),()=>'#8c3c4a',dalam);
    }
    if(buka<.0005) return grp;
    // rongga mulut
    const tepi=T.map(t=>[w*t,top(t)]).concat(T.slice(0,-1).reverse().map(t=>[w*t,bot(t)]));
    const base=tepi.map(([x,y])=>faceZ(x,y)), cy=(top(0)+bot(0))/2;
    add(seq(8).map(v=>tepi.map(([x,y],i)=>{const s=v<.6?1+.12*Math.sin(v/.6*Math.PI/2):1.12*Math.cos((v-.6)/.4*Math.PI/2);
      return [x*s,cy+(y-cy)*s,base[i]-.0026-.011*Math.sin(v*Math.PI/2)+(v?0:.0006)];})),j=>mix('#8f4654','#4a1c28',j/8),dalam);
    // gigi: satu lengkung halus tanpa celah
    if(gigi){const U=seq(32,-lg,lg);
      add([0,.3,.65,.9,1].map(v=>U.map(t=>{const y=top(t)+.0006-v*(buka*gigi+.0006)*Math.sqrt(Math.max(0,1-(t/lg)**6*.85));
        return at(w*t,y,-.0024-.0028*t*t-(v>.9?.0006:0));})),j=>j?'#fdf8f5':'#e6d9d6',gigiMat);}
    // lidah: kubah lebar membulat
    if(!lidah) return grp;
    const X=seq(24,-1,1), D=seq(10), th=buka*lidah;
    add(D.map(v=>X.map(u=>{const t=u*.94, dasar=bot(t), x=w*t*.92,
        y=dasar-.0008+(th+.0008)*Math.sqrt(1-u*u)*Math.min(1,v*3)*(1-.2*v*v);
      return [x,y,faceZ(x,dasar)-.0034-.008*v];})),
      (j,i)=>mix(Math.abs(i-12)<1?'#c9737e':'#d9858d','#8a3c48',j/16),soft);
    return grp;
  };
  const netral={lebar:1.2,w:.0152,half:150,ref:72,oa:[39,31,39,50,60,66],ia:[75,69,65,66,69,66],ib:[75,69,65,66,69,66],ob:[147,144,134,117,93,66]};
  const shapes={
    Netral:netral,
    A:{...netral,w:.0158},
    E:{w:.0154,half:165,ref:80,oa:[35,33,36,42,49,55],ia:[48,48,49,51,53,55],ib:[128,125,114,98,78,55],ob:[155,152,140,118,90,55],gigi:.2,lg:.6,lidah:.46},
    I:{w:.01,half:95,ref:90,oa:[25,22,27,40,60,90],ia:[42,43,48,57,70,90],ib:[122,120,114,106,98,90],ob:[160,157,148,134,115,90],gigi:.2,lg:.6,lidah:.5},
    O:{w:.0096,half:103,ref:118,bulat:[120,92,72,110,115],gigi:.14,lg:.48,lidah:.53},
    U:{w:.008,half:86,ref:122,bulat:[120,90,86,103,122],gigi:.14,lg:.55,lidah:.53},
    Senyum:{w:.0156,half:152,ref:66,oa:[38,37,36,34,32,30],ia:[49,48,46,42,37,30],ib:[103,100,90,74,53,30],ob:[137,134,122,100,70,30],gigi:.6,lg:.93}};
  const mouths=Object.entries(shapes).map(([nama,o])=>{
    const m=mulut(o); m.name='mouth_'+nama; m.userData.label=nama; m.visible=nama==='Netral'; bones.head.add(m); return m;
  });
  /* telinga: satu permukaan utuh; depan menyatu ke kepala, belakang merenggang */
  const sideX=(y,z)=>{let w=.12;for(;w>.02;w-=.0002){let d=1;for(const p of headPrims)d=smin(d,dist(p,w,y,z),p.k);if(d<0)break;}return w;};
  // bentuk daun telinga diambil dari GLB referensi, ditempel mengikuti permukaan kepala
  const dec=(t,T)=>new T(Uint8Array.from(atob(t),c=>c.charCodeAt(0)).buffer);
  const EV=dec('8/jE8Vv/p/eh8yn/R/2T7on/Zfw875j/qPyy77j/Ofun74r/Kvyy7oj/KPsi8JT/x/rG8Jv/+Pmu8Hf/yvoO74j/7fJY/oj/Bfb/AYj/y/cVA5D/mfgOA7j/8vcXAgUANPgZAisANPiOAWkBTflcAjkAIfmoAX0BGvluAhoAd/kKAs8A1fmtA63/8PrPAhwA+fnYAfcA3PoVAmUAmPrDAdkA8/osAlAAovsNAkoA2vtcBKP/PvpIBI7/V/vKBIj/cf3AAvr/2vvgAhAAc/wVBLr/t/y3AXoA5P1PAccAB/16/wUCXfyP/qIC7vxVAJgBP/wk/38CVfy+AGgBP/y/AG0BK/vvAIsBmvtqANwBGfw2/gQDJ/zG/dcCt/sw/bcDmvtH/DsEUvt8/JgEhvud+xsF4ftO+64EJ/y7+vUELvxS+gEGwfmn+hoHbvv6+tMF7fgO+pkHX/kX+qQHtPi++YQHg/nr+CUIH/kf+wgHvPiB++8GqPi0+lUHZPhU+xAHY/o+/GgFJ/jm+9EGe/gH/KkGRvfK+7AGNfio+SQHX/f8+rcGrffZ+XoGPPde+ikGsPYs/DgGivbs/OQFavb9+5kFAPfU+hMGlvjc+BkHo/gp+WcHTPjn+JsFvPhS+OYFXfml9w0GuflS990F3vdw+dsFYPca+kAFxfYO+zAF//d/+bEENPe7+jEE1Pa8+44Djfes+ngDG/i4+eUDf/j/+JcEzvcc+tADG/my+OwDmfnQ+XIBTvmj+pwAPfit+ksCuvdc+zECpPem+/4B3PkL+oAAgvlL+moAW/mU+UYApfg0+4YAC/hZ+3UAK/jL+loAlffq+RQAc/cN+0QAD/cV+y4AMvi5+58AVvfI/KEAuPYm/W8APvcV/QEB/vah/bMAxPc0/PgAYvh3++4ABvdM/FsCUveE/IQBdfYu/vgBdvYc/dMCbfYZ/DwEKfaz/NsEC/YE/qEDBvYD/hMEI/Y2/w8DFfbJ/qsDOPb6/iwEhPbS/tEEUvYy/hsFH/bq/eAEFvZO/fYEPvbb/HcF0PZU/k4F/PYe/60Elvec/iUFxvaX/csFgvcC/TwGtfbd/BkGBfjJ/EwGz/fY/aMFwPdO/4EEcfdM/4sEePiR/s4EmvgJ/2AEZPjg/VgFmPno/aoESvrE/WIEKflw/TsFBPoU/QIFBvuV/RsEHvsY/woDXfpF/vsD3/m2/u4DKvkQ/wsExvmm/0YDYPopAJUCcvlaAN4CGvqlAEgCZPju/70D5vpCAVABUvgp/20ElfiaAP0C8fdiAHMDA/koATkCVPhDASwCTfdFAH8DBPjFAOsCO/fiAAMCiPc0AZoB0vZhAJUCx/akAIsBdPbm/+EC3fYbAIMDsvZ4ADYBXfbn/xUCSfZ//2kDyfZy/1oEK/b8/rACOPYm/rICWvZX//gBlfYc/z8Bs/Y9/60A8Pb4/bsAmvYM/6AA7vZN/FoApfav+gIA1vXy/DEAhPXH/U0A+fUs/mIAEfW1/j8AL/WM/yQARPTg/6X/k/Nu/4j//fUFAE4AMvRSAIj/3PTHAJH/hfTAAIj/dfUwAZ//j/XIAYj/0/UvAb3/ZfZXAFIAu/ba/8YAovYNADQB/fZdAqH/rfYrAIoA6fasAGkAKPdCATYA//ZhAQkAWfd2AVMAjPfcAf//J/fcAd3/jPdtAQQBR/jI9H//kfjb84L/afgj81j/L/kW85n/WPeF9WP/o/hE9ZL/lvjQ9Iz/b/m89Kn/ifpT9MH/y/m386j/FPpI87D/D/sI883/ofsp89//UftB8c3/pPm38qL/Z/rr8ar/m/mM8pv/fPkG8W3/rfuK8eT/Y/zx8P//Afwd8u3/8/vL76P/IfuI8KH/nPnG8X7/ePmG8HH/ePaP9Tn/KPez9Df/0/dc9Fv/efUF+Fn/ZfV390v/tPaF93T/LPaN92L/6vaV9mb/S/Y9+Hz/H/fm95D/rPZ6+JH/lfd29n3/+vfP97v/WPh29p7/tPh+9+P/zPj49/v/EfkH9+D/lPha+AEA+PhJ9r3/QPnS9bz/pPr49ND/LvgC9ov/uPr99e//Dfvw9Nz/5vq/9er/i/rK9v//QPvG9fH/Dvuk9Nb/9PsD9fP/IPxD9fz/5/mo9w8AaPuR9ygA2fnP9xIAGvni9wIADvtO+DAAmPpA+C0Aj/lQ+BoAC/qz+VUAnvlQ+T8AsPhW+S0A2Pie+BQAYvjT+TcAxfmX9uf/bfiu+AUAcPdw+er/Xfeg+Lf/3faj+dD/TPaT+a//2vXG+ab/Tfa6+Iv/2PV8+Zr/RfVX+9r/s/Wo+/r/U/WM/BEA4/Sy/TUAofTG/hIAffQM/g8AUvNG/qT/GPRh/7r/3/Pe/r//GvOK/on/v/Mb/dD/rPR8+9T/6fTK+rv/V/T/++H/oPMr/L//I/NS/Kj/EfM0/aX/6vIZ/Jv/zPLm/Yv/kvL//I7/XPOe+6j/XvT9+rj/zvT7+Zb/bfTk+Yz/jfV5+Gv/NfVV+F7/zfRW+Fj/oPTl+Gb/k/O2+pv/l/M2+o//W/Oq+pP/IvnZA4v/wf1c9JoK+/3k80IKgP2o9JMKGP5a9aQKkP209YQKMP0q9kIKqP0W9j0K7P2C9o0J8P299uUIh/2h9qwJvvxQ9icK9Py/9sAJqf0G964Id/3A9xYI1f0v+HQHq/16+DgHFv2c92gInfxb9woJMfyC9vIJZPzU9scJS/xe9zAJ/Psf94kJx/sQ+JwIKPuh9ywJl/uF9zwJiPvo9pEJxvqn9w0JvPxc+NIHSPy9+KUHpfuA+SYHHP0G+fcGufyH+ZgGWP0i+ZkGuf2p+NQGNP1f+TMGLv1Y+awFAf5n+L8FPP3m+N0Er/1P+N0E/f2N9wYEsv3G9+gD//2u984D/vzC+CYEb/0q+J8DxP3j97EDYv0U+acDFv2A+OoD2fzN+IUDL/1l+JUD1/yW+foEvfzT+TYGavuS+TIH8vmY+ecHdPom+RkIXPxf+pwFc/w6+sYFFPzJ+mkFlPzy+eAE5Psz+0QErvv0+iUDBvw2+mwDD/wv+iYDOPzV+VMDUfwl+ksEevxh+XgDk/w++dIDafy3+VMD6/yf+goDP/3f+XIDsP2J+a0Dbv6v+bsDyv3R+hADgv3X+gMD//vY+r0CZvww+5EC6vxm+3kCSf33+xMCAf0j/PMB+P3j+yQC6P0U/TkBSf1C/TQB2f2b/msAHv1j/psAb/20/e8Az/xK/ucAgvyO/RgBpv23/rYAL/20/o4Baf3j/qYBpP37/pUBHf4O/2cB//wE/xUC+Pyy/vgBf/wk/koCbfza/RUBIPxz/YkBEfww/W4BKfyV/YkCyPuU/OoB9/s1/OEBnvvN+10CmfvK+38Cs/uP+78DsfsS/KYDnPuA++AC7/ui+ucCzPvD+tcCyPtQ+4EC3fzk/G8Brv5D9NsKmf5n8wsKPP6H858JoP5R87UJqP4/87kIJP6S82cIQP8D804I5P5W85UH3P6e814GyP8t82YGAP7f80QHcv718wAGzv9M8/cFLf249OEF4ADn8skF7v+p8ooILwDS8h4HlgFS8ukGMQG48vMFmwHr8tkEhACA828EIgFL8zwEAgFM818E6QFW81gDlQHe8y8C2wDQ8xgDLQHZ854C3wAe9CoCSgFT9GoB/QDu9GcAXgB79OYBWgHX9EMA2AD99CgABgAY9f4A6P/B9OUBWf9s9REBIf9z9U0B1P4b9ckCV/5H9SoD1P1g9aUDf/0b9ZYEtP3k9cACOf7n9ZkB1f7b9dUAzf+I9UkAY/1u9qkBF/8G9ioAh/+79TcAt/2X9tYAjP5c9jIAJv6D9hYAfv6H9SMAnP5G9hQA0f678xkAa/+59RoABwBS9R8AawA59U4AfQAr9SQAM//I9C4Asf639C4AwP/V8zkAfP859DgACf5a8wUAQf/l8hoAvf5Q8g0AXP9x8hcAm/5Y8QoAMf8W8RMA/v/S7x4ALP618AoAlv7o7woAY/6t7/P/nv/a7xoAlP8E79P/rv7e7wkA4v6Q7pv/HP9B7or/ff5N9NoKmf7v9MwK3v7q9NgKo/7189EKiv/G8wULiP9t89UKz//M8hcKnAB68hwKUgFO8jcKLQCf8u8J3ABC8ssIFwCb8noIFACT8iAJbwB98kAIEgLy8RAIYALY8VIJYgLU8ZwIEgIn8v8GfALz8VwHRwKH8mgFVAMw8pQFZwP18VcGDASV8fkHhgTV8Q4GmwOy8U0HOwOx8SsJlgE/8j8K7wDs8uAK/ABc8xELTABc8wwLwQGj8skKYQNV8pMK/wIr8mcK7gK88VUJVAPp8RUKnwPG8b8JagSR8QsJTAWU8ecIdwSH8acICwaQ8UQI3wSU8RMHNAWB8QMILQa48QcGAwWU8QYHogak8c0GYQQL8m0FMAb28RAFBAVA8oQERwY68i4ELAhM8kAEtAYd8ogEwwbY8ZIF2war8YYH8wKp8soKUQLu8vEKnQOt8q8KAAOC89gKNAJw8/kKigL189YK7wE79NsKHQMh9KgKGARa9EsKKgR+85UKIATI8poK6gRr8kMKyQTr8nMK1QTT8boJxAXM8UMJUgaQ8s0JBwa28vEJEgYX8/4JOgV/80EKEASH9A4KqgOL9C8KFQXJ9GEJgQTF9EwJNQbk9EAJ8AVw9KgJEwc29F0JCgch9GQJzAYa9d8IaQO69MIJfAJ+9IsKkwGF9MgK2gHf9CIKZQGz9J4KfQHc8wIL+wDV9KAK2QDM8w4LCADF9NsKcQDe9MUKCABN9UsKvgAG9XAK8AA29dcJBgLV9PYIawLf9H8JhwEM9VgJYgNz9EYIhwOm9MwIKgSj9K8ImgRE9IoHGQW39IcI6QSS9DQIlwXP9G4I9wXh9FEIkQYC9QYIJAcn9ZgHaQfd9JYG9AY09W8IOAiv9ToHzQeR9UIIkgj39WkH3gc+9bsGdwVw9JAHyQRl9C4HOgU/9AYHXAU59AoHEAZD9KcGIgZj9GwG2AZf9CoG8waf9NAFYQeR9LwFqAeX9JoFKQjl9JUFRAjg9D0FzQiT9bsFGwms9TwFZwlE9qEFGAlI9owGuQmK9j0FVAmX9XYEJwrr9nYEpwnp9lcGZgrj99sElgpn+EEEAwpI96oFigpb+HMFHgqL9zQGfQoZ+AQGnwo9+AcGiAqf94YG5QpV+AcGnQnY9gAHFQo+98oGcQk+9pYHuwjs9fQHjgjj9dMHYgjW9fMHOgiN9U4IMwcv9cgIbgjn9I0Idwlb9fYHwQm+9PkHmwpf9V0HpQgH9LQI9QeK9OUIJweE84UJwAY287MJMgiN8/kIkgk/9BwIogmr8/wHzApB9BYHnQj48ngIrAjF8kQIWQlG8wwIHwvT9O8GeQpc87IGqwt49PkFHQuT86YFDArV8kwGnwsp9K8FpAsB9A0F5gs69KoEHgzf9IIFeQw/9TAFvws79UsGwAtX9V4GoAqz9FcHogrt9TgHJAtM9tMGsgob974GXgsY93oG+AsL9x8G7Qva9+MFRAw599QFTwvv9cgGsQsX9nQGOgzG9dwFPQyB98kFlQzC9o8FAQ3w9vAEKA0f95kEXQ3u9gQE8AwF9qQE2wyL9SgELwyK9CwE+Qyw9aMDfAzy9N0DEw3n9TsDdAwo9ccCgA0G98YCWw3f90gEbw0x9+ADhw1I95EDLw1S+JIEXw2S9kADmw1y92oDtA2c+HEDag0G+e8DQA2g+fMD3wz7+TYEmQ0A+iUDegzx+ZUE8wwY+ZwEhgw6+FgFMAy7+GIFSQvd+LMF4wos+WkF4AqP+QYFHgvI+RYFewth+VUFWwvC+oMEywp3+wwEZQuY+/YDmgs2/GkD2gyo+tEDCQxF+/QDawy3+1EDbQ0w+3kC+gx8++kCxA1b+lQC4A2Q+I4Ctg0q+VYD5Q10+XoC0w1w+CYC6A2g+QkC1A0u+XIB1g15+n8Big3E+pwCPQx1/MQCUw3L++gBhQxg/IMC0Qv0/JACxQop/KcDkwqe+98DNQoQ/G4DdgrW+voC9AkD/NICRwpD/H0D7grR/DQDwAmk/AwD8Ane/B0DDwoy/fYCHAp5+yUCgwqo+jUCIwpu+0EBPQpI+yoBHQnK/HQCDAmn/PQBOwkj/c8COAll/ckC7QjE/ZIClQkl/mcCbAlp/jcCMwrW/Y4CVAo+/h0C5grr/SwC7Aqw/XECMAvT/SsCHAwg/QsCDg2Y/DoBMw1I/FcBzAwc/cQAcw3b+xkBXwyA/QgBOQ0e/Pj/KQ1D/Nj/hA3C+7sAqA21+qQAZA1B++j/YQ0C/NP/8Qzf/AMAXw5P/dD/Vg73+9D/PQ9+/M//yxBA/KL/pA8W+9D/eQ4I+9P/vg5c+tj/8Q8A+8j/EBE0/Y3/eBG9/Ij/VBFq/I3/QhHy+pr/lRFS+43/uhH5+on/7xCk+qj/GxFH+qL/txFG+oz/jA9q+d7/gRDa+Lf/ShE5+Zv/Xw3x+PT/Bg4H+eD/VA9w+OP/kQ/x99r/IxGR+J7/HBCr98D/RQ8f9+L/Cw6u9+3/7Q1f9+//Ug54+OX/YQ0O+O7/CQ3Q9/3/yA2T9vz/Iw4O9gAACxAU9q//TxCe9Zr/IxEa9oj/+hDW9Yj/bBBM9Y7/QhFr9oj/mBH694n/txDu9p//EBCp9Iz/tw9k9bD/rA4P9vj/5g6Z9MX/pA/q84j/Rw519QAADw8k9Kz/2A2Q9Pr/sw6B86X//Q4n84j/ng+S84j/1Q3y8rb/Fg2F8/v/lA2P8rD/owz98xUAJA1A9A4AYQ219QYA0AyA9QoACwwW9h8Aiwwn9Q0AOQ1Y+BYAvQy79tAAZwyp9g8AUwxx9k0Aywva9SYApAuX9SEAzQtk9RUAVwtH9R0AowtL8ysAxAri9DgAOgsk9WQAcQpG9BUBNwph9DsAeQkh9FYACgpl9GwAFgnY88wAkwlI808AuQiy81kAtwjl820A5gey82sAtwda82EA7Aad818ANAeo830AgAai82EA4QUr81oAcQae85IAtAWr81sAigY/83YBkgVX8zUBbAf48iACiAd98+wAHAjj8noChQhK86wB3ggW808CkAlx8+4BXQk3800C/AkA9CwBdwoO9IUBTAtj9NUB7QoE9BsCmAsW9f0AHgxg9WgBAAzt9BoCkQx69VUCrQwW9y8A/Qx09sIBXg0j9/ABkw1l9z0ChQ1w9wwCUQ1N95ABeQ0X+BoBxAxA9xgASQ0z+HUAsQ0A+QkB2A0o+joBlQ2N+0sByg3P+lsBdw34+f//fg1H+uz/cQ2a+QYAnQ2w+tb/Yw2P+On/Xf8T9b4KpP9L9YEKIQCC9TwJVgBq9ckJ9QAl9c0I5QEK9VoIgQBZ9doIkQH39JMIHAOh9XsHOgKw9HQITQKu9GQIVAPz9S8HRwON9OkHeASI9FAHnASf9aYG5AKC9DAIvAUm9TgGzAYR9aAFmwVz9pEF6AQE9j8GMwTw9hwGCAUx93QFmgWL9+ME0wTh9wUFDQY4+DMEsgWr+PsDDgel+HMDHAdV+fUCuQYM94YE8gXA+fQC7QVx9e4F3AbC9p8EFgcd9t4ERQjH9vkDuweY9eMEEgdI9V4F0geE9eYETAgt9fMEqgh29gcEfgnX9SsEnQnf9T8EJAlf9ZcEtQgf9fQE4Pzu9EwKuvxT9VAKUPyH9R4Kd/wD9esJ9/vm9eYJqvvN9bAJJPz69E4JPvs+9m4JafuQ9eAICftG9kQJpvq/9gQJPfun9X8If/tp9Q4IKfzd9AkIxvyS9L0J7/xG9LkIcv3782gIIf0p9AcJ1Pxx9OIH6Pxt9LQHJf2e9FMGivys9LIHmPtj9WwHbP119EoGQf0Z9F8JWv0T9KIJu/wx9WUFGf3I9dIDAPxH9YYGj/xr9SMFL/yI9WUFSvvR9WgG2vov9nAGCPvc9VIHlfss9uQEC/sm9gUGE/tY9k8Fl/vr9WIFqv3Y9fYC+Pw59jADNv1D9q0C2/yP9okCC/3F9mYBRfwB92UCr/3u9hYAffy39s8Cpvxg9lEDHvzs9ucCifui9hsEQft59rYEbPtQ9wUDRvtX9vME6vqy9rMEj/rh9vEET/p09ygEgPl695QGy/p/93gD1fm/914Effkf+EEEHfl9+EUE6vlk+DIDvfq39yoD4Ppv+K0BhflJ+V4CdPpK+eEAtfoq+UMADPv1+EwAwvtC+GkAnvt7+DIA9vv79iUAMPwX9yQAFPwT+CIApfyt9xcApfvf92kBLfsB+PcBGPvN938CM/wC94wCGPxs94gB0fyI9y8AM/1B9xYAgv0G9zwAqPxY9iYACv2K9SIAlv2w9SgA+/uh9QAAvfs19gcAvPyv9AQAxf0j9ScA7P0B9A0Adf2a9BMAAP7i9R4AVf6g9IgEN/9m9OgDQ/8B9MkEO/+v9DIDM//i9LgCuf9d9EMDzf849IoD+QL78mwD0AJV85YCqwNs87IBpwOd8zoBbgP486cAJgKM9F8AvwJY9FgAWQJ49FYApAL481IAQgL9800AnQG/9E8AVAFs9DIApwG+8mQAwQBB9DcA0ABQ808AkgDu8kYAFAEm8kkAgwAw8S0Awf878h8AFQJT8m0ARwE+8UIAvAIY82IAwAJT8nMADAMq82MArAOM81gAmQP181wAPQMk9HcAVgTO82QAiASn87EAywRV80sBGgWp810AkwQQ8xwCtgXU8ncCzQWa8iEDWgax8r4CkwaS8hsDCwac8goDTAW18vQC1QOh8skDFATr8sYCYARH8qUE4gNq8ncESAQJ81MCRAQ+87sB+QLN8vUDkQe68iYJWQhi8ikIhAdT8t0IMAb88WYJpgft8e0HHgbJ8f4IMAmw8owH0Anr8gUH/QhK8uQGPwr08o4E+gpp82UFiQgb8uwGdgmK8lcFQgfC8dMHqAat8ZAG4gfr8QUG4whD8vwF3whN8vQE4Ahe8o0EIgor8x4Djwns8jUD2wiY8q0DIgdv8pIDqwcI8goFBwbQ898JRgcJ82oJFgVB81YAdAS+8moANATY81sARAYY8XwA3QU98X0ARQPQ8XoA/QOM8XwA6wQu8YIAqwSO8HcAawQk8X0AXAZJ8IQAngYD8nEAGwcM8nEA6Qc28W4ADQiA8mkAKAhL82AAqgjO8mAANwnl8VYAIQm+8VgAvAdF8EIAeAgq8AsApgd679T/XgbJ7zIAlQf37pf/CwgD74v/hwas7x0AFwb27sb/HQfV7pb/AwVA7wUAvwTN7s3/wwWf7qL/ygSL7qv/oQPd718AvQNw8GcARQPv8G4AhQKf8WwA8AL28GsA0ALi71oAZwJc8WUACgLr70oADQFg8T0AzAF/7yQALQFR8DcAWwAD8CMAiQBG8CgADQB78SUApP8Q8ycAUgCi80UADgDx8z0A/P9R9DYArwIG7oj/SAMO7oj/CAQ+7pH/OgN/7rn/JwN+7zgA8gL47vb/aAL47vP/NwJ67y8AVgGO7yEAngDt7tj/lQGA7rf/2gFD7p//xf+Y7q7/OQC57sD/WwA17pH/8QAE7oj/lgEP7on/aQHf7Yj/kQj47oj/NQmC75b/6gjp79T/8gvf8JP/Pgoq8Kn/GQtY8JD/0Qni8AUA8Qjs8EAA5Akq8koAVQq98kcAeQrB8S0A6AoJ9C0AtgpV9C8AdgzA9A8AawyI8u//2gtk8ggAqgsF8y0Apwtk8cj/JQvq8L3/cwuk8Jj/Jw2Q8Yr/eAym8bD/hQ0A8pP/MQ6H8o//8xEP+Yj/xBBt/oj/WA6+AJv/GA9DAJH/Yw3sALH/IA0QAM7/7A7l/6D/bA8B/6X/cAzNAM3/wgvj/tT/kgst/9b/eA3u/tH/IAxr/tT/Qg5u/tD/8g54/rz//A7G/cf/tgx4/dX/zQw9/dj/dQzx/dL/8gtg/ub/JQzu/aUAWgzb/eb/9wzf/HcA9Qze/DsA1QvK/WIBAwtm/ocBBAzz/d0AlQt4/oAAjQqk/osBGArT/o4BFwuz/t8AqApQ/zAAQAoG/y8BTgsq/9r/bwvX/vL/CQvQ/9j/kQqU/+7/PAoOAOD/kgkbAOz/4wgWACoA3ggt/mgCpQjy/tEBIAhb/3oBCgl5/xYBrwnB/0wAsQkAAPv/ignW/0AAywey/yQBOwjn/uUBCQeN/3gBKgcQ/9ABsAWc/uQB7QU6/8oBwAVS/7QBJgVa/7AB9wMe/7UB0wRh/tIBOAQf/r4BXQeJ/hMCvQaB/gIC7ge2/U4CaQX2/ckBEAar/aQBzgbG/fgBzQaE/acBnQhC/WkCrgdT/csBJQgp/c8B4wi4/K8BXAlZ/IsBogjf/JkBtgjP/M4AVAkx/M4Asgiu/K4Afwk7/OYAxQn0+ykB/QmG+wMBbwrZ+j8BjQlG+psBuQnv+kEBaQqW+lUBOAnU+e0BJwiB+XsCagiP+rwBJQd1+iQCLQgd+3gB6wfR+xwBsQZa+5YBQgcw/AEBHQjV/KQAiAcL/Y8AAQgI/a4AGQfs/JwAGwZv+20BOQdc/W4BZwc2/bYAngZD/XsAaQZX/NsAJgZa/XAA+ASG/XIAwQWO/QYBZgTd/XgBnQVa/XAAPgWs+w4B4wUv/OEAgwV9+zYBhQYC+90BNAZa+mwCvAel+YoCzwX7+cECLAgM+cECFwgt+EkDPwkW+VQCRwon+fcBsAlT+QwCEwqu+EYCvgjR9z0DNgpO9xEDyQiE92YD2Qew96UDTQgi98cDQAch9zUEDwrM9mYDYAoX9zIDzwkf9vcDCApk9skDUwrS9oYDogqG9xkDzQpW+GACzAod+KECwgo1+BsD4ArT+IECxwqg+bcB1Aq8+bQBtwoF+nACnwqJ+nkB5Qoq+e8BoQpA+kQD1gqv+mkEtArH+aID0Qo6+nUEAAsK+t8EzQp/+bUEpwp3+MgDswoh+eEDwgon+TgDx/4g7oj/5P1E7oj/UP3P7pL/1/3t7qD/xP247+P/Svyn8PT/U/1W8AkA2Pxx8QMAAPx68u3/rv3y8AkA1P158AoAFf6p8QgA9/0X8gEAav068gQAif3f8gAAsfyJ8///Xv2x8wQA4f2w8wcA7Pt28+f/iPsM9N7/ZPyX8/b/AfwG8+v/mPuv8t7/zvxs8v//hgof86kEtQpS8/4DnwqI89ACIgvV8w0DjQtL9JgCVQvE8xAECwxl9PoDDQyz9OMCd/q99r0Ixfog9iYISvrP9pcI1/ln9zkIwvqa9xwJ5PpN+K8Ih/oN+NoIGPoi+LEIrvkH+FsIGflN+IUHYfkt+AII2PkW900HK/rB9oIGVPp/9gMHt/ou9vsGvPog9nYHSPud9b0HBfrV+GkIDvnO+MYH1viR+EIHO/nh9xIH9fh8+akH5Pol+ecHd/q0+HMIqfqi+HMIGPt/+HIIV/uP+EYIuf549ZIKQv+G9VgKIf/j9csJBgCO9e8Iv/+q9aYJlf/H9QcJtP4r9o4J4v4p9iAJbf5I9pIJOf4J9hIKbv7D9VAKR/6f9XoKI/7q9osIq/6Q97MHj/529sUIHv8s9sQIef9J96YHSwBI9loIlf/W9dUIYQF19tUHbAHs9nUH8AFY960GFQIF9xkH1gEA9u0HVAPx9osG1QNC9woGoQL+9YUHhQIG9pEHSgCP9cEIHwAE98UHKAEz9/EGIAA292MHLwEj93kGJQHh9q8FNf9s94UHKP+A91EHmf6s96MHXP7m92wHi/7g9yYHXf4g+HQGL/5I+IYGQP4V+LgFxv5t910FNv5x91EE3f7v9pUEhf449wwEcP5x9+wDMf43+OgD3v5c+BsEyP4Z9xAEIP/J9lIE2f8J90MEUf969y0EMf+E+AkEkf+U+aEDVf4l+dwDQ/5S+nMDZP6U+5gCsP6F+7QCbP9n+74Cy/4r+wsDmf+G+2sCef+d+kADrP/0+v8Civ6w+cMDV/8F+ecDqP7F+xACUv7b+xkCzf4f/FIBOv44/KYBqf/i+zcBKv7F/EcByv66/ZsAGP9k/YQAtP+O/UoAb//x/IMALf9S/OkAc/8S/AUB+P++/H8AVQDz/S4AAgBy/lMAxABK/mcAVQEt/pgAnwHM/VIAQgGz/UsAqgBF/VAAzgCo/LAAsQBK/OoA2wFj/XcA0gHI/MUAcwHV+58BSQId/ZkAGAIf/C8BlALp/K8AvAEH/FkB5AB9+xMCOgEa+yACwAC/+7EBNABP+5ECYgHI+isCtwLq+m8B2QLR+w0BLAPk+/oAwAIi+rgBJwNr+nQBxgG5+WwCYgJh+UEC0QNO+mYBggE1+loCVwA8+W0DGwG1+cwC2/+w+OAD9f/M+WMDXQD79/0D2QCL+IID6v8H+BcEGgLK+LQCiQH5920DEgEC9/wDvgFM95kDEwKc9skD2wKp9+gCUQNo+FkCswKg+HoClQMK+fYBOgOK+c0BSQTa+ZYBUARt+mEBwwM5+dgBngOI+F4C5QME/O0AFATs+/UAegUN+3wBYwRn/MsAPARI/XsAuQMw/YkA1gI5/OwASwLd/LwAEQKK/WwAsQK8/WEAfQL1/YkAWwLn/WwA5wEv/hUBGAJl/nEBYQPK/aIAmgIw/lsBswOY/WkAoQMP/pEBWASm/aQA+AO//coASgMM/l4BkQT0/aIBkQOT/rMBtgQ3/skB9AJ7/p8B3wFS/lMB9/5y9+gFU/+29tYELv9w960Gof8595wGkf/u9qcFUgAm9+oG0//i9tEFXgBN9t0EfQDc9ugFOQA/9r8EKAFN9nwElP+b9vME5v9l9poEWv/69jUEtv++9lQEtf+L9n8EGgC/9xsERAG69voDcwFW9iIEsQA99oQE0gEj94EFpwJQ9zcESgHK9mEFHgJk980FhwL59ooDSAPU94ED3wJd90oDCwPQ95cEpQM6+NwD2gK298YFYAME+BYF2ANN+I8EzQKI9zEGkQOV9+AFvQPj93QFKQQg+BIFkwSC+HUE5QNT+G8EuATa+PEDGgXO+AUETgTS+HMD2AR0+e4CJwW7+csCUQUx+ZgDfwUD+qACrgVW+l0ChwV1+UkDXQUE+cQDrAQ++MME7P/E+4cBCAD2+xIB1P8h/OgAW/64/ncAc/6k/lgAyf6S/koApP+M/lUAWv+3/pEAZgB3/psAFf/U/u0Ax//T/iwBEv8H/0gBk/+J/1kBUgCl/h4B7gBx/gsBFgG6/l4BewAT/1kBcgHy/msBQAIQAGwBcgI5/4cBNwFEAFIBkgAcAFIB8/9RAE4B4wB3AD4BnAFpAEkBIwKiAAEBHwEnAY8AIQNfADABtgNkABMBtgSOALAAGgOS/4wB9QQtACIBbAP7/3QBaQOr/5EBOwRX/60BJwSz/5IBEwbu/zsBXQXU/20BegbU/z8BwARZ/7IBxQJ1/4sBggjq/XICmAiw/YMCGAPJ990C9wP7+BwCcAR6+RoCqwT3+cgB7gS1+msB5QRF+rQBvw+T/bP/ExDX/aX/EBAb/47/v/ZT9ln/t/bK9Uz/TvfJ9WX/wPfl9Xj/b/cHANIDb/fK/xcESfde/3sEtP6S/3AB2v47AGEBk/6SAEUBiv78/kQB4/4yAdIAVv6AAZQAtP+8AB8BTgDwAOgAQQAuAaoA8v8RAvb/V//OASEA1f4DAgsAoP68Auz/B/+FA9b/qv+jAuX/2v/8A8z/3/8zAu7/ugDSAfT/MgE9At3/KgGPARUAqwGZAfz/rwJyAfT/RwFFA83/lwIUA9H/JwMfAt3/PAOyA9D/SgNQAfn/9wN1Atv/YwTIAt7/zwOhAef/cQNkAe//UgX+AuP/0gbfA8//6AVUAuX/SwU1Ae7/zwXtAPX/fQZwA+T/BAfJAeX/nQdyBKb/+AZqA+b/EgiWA8n/oQg2BKD/LgdeAuT/awg8A9X/ighhAuL/DglABJb/QQcnBYj/kQbNBKH/3QnaA5n/uwHEBYn/CgLjBKr/xgDdBKb/RwFNBZn/JQCqBYr/FgB9BLb/o/0vBY//7f4oBZf/C/+wBKn/vP0fBL//5v70A8z/owAaBMP/3wAaBMP/tgKpA83/VQIMBMr/vgLJBLD/cgMmBaL/uAONBL3/agXgA93/bgTtBKv/xQOPBY//QwVEBZX/2gUhBZj/NAJbAR0AYQQnAfz/9AT8AA4A2gXiAP7/WAWtAGAAiAa8AP//ZwelAPP/+QaTAAwAvQfj/9kAGAhLAeT/2wZDAIsAXQhkAPX/yAebAeL/wwjmAOD/TQk5AuH/LApYAd3/SAl4AOT/+AaGAef/nwfyAeP/2gbX/ysB3AhDAPf/lAmTAtj/2AonA6P/ogk4A7v/TArMANz/2grkANr/FwxtAqL/zAqdArv/AgyRAcP/BAzsAo//+Ax9Aaz/qAyaAov/RQ1ZAoj/vg0kAoj//g3CAYj/+A1AAZf/lQv0Apn/nwtMA4n/ewulA4j/sQWTBLb/ywXWA9z/',Int16Array), EI=dec('AQAAANQAAgADAAYAAwAFAAYABQADAOcABQAKAAYABQAJAAoABwAFAOcABQAHAAkACQDqAAoADADJAA0ADQDJAA4ADwDJAM8AyQAPABQAyQAUAA4ADwAQABIADwASABQAFQASABMADgAUABYADgAWAA0AFgAUABcAFwAUABIAGAASABUAEgAYABoAEgAbABcAEgAaABkAEgAZABsAGwAZABwAFwAbACEAHAAhABsAHQAXACIAIgAXACEAHwAXAB0AFwAfAB4AHQAiAB8AHwAiAMoGIQDNBiIAIgDNBsoGzQYhACAAIAAhABwAJwAkACMAJgAlACgAKAAlACcAKQAnACMAJwApACoAJwAqACwAKQAjACoAKgAjABwAKgAcACwAHAArACwALACUACgALAAoACcAmwAsACsAKACUACYALQAmAJQALQCUAJMAMQAtAJMALwAtADEALQCiAS4ALQAvAKIBowGiAaUBogEvADAAogEwAKUBLwAxADAAMAAxADIAMQA3ADIAMwAyAHYBMgA1AHYBNQAyADcAQAA3ADEANgA3ADwAPAA3AEAANgA5AHIBNgByATcAPAA5ADYAOQA4ADsAPAA+ADkAOQA+ADgAPgA8AD0APQA8AEAAkgBAADEAPQBAAJIAkgBCAD0AQgA/AD0APQA/AD4APwBCAEEAQQBDAD8APwBDAD4APgBDADgAOABEADoARAA4AEMARABDAEUARQBDAEcAQwCHAEgASACHAEkASABLAEMAQwBLAEcASwBIAEoARQBHAEYARQBGAEQATABEAEYATQBEAEwATABGAE8ATwBGAE4ATgBGAFIAUQBQAPIDUABPAPID8wPyA08AUgBGAEcATgBSAFMAUgBHAFMAUwBVAE4ARwBLAFQARwBUAFMAVABLAEoAUwBUAFYAdwBUAEoAdgBUAHcAVwBUAHYAVABXAFYAWwBWAFgAWwBZAFYAUwBWAFUAVgBZAFUAVQBZAFwAWQBbAPgDWQD4A1wAXQBeAGIA+QNdAGIAXQD4A18AXwD4A1sAWwBYAGAAXwBbAGAAXwBgAF0AXQBgAF4AYABYAFYAYABWAFcAcABgAGEAcQBgAHAAYABxAF4AEAFiAGMAYwBiAF4AZQBjAF4AZQBeAHEAFAFjAGUAZQBmAGcAZQBrAGYAZQBnABQBFAFnAGgAZwBmAGkAaABnAGkAaQBmAGsAaQBsAGoAaQBrAGwAawBwAGwAbAC2AGoAtgBsAG0AbwBsALQAtABsAG4AbABvAG0AbgBsAHAAbgBwAHMAcQBrAGUAcQBwAGsAcABhAHIAcAByAHMAcgBhAGAAcgBgAFcAbgBzAHIAdgByAFcAcgB2AHUAdQBuAHIAbgB1AHQAswBuAHQAbgCzALQAdAB1ALAAdQB2AHgAdQB4ALAAdgB3AHgAeAB3AHkAeQB3AIAAsAB4AHoAeAB5AHsAeAB7AHoAewB8AK0AfAB7AHkAfAB5AH8AfQB8AH8AgAB/AHkAgQCAAHcAgACBAH4AgAB+AH8AgQB3AEoAfwB+AH0AggB+AIUAggCEAIMAggCDAH0AhQBJAIcASQCFAH4ASQB+AEgASAB+AIEASACBAEoAhwCGAIUAhgCHAEMAhgBDAEEAiACGAEEAhgCIAIkAiABBAI4AjgBBAEIAiACOAIkAjgCMAIkAhgCJAIQAhgCEAIUAhQCEAIIAiQCMAIQAiwCEAIoAhACeAIoAhACMAI0AhACNAJ4AjgCPAJYAjgCWAIwAkQCPAI4AkQCOAEIAkQBCAJIAjwCRAJIAjwCSAJAAkgCTAJAAkwCSADEAkACTAJQAlQCQAJQAkACVAI8AjwCVAJYAlgCVAJQAlgCXAIwAmQCWAJQAlgCYAJcAlgCZAJgAmQCUACwAmQAsAJsAmgCYAJkAmQCbAJoAmwArAJ0AnQArABwAnQAcABkAnQAZABoAnQAaAJsAmwAaAKEAoQAaABgAoQAYABMAmwChAJ8AmgCbAJ8AmgCfAKAAmgCgAJwAmACaAJwAmACcAJcAlwCcAI0AjQCcAJ4AjACXAI0AigCeAJwAigCcAKAAoACfAKQApACfAKEAogCkAKEAoACkAKYAEQCkAKIApgCkABEAoACmAKUAoAClAKMApgDRAKUApQCoAKcAqAClANEApwCoAKkAqwCoAM4ArACoAKsAyACrAMcAqwDIAKwArADIALEAqACsAKkAqQCsAHoArwB6AKwApwCpAKoAqQB6AK0ArQB6AHsAfACpAK0AqQB8AKoAfACuAKoArgB8AH0AegCvALAAdACwAK8AsQCvAKwAdACvALEAdACxALIAdACyALMAsQDIALIAswCyAMgAswC1ALQAbQBvALQAtAC1ALoAtQCzALwAtAC6AG0AugC1ALwAuABtALoAtgBtALgAtgC4AB8BtgAfAWoAtwBqAB8BagC3AGkAtwAfAR4BtwAeARsBtwAbARoBtwAaARkBuAC6ALkAuQAhASABuQC6ALsAuwC6ALwAuQC7ACMBuQAjASEBuwAiASMBvwC8ALMAvAAiAbsAvQDAAL4AvQC/AMEAvQDBAMIAvQDCAMAAvwC9ALwAwwDBAL8AvwDGAMUAvwDFAMMADADEAMMADADDAMUADADFAMkAxgC/ALMAswDHAMYAxwCzAMgAxgDHAMoAxwDLAMoAxgDKAMsAxgDLAMkAywDHAKsAzADLAKsAqwDOAMwAzADNAMsAzgCoANEAzgAPAMwAzAAPAM8A0ADMAM8A0ADPAMkAzADQAM0AEAAPAM4AEADOANEAzQDQAMkAywDNAMkAyQDFAMYAEADRAKYAEACmABIApgARABIAEQCiAKEAEQChABMAEQATABIAEwAYABUA7AABANQA7ADUAO0A1gDtANIA7QDTANIA0wDtANQA1AAAANUA1QAAAOkA1ADVANMA4ADVAOIA0wDYANIA2wDVAOAA0wDVANgA2ADVANkA2QDVANsA0gCPBtYAjwbSANcA1wDSANgA2gDZANsA2wDcANoA3ADbAOAA3ADdANoA/wDaAAYBBgHaAN0A3QDcAN8A3ADgAN8A4QDgAOIA4ADhAN8A1QDpAOIA4gDpAOEACQDpAAAACQAAAOMA3wDkAN0A3QDkAOYA3QDmAGYF5ADfAFUF3wDhAOgA5ABVBeUAVQXfAOcA5wADAAQA5wAEAFUF5wDfAAcA3wDoAAcABwDoAAkA6AAIAAkACADoAOEACADhAOkACADpAAkACQDjAOoAjQbrAOwAjgaNBtYA7ADtAI0GjQbtANYA8QDuAO8A8ADxAPIA9ADwAPIA8AD0APUA8AD1APMA9wD0APYA9AD3ABgB9QD0ABgB9wD2APgA+QD3AP0A/QD3APgA+QAMAfoA+QD6APwA+QD7AAkB+QAJAQwB+wD5AP0A/QAAAf4AFQH7AP0A/QD+ABUB1wD+AAAB/gDXANgA/gDYANkA/gDZAP8AjwbXAAAB/wABAf4A/wDZANoAAgH/AAYB/wACAQUBAQH/AAMBAwH/AAUBBQECAQYBBwEFAQYBBwEIAQUBBQEIAQ0EAwEFAQEBBQENBA4EAQEFAQoBBAEBAQoB/gMKAQUBCQEEAQoBCwEJAQoBCwEKAQ4BDQEOAQoBDQH6Aw4BCwERAQ8BCwEOAREBCwEPAQwBEQEOAfoDEAH6A2IAYgD6A/sDEAERAfoDEQEQAWMAEQFjAGQA+QNiAPsDEQFkABMBEQETAQ8BEwFkABIBEgFkAGMAEgFjABQBEgEUAWgAEwESAWgADAEPARMBEwH8APoAEwH6AAwBDAEJAQsBFgH8ABMB+wAVAQkBCQEVAQQBBAEVAf4AAQEEAf4AFgETAWgAFgFoAPkAFgH5APwAFwFoAGkAaAAYAfkAaAAXARgB+QAYAfcAGAEXARkBGgEYARkBFwFpABkBGQFpALcAHQEaARsBGwEeASoBIAEfAbgAIAG4ALkAHgEfASABIAEhASMBJgEiAbwAIgEmASMBJgG8ACUBJQG8AL0AJQG9AL4AIwEmASQBvgAmASUBJAEmAScBJwEmAb4AJwELACQBJAEoASMBIwEoASABIAEoAR4BHgEoASsBKgEeASkBKwEpAR4BKwEoASwBKAEuASwBLAEuAS0BJAEuASgBLwEtAS4BLwEuATEBMAEkAQsAJAEwAS4BMQEuATABMgEtAS8BLQEyASwBLAEzASsBMwEsAToBOgEsATIBKwEzASkBKQEzASoBMwE1ASoBNQEzAToBKgE0ARsBNAEqATUBGwE0ATUBGwE1ATcBHQEbATcBHQEcARoBHQE3ATYBHAEdAfEA8QAdATYBHAH1ABoB9QAcAfMAGgH1ABgB8wAcAfEA8wDxAPAA8QA2Ae4A7gA2ATcB7gA3Ae8ANwE4Ae8AOAE3ATkBNQE5ATcBOwE5ATUBNQE6ATsBOgE8ATsBOgEyAS8BOgEvATwBFwAeABYAHgA9ARYAFgA9AQ0AuQNAAUIBQgFAAUEBQwFCAUQBQgFDAboDRAFFAUcBRwFDAUQBQwFIAboDSAFDAUcBSgFHAUYBRwFKAUkBSgFLAU4BSgFOAU8BTAFNAUsBTgFLAU0BTgFNAVwBTgFcAVkBVAFPAU4BSgFPAUkBUgFPAVQBTwFSAVMBTwFTAVEBTwFRAUgBTwFIAUkBRwFJAUgBSAFQAbsDSAG7A7oDUQFQAUgBUAFRAVMBUAFTAVcBUgFUAVMBUwFUAVYBUwFWAVUBUwFVAVcBUAFXAb0DVQF0BVcBVQFWAXUFdAVVAVgBVgFUAXUFVwF0BcMDVAFOAVkBVAFZAVoBWwFUAVoBWgFcAVsBWQFcAVoBXAFNAV4BXgFNAV8BXgFgAVwBXAFgAV0BYAFeAWIBYAFiAWEBYgFjAWEBYgFkAWMBZgFkAWUBZAFmAWMBZgFlAWcBZwFqAWYBZgFpAW4BaQFmAWoBagFrAWkBawFuAWkBbgFsAWYBZgFsAWgBbgFtAWwBbQFuAWsBbAFtAWgBaAFtAW8BaAFvAWYBZgFvAWMBfwFvAW0BYQFjAW8BcAFhAW8BYQFwAWABYAFwAV0BXQFwAVsBXQFbAVwBWwFxAYYFcQFbATcAWwFwATUAWwE1ADcANwByAXEBcgFzAXEBNQB1AXQBNQB0AXYBMwB2ATQAdQE1AHABdQFwAW8BdAF1AW8BdAFvAXcBdAF3AXYBdgF3ATQAfQF3AW8BfQFvAX8BMwA0AHcBdwF9ATMAMwB4ATIAMgB4ATAAMAB4AaQBpQEwAKQBpAF4AXsBewF4ATMAeQGkAXsBpwF5AXsBfAF7AXoBegF7ATMAfAGAAXsBfAF6AX0BfQF6ATMAgAF8AX4BfQF/AXwBfAF/AX4BfgF/AW0BfgFtAWsBgAF+AWsBawGCAYABggFrAYMBgAGBAXsBgwGEAYYBgwGGAYIBgAGCAYEBggGGAYEBiQGBAYYBgQGJAYcBgQGHAXsBewGHAacBiAGHAYkBiQGGAYoBiQGKAYgBiAGKAYsBiwGKAY0BigGGAYwBjAHSBYoBigHSBY0BiwGNAY4BkQGNAV0GjQGRAY4BkAGRAY8BjwGUAZABkAGTAZEBkAGSAZwBkgGQAZQBlAGVAZIBlQGWAZoBlgGVAZcBmAGWBiUAmAElAJcBlgGXASUAlgElAJoBJQCZAZoBmQElACYAmQEmAJoBJgAtAJsBJgCbAZoBlQGaAZsBkgGVAZsBkgGbAZwBnAGbAZ0BkAGcAZMBngGcAZ0BkwGcAZ4BngGdAZ8BnwGdAZsBnwGgAZ4BoAGfAaIBogGfAS4ALgCfAS0ALQCfAZsBngGgAaEBngGhAaoBngGqAZMBoAGiAaEBowGlAaQBpgGjAaQBpAF5AaYBpgF5AaMBowF5AagBowGoAakBpwGoAXkBowGpAaIBpwGHAagBqAGHAYgBqAGIAaEBqAGhAakBogGpAaEBoQGIAYsBoQGLAaoBqgGLAY4BkwGqAZEBkQGqAY4B+wH4AT4B+wE+AT8B+wE/AawBPgH4AUABrAE/Aa4B+wGsAf4BrwGuAa0BrwGxAboBrwG6Aa4BsAGyAa8BrwGyAbEBsQGyAbMBuwGxAbQBswGyAbABsAG1AbMBtwGzAbYBtwG0AbMBswG0AbEBtAG3Ab8BtAG9AbsBsQG7AboBuQG9AbQBugEFAgMCugG7AQUCvAG7Ab0BvAEFArsBvgG9AbkBvQELArwBCwK9AUcERwS9Ab4BwAG+AcEBwQG+AbkBwQG5AbQBvgHAAcIBwQG0Ab8BwAHBAcMBwgHAAcMBHATCAcMBwwHBAcQBxAHBAb8BxAHGAcUBxAHFAcMBwwHFAcYBwwHGAR8ExgHHASAExgEgBB8ExgHIAccByAHGAckBxwHIASUEyAHJAeMByQEZBM0ByAHKASUEygHIASYEJgTIAcsBywHIAeMBzAHjAc0BzQHjAckBzAHNAc4B0AHNARgEzwHNAdABzQHPAc4B0AHRAdUB0AHVAc8BzgHPAdUBzgHVAdYB1QHYAdwB1gHVAdwB1gHZAdoB1gHcAdkB3AHdAd8B2QHcAd8B2QHfAeEB3wHeAeUB3wHlAeEB5QHeAeYB2QHhAdoB4gHhAeUB2gHXAdYB1gHXAc4B2gHhAeIB2gHiAdcB1wHiAeMBzgHXAeMBzAHOAeMB5AHjAeIB4wHkAcsB5AHiAcsB4gHlAegB4gHoAcsB6AHlAeYB6AHmAeAB6AHgAecB4AHpAeoBkATnAeABkATgAeoB6gHpAewB7AHpAesB6wHuAewBWwXtAesB7gHrAe0B7QHwAfUB7QH1Ae4B9QHzAe4B7wHuAfMBLATvAY0E8wH1AfQB9QHxAfIB8wH0Ae8B8gH0AfUB9gHyAVMFoATyAfYB8gGgBPQB9gFQBfcB9gH3AaAE+AH6AfkB+gH4AasB+gGrAfsB+wGrAfgB+wH9AfwB+wH8AfoBFQL8Af0B+gH8AVEC/gH9AfsB/QH+Af8B/wH+AQECAQICAv8BAQL+AQICBAL+AawBBAKsAa4BBAKuAboBBAK6AQMCAwIFAgQC/gEEAgICBAIFAgICAgIFArwBAgK8AQkCCAICAgYC/wECAggCBwL/AQgCBgICAgkCBgIJAgoCCQK8AQwCDAK8AQsCCwJBBAwCCwJHBEEERAQMAkEEDAJEBEMEDAINAgkCCQINAgoCDAJDBCUCDAIlAg0CDQIQAgoCEAINAg8CDwINAiUCCgIQAgYCBgIQAggCCAIQAg4CDgIRAhkCDgIZAgcCDgIHAggCBwIZAgACBwIAAv8BEgIAAhkCEwISAhYCFQIAAhICFQISAhMCAAIVAv8B/wEVAv0BFQITAhQCFAITAhYCFAIWAi4CGgIWAhICFgIaAhgCFgIYAhcCEgIZAhoCGQIRAh4CHgIRAg4CGgIZAhsCGQIeAhwCGQIcAhsCHgIOAiECOgIbAhwCHQIcAh8CHAIeAiECHAIhAh8CIAIhAg4CIQIgAiMCIAIOAhACIAIQAg8CIAIPAiMCIwIPAiICIQIjAiQCDwIoAiYCDwImAiICJwIPAiUCDwInAigCKAInAjwEJgIoAioCKwImAioCIgImAisCIwIiAiQCJAIiAlYEVgQiAlcEIQIkAh8CHAIdAjoCHwIsAlUELAIfAiQCOgIdAh8COgIfAjsCOgIaAhsCGAIaAhcCGgI6AhcCFwI6AjgCFgIXAi0CLgIWAi0CLQIvAi4CMQIuAjACLgIxAhQCMAIyAjMCMAIzAjECNgIwAi4CNAIyAjACMAI1AjQCMAI2AjUCNwI2Ai4CNwIuAi8CNgI5Aj8CNwIvAhcCFwIvAi0CNwIXAjgCOQI3AjgCOgJLBDgCOwJLBDoCPQI4AksEPQJLBDwCPAJLBEoEOAI9Aj4COQI4Aj4CNwI5AjYCOQI+Aj8CPgI9AjwCNgI/AjUCPwJFAjUCNQJBAjQCQQI1AkACQwJAAjUCQQJAAkMCQwI1AkICNQJEAkICRAI1AkUCRAJFAo0CRAKNAkgCRQJGAo0CRQJHAkYCYQJIAmQCSAJhAmACSAJgAkQCQgJEAl8CXwJEAmACQwJCAl8CQwJJAkECXQJDAl8CSQJDAloCWgJDAlsCSgJBAkkCVwJJAloCTAJJAlcCSgJJAkwCQQJKAjQCMgI0AkoCMwIyAkoCMwJKAksCSwJKAkwCTQJLAkwCTAJPAk0CTwJMAlUCSwJNAk8CSwJOAjMCMwJOAjECSwJPAlICSwJSAlACSwJQAk4CUgL8ARUC/AFSAlECUgIVAlACUAIVAhQCUgJPAlQCTgJQAhQCTgIUAjECjwNRAlICUgJUAlUCVAJPAlUCkQNVApADVQKRA1ICVQJMAlcCVQJWAlgCVQJXAlYCWAKSA1UCVQKSA5ADVgJXAlkCWQJXAloCVgJZAp0DXAJaAlsCWQJaAlwCWwJDAl0CWwJdAl4CWwJeAlwCYgJhAmQCYAJhAmMCYwJhAmICYgJkAmUCYgJlAmgCZwJmAosCYgJoAmMCYwJyAm8CYAJjAl8CXwJjAm8CXwJpAl0CaQJfAm8CXQJpAl4CXgJpAlwCaQJsAlwCbAJrAlwCXAJqApsDXAKbA5oDagJcAmsCbQJsAmkCawJsAm0CbQJpAm8CbQJuAmsCbQJvAm4CcAJuAm8CbgJwAp4DcAJvAnECcQJvAnICcAJxAnICcgJjAnMCdAJyAnMCdAKzA3ICcgKwA3ACcwJjAmgCcwJoAmUCuANzAnUCcwJlAnUCZgJ4AmUCdQJlAnYCZQJ3AnYCeAJmAmcCZQJ4AncCfAJ4AoYCeAJ8AncCdgJ3AnoCdwJ5ArYDdwK2A3oCdwJ/AnkCfwJ3AnwCewJ5An8CewJ/An0CPQU8BXsCewJ9An4CewJ+Aj0FgAJ9An8CgQJ/AnwCfwKBAoACgQKDAoICgQJ8AoYCgQKCAoACgwKEAoUChAKDAocChwKDAoEChwKBAoYChAKHAqwChwKGAooCiAKHAooChgJ4AmcCigKGAmcCiAKKAokCigJnAosCigKLAokCiQKPAogCiQKLAowCjAKLAmYCjQJmAmUCZgKNAowCjQJlAmQCjQJkAkgCjAKNApMCjAKTAo4CkwKNAkYCjAKOAokClAJGAkcCjwKJAo4CjwKOApICkAKPApICkAKRAo8CkAKSApcCkgKOApMCkwJGApQCkwKUApIClAKWApICkgKYApcCmAKSApYCmAKWApwClwKYApACkAKYApkCmwKcApoCmgKcAkgESAScApYCmQKYAp4CngKYApwCmQKdAqkCTwSeApwCmQKeAqICnQKZAp8CnwKZAqICnQKfAqgCoAKiAp4CUgSgAp4CUgSeAqECngJPBKECnwKiAqUCpAKiAqMCpQKiAqYCpgKiAqQCnwKlAqYCnwKnAqgCnwKmArMCpwKfArMCnQKRAqkCmQKpApACkAKpApECjwKRAqoCjwKqAogChwKIAqwCrAKIAqoCrAKqAqsChAKsAq0CrQKsAqsCrQKrArECrgKtArECsQKrAqoCsQKqApECsQKRAp0CsQKdArICsQKyAq4CsgKdAqgCrgKyArUCsgKoArUCswKoAqcCtQKoArMCtQKzAqYCpgK5ArUCrgK1ArACsAK1ArQCtQK2AsQCtgK1ArkCtgK4ArcCuAK2ArkCuQKmAroCugKmArsCuwKmAqQCvAK6Ar0CvQK6ArsCxQK8Ar4CxQK+AsACxQK4ArwCvAK4AroCuALFAsMCugK4ArkCtwK4AsECtwLBArYCtgLBAsQCuALCAsECwgK4AsYCwgLGAsECuALDAsYCwwLFAsYCxgLFAsACxwLGAuAC4ALGAt8CxgLHAsECwQLHAsQCxwLgAsgCxwLIAsQCxALIAskCzQLEAskCyQLIAuACyQLKAs0CyQLgAssCzALNAsoCzQLMAs8CzQLPAs4CzwLMAtQCzgLEAs0CxALOArUCtQLOArQCtALOAq8CrwLOAs8CsAK0Aq4CtAKvAq4CrgKvAq0C0AKvAs8CrwLQAq0CrQLQAoQC0ALPAtQChQKEAtAChQLQAoMCggKDAoACgwLQAtEC0QLQAtQCgAKDAtECfQKAAtEC0gLRAtMC0QLUAtMC1QLUAswCzALaAtUC0wLUAksF1ALVAksF1wLVAtoC1QLXAtYC2gLMAtkC2wLaAtkC2QLMAsoC2QLKAskC2QLJAssC3QLZAtwC2QLdAtsC2QLLAtwCywLhAt4C4QLLAt8C3wLLAuAC4QLfAuIC4QLjAt4C4QLiAuQC4wLhAuQC4wKGA94C3gKGA+UC5gLeAtwC3gLmAssCywLmAtwC3QLcAugC2wLnAtoC3QLpAtsC3QLoAukC6QLoAgYDBgPoAgcD5wLpAgYD2wLpAucC2ALnAvEC5wLYAtoC1wLaAtgC6gLxAucC1wLYAusC1wLrAtYC6wLYAvEC8ALrAvEC7ALrAu0C1gLrAuwC7QLrAvAC7ALtAu4C7QLwAu8C8wLwAvEC8ALzAvICAwPxAgQD8QIDAwAD8QIAA/QC8wLxAvQC8wL0AgAD+wLzAgAD8wL7AvIC8gLvAvAC7wL1Au0C9QLvAvoC9gLtAvUC7QL2Au4C9QL3AvYC+AL2AvcC9wL1AvoCAwX3AvoC+QL6Au8C+QLvAvsC+wLvAvIC+QL7Av8E/AL7AgAD+wL8Av8E/QL8Av4C/AL9AoIG/gL/Av0C/gL8AgAD/gIAAwEDAQPaBP4CAAMDAwIDBAPxAuoCBAPqAgUDBQPqAucCBQPnAgYDBQMGAwgDBQMIAwoDBwMJAwYDBgMNAwgDDQMGAwkDCwMMAw0DCwMNA4oDigMNAw4DDwMLA4oDCwMPAxADCwMQAwwDDAMQAxIDDAPPBBEDDAMSA88EEwMSAxADEwMUAxIDEgMUA80EFAMVA4kGFAMTAxcDFQMUAxkDFAMWAxkDFgMUAxcDFwMTAxADFwMQAw8DFwMPA4wDGAMXA4wDFwMYAxYDGQMWAxgDIAMZAyMDFQOKBokGGgOKBhUDFQMcAxsDFQMbAxoDHAMVAx4DHQMVAxkDHgMVAx0DHQMZAyADHgMdAx8DIQMdAyADIAMjAyEDHQMhAyIDHQMiAx8DJAMhAyMDJQMhAyQDIwMZAxgDIwMYAy8DGAMnAy8DGAOMA4oDGAOKAycDJgMnA4oDIwMoAyQDJAMpAyoDJAMqAyUDKQMkAygDKQMsAysDKQMrAyoDLAM0AysDLQMpAygDLQMoAyMDLgMpAy0DLQMjAy8DLwMwAy0DLwMnAzADLQMwAy4DMANQAzEDLgMyAykDKQMyAywDLgMwAzIDMgMzAywDMwNBAywDTAMzAzIDLAM+AzQDNAM9AzUDNAM1AzsDNgM1AzcDNwM1AzgDNQM2AzkDNQM5AzoDNQM6AzsDKgM0AzsDNAMqAysDKgM7AzoDPAM4AzUDNQM9AzwDPgM9AzQDPQM+Az8DQQM+AywDQgM9Az8DPQNCA0ADPQNAAzwDPgNBAz8DQQMzA0MDPwNBA0MDPwNDA0QDPwNEA0IDQgNEA0UDQANCA0YDRANDA0sDRANIA0cDRANHA0kDSANEA0oDRANLA0oDTwNLA0MDTwNDAzMDTwMzA0wDTQNPA0wDTQNMAzIDTgNNAzIDMgNSA04DUgMyAzADUgMwA4MDgwMwAzEDMQNQA4MDgwNQA4QDgwN8A1IDUgN8A1MDfANRA1MDUgNTA04DTQNOA08DTgNVA08DVQNOA1QDVANOA1MDVANTA3gDVAN4A1UDVQN4A1oDVQNWA08DTwNWA1cDVwNWA1UDTwNXA7MEVwNVA1oDVwNZA1gDVwNaA1kDWwNZA3UDWQNeA1wDWQNbA14DXANeA10DXQNgA1wDXQNhA2ADXQNiA2EDYgNdA18DYAOvBFgDcANiA18DYQNiA2MDYwNiA24DbgNiA3ADYwNuA2YDYwNlA2QDYwNmA2UDZwNlA2YDZQNnA24EZwNoA2YEaQNoA2cDaANpA2oDZwNmA2kDawNmA24DagM5BGIEagNiBGgDaQNmA2sDaQNrAzsEawNuA20DPQRrA20DbQNuA28DbgNwA28DPQRtAz4EcANyA3EDcANfA3IDcgNfA10DcgNdA14DcgNeA3QDWwN0A14DWwN1A3QDdgN1A1kDdwN1A3YDdgNZA1oDdAN1A3IDdQN3A2oFdgNaA3gDeAN5A3YDbAV2A3kDdwN2A2sFeANTA3kDUwN9A3kDfQNTA1EDeQN9A3sDfQNRA3wDgQN9A3wDfgN9A4EDgQN8A4IDfQN/A74CfQO+AnsDewO+Ar8CfwN9A34DvgJ/A8ACwAJ/A8YCxgJ/A98C3wJ/A4AD3wKAA+ICgAN/A34D4gKAA4IDgAN+A4EDgAOBA4IDgwOCA3wDgwOEA4IDggOEA4UDggPkAuIC5AKCA4UD4wLkAoYDJgOFA4QDiwOFAyYD5AKFA4sDhgPkAokDiQPkAosD5QKIA94C3gKIA9wC3AKIA+gCiAOHA+gC6AKHAwcDBwOHAwkDCQOHAw0DDQOHAw4DhwOIAw4DiAPlAoYDiAOGAw4DhgOJAw4DigMOA4kDiQOLA4oDigOLAyYDigOMAw8DJgONAycDjQMmA1ADJwONAzADMAONA1ADhANQAyYDjgP6AVECjgNRAo8DjwNSAlMCjwOPBYwFjwOQA48FjwNTApEDkQNTAlICjwORA5ADkgNYAlYClQOSA1YClAOSA5MDkgOUA5ADkgOVA5MDlQNWApcDkwOVA5cDkwOaA5YDmAOXA1YClwOYA5MDmANWAp0DmAOdA5MDkwOdA5oDlgOaA5sDlgObA5kDnQNZAlwCnQNcApoDmwNqAmsCoQOcA5sDmwNrAp4DnAOiA5sDmwOiA5kDngNrAm4CrAOeA3ACmwOeA6EDnwOsA3ACoQOeA6ADoAOeA6wDnAOhA6IDoQOgA6IDoAOsA60DowWZA6IDogOgA6MDpAWjBaIDpAOjA6ADowOkA6IDpAOlA6IDpAOqA6YDpAOmA6UDqAOmA6oDpgOoA6cDqAOpA6cDKQWnA6kDpwMpBasDqgOkA6ADqgOgA60DrgOtA6wDrgOsA58DNwWtA64DrQM3BaoDqgM3BagDqAM3BS0FqAMtBSwFNwWuA68DrwOuA7QDtAOuA7ADsQOuA58DsQOfA3ACsQNwArADsQOwA64DsgOwA3ICsgNyArMDsgOzA7ADsAOzA7QDtAOzA7cDrwO0AzQFtAO3A7UDtAO1AzgFtAM4BTQFOAW1AzoFtgO1A3oCtQO2AzoFtgN5AnsCtgN7AjoFtwN6ArUDegK3A3YCdgK3A3UCdQK3A7gDcwK4A3QCdAK4A7MDswO4A7cDxwM+AUABxwNAAbkDugO5A0IBugO7A7wDugO8A7kDvQO7A1ABuwO9A74DvwO8A7sDvwO7A74DvQNXAcADvQPAA74DwAPCA74DvgPBA78DvgPCA8EDwgPAA1cBwgNXAcMDcAXCA8MDwQPCA3AFxAPBA3AFxAPFA8YDxAPGA78DxQPEA88DxAO/A8EDvwPHA7wDvAPHA7kDygPHA8gDyAPHA78DyAO/A8YDygPIA8kDywPIA8YDzgPLA8YDzAPLA80DzQPLA84DxgPFA88D1QPGA88DzQPOA8YDxgPVA7gBuAHVA9MDxgO4Ac0DuAG2AdADuAHQA80DzQPQA7UBtQHQA7YBtQG2AbMBzQO1AcwDzAO1AcsDywO1AcgDyAO1AckDyQO1AbAByQOwAcoDygOwAdEDsAGvAdIDsAHSA9EDygPRA8cD0gOvAa0B0gPHA9EDxwPSAz4BPgHSAz8BPwHSA60BPwGtAa4BFAS4AdMBuAHTA9MB0wHSAdEB0wHUA9IB0wPWA9MB0wPVA9YD1gPVA9cD2APXA9UD2APVA88D3gPXA9gD2QPeA9gD2APaA38F2gPYA8QD3gPbA9cD3APeA9kDfQXcA9kD3QPeA9wD4APXA9sD7APeA90D7APqA94D3gPqA+kD3gPpA9sD4APUA9cD1wPUA9YD1gPUA9MB4APbA+cD1APfA9EB1APRAdIB0QHfA9UB1QHfA9QB1AHhA9UB3wPUA+AD3wPgA9QB1AHgA+ED2AHVAeED4QPiA9gB2AHbAdwB2AHjA9sB5APjA9gB2wHlA9wB3AHlA90B5gPYAeID5gPiA+ED2AHmA+gD5wPhA+AD5gPhA+cD5gPnA9sD5gPbA+gD2wPpA+gD6APpA+0D7QPpA+oD6APtA+sD7APdA+0D7QPdA9wD6gPsA+0D7QPcA30F7QN9Be4D7QPuA+8D7QPvA+sDUQDuA3wFfAXuA30FUABRAPADUQDyA+4D7wPuA/ID7wPxA+sD7wPyA/YD7wP2A/EDTgBVAFoATgBaAE8A8wNPAPQD9ANPAFoA9ANaAFUA9ANVAFwA9ANcAPMD8wNcAPgD8wP4A/UD8gPzA/UD9gPyA/UD9wP1A/gD+ANdAPkD+AP5A/cD+wP6Aw0B+wMNAf0D+QP7A/wD+QP8A/cD+wP9A/wDAAT9Aw0BDQEKAQAEAAQKAQEEAQQKAf4D/gP/AwEE/QMABPwDBwT8AwAEBwQABAEE/AMGBAIE9wP8AwMEAwT8AwIEBAT3AwME9QP3AwQE9QMEBPYD8QP2A+sD6wP2AwQE6wMEBOgD6AMFBOQD6APkA9gBBQToAwQEBQQEBOQD5AMEBAYE5AMGBOMD4wMJBNsB4wMGBAkEAgQGBAMEAwQGBAQEBgT8AwkECQT8AwcEBwQBBP8DCAQHBP8DCQQHBAgECQQIBOUD2wEJBOUDCAQKBOUDCAT/AwoECgT/A/4DCgQLBAwECgT+Aw0ECgQNBAsEDgT+AwUB/gMOBA0EDQQIAQsECwQIAQcBCwQHAQ8ECwQPBBIEEgQQBAsECwQQBAwEEgQRBOABEgTgARAEEATgAeYBEATmAd4BEATeAQwECgQMBOUDDATeARMEDAQTBOUDEwTeAd8B5QMTBN0B3QETBN8BuAEVBLYBFQS4ARQEtgEVBBYE0QEUBNMBFQQUBNEB0AEVBNEBFQTQARcE0AEYBBcEFwQYBM0BFwTNARkEFwQZBBUEGgQZBMkBGgTJAcYBGgTGAcQBFQQZBBoEFQQaBBYEGgTEARYEFgTEAb8BFgS/AbYBtgG/AbcBRwS+ARsEGwS+AcIBGwTCARwERgQcBB0EHQQcBMMBHgQdBMMBHgTDATYEwwEfBGQEwwFkBDYEHwQgBCEENQQfBCEEIATHASUEIQQiBCMEIgQhBCAEIgQgBCQEJQQmBCAEJQTKASYEIAQmBCQEIgQkBCMEKQQkBCYEJAQpBCcEKQQmBCgEkQQpBCgEKgQpBJEEKQQqBCsEKQQrBCcEKwQqBJAEKwQsBIoELAQrBC0ELwQrBIoEJwQrBC4ELgQrBC8ELgQxBDAELgQwBCcEJwQwBCQEJAQwBDIEJAQyBCMEIQQjBDIEMAQxBDIEMgQzBCEEIQQ0BDUEIQQzBDQEHwQ1BDQEZAQfBDQEZAQ0BDMEHgQ2BB0EHQQ2BDcENwQ2BDkEOQQ2BGIEagM3BDkENwRqAzgEOARqA2kDOARpA2wDOARsAzoEOAQ6BEUEbAM7BDoEbANpAzsEOwRrAz0EPAQ9BD8EOwQ9BEAEPwQ9BD4EXgQ+BG0DPwQ+BCgCKAI+BF4EPwQoAjwEPQQ8BEAEPAQnAkAEOwRABEIEQgRABEEEQwRABCcCQARDBEEEQwQnAiUCQwREBEEEOwRCBEUEOwRFBDoEQgRBBEcEQgRHBBsEQgQbBBwERgRCBBwEQgRGBEUERQRGBDgERgQdBDcERgQ3BDgEYQQ8AkgESgRIBDwCTQRLBDsCSwRNBFUESwRVBEwETQQ7Ah8CTQQfAlUETARJBEsESwRJBEoETARQBEkESQSbAkoEmwJJBE4ESgSbApoCnAKbAk4ETwScAk4ETgRJBE8ETwRJBFAEoQJPBFAEUwRQBEwEUgShAlEEUARRBKECVQRTBEwEVwRTBFUEUwRYBFAEVQQsAiQCVQQkAlcEVwQkAlYEUwRXBFkEUwRZBFgEWQRXBF8EUARYBFkEUARZBFQEUQRZBFoEUQRaBFsEWgRdBFwEWgRcBFsEWwRcBHIDcgNcBHMDWwRyA3UDWwR1A2oFcwNxA3IDcQNzA1wEcQNcBF0EagV3A2sFcQNvA3ADcQNdBG8DbwNeBG0DXQQpAm8DXgRvAykCKAJeBCoCKgJeBCkCXwQqAikCKQJdBFoEKQJaBFkEKQJZBF8EKgJfBCsCKwJfBCICIgJfBFcEYARFAj8CRQJgBEcCYAQ/ApQCYASUAkcCPgKUAj8ClAI+ApUCPgI8ApUClQI8AmEElAKVAmEElAJhBJYCSARKBJoCYQRIBJYCZgRoA2IEYwRiBGQEZARiBDYEYwRoBGIEZgRiBGgEYwRkBDMEYwQzBDIEZwRjBDIEMgQxBGcEZwRoBGMEhARoBGcEaARpBGYEaQRoBGsEawRoBGoEagRoBIMEgwRoBIQEaQRrBGoEZgRpBGwEaQRqBGwEagR+BGwEfgRqBIMEZQRmBGwEZQRtBGYEZgRtBGcDZwNtBG4EbQRlBG4EZQR1BG4EbgRvBHAEbgRwBGUDZQNwBGQDcQRkA3AEZANxBGMDYwNxBGEDcQRyBGEDcgRxBHAEYQNyBGADcgRwBHQEdARwBG8EbwRuBHYEbgR1BHYEZQR7BHUEewRlBGwEdQR3BHYEdwR1BHsEewRsBHgEdgR3BKgEfAR4BGwEegR3BHkEdwR7BHkEeQR7BH0EewR4BHwEewR8BH0EfQR8BIAEfgR8BGwEgAR8BH4EfgSCBH8EfgR/BIAEgAR/BIEElgSBBH8ElgR/BIIEfgSDBIIEggSDBIQEggSHBJgEggSEBIYEggSGBIcEhgSEBGcEhgRnBIgEiARnBIUEhQRnBDEEhQQxBC4EiASFBC4EiAQuBC8EhgSIBC8EhwSGBIkEhgQvBIkEjASJBC8EjAQvBIoEigQsBIwEmwSJBIsEiQSMBJwEiQScBIsEnASMBI0EjASOBI0EjQSOBCwELASOBIwELASPBO8B7wGPBO4B7gGPBOwBjwQsBOwB7AEsBC0E7AEtBOoB6gEtBJAEkAQtBCsE5wGQBCoE5wEqBJEEkQSSBOcB5wGSBJMEkwSSBJEE5wGTBOgB6AGTBMsBywGTBJEEywGRBCgEywEoBCYElwSWBIIElgSXBJUEmASXBIIEmQSXBJgElQSXBJQElwSZBJoElASXBJ4ElwSaBJ4EhwSJBJsEhwSbBJgEmASbBJkEmQSbBJoEmgSbBIsEmgSLBJwEmgScBJ4EngScBJ0EnQScBI0ElASeBJ8E7wGdBI0EnQTvAaEEoQTvAfQB9AGgBKEEoAT3AaIEoASiBKEEoQSiBKMEoQSjBJ0EnQSjBJ4EngSkBJ8EngSjBKUEngSlBKQEegSmBHcEpwR3BKYEdwSnBKgErASqBKsErASrBLgErAS4BLAEqgSsBKgEqgSoBKcEdgSoBKwErQR2BKwEdgStBG8EbwStBHQEdAStBKwEdARzBHIEsAR0BKwErgRzBHQErgR0BLAEcwSuBHIEcgSuBGADYAOuBK8EtwSwBLgErgSwBK8ErwSwBLcEWANcA2ADWAOvBLYEtgSvBLUEsgRcA7EEXAOyBFkDsgSxBFkDsQRcA1gDWQOxBFgDWAOzBFcDTwOzBEsDswRKA0sDSgOzBFgDSANKA1gDSANYA7YEtARIA7UESANJA0cDtQRIA7YESQNIA7QEtQSvBLcEtQS7BLQEuwS1BLcEuASrBLkEuQSrBKkEtwS4BKkEqQS4BLkEtwSpBLsEuwSpBLoEtAS7BLoEtAS6BLwEtAS8BEkDvAS9BEkDSQO9BEUDSQNFA0QDQgNFA0YDOgO+BCoDvgQlAyoDJQO+BCEDIQO+BCIDigYaA78EwQTABMQEwATCBMQEwQTEBMUEwwTEBMIEyQTDBMcExgTIBMME3wTIBOEEwwTIBMcE0QTHBOAEyQTLBMMEygTJBMcEyQTKBNAExATDBMsExATLBMwExATMBMUEEgPMBMsEzQTMBBID0ATLBMkEzwQSA8sEzwTLBM4EzgTLBNAEzgTQBNME0ATRBNME0ATKBNEEygTHBNEE0wTRBNIEzgTTBM8EzwTTBNIEzwTSBAgDEQPPBAgDCAPSBAoDCgPSBNgE1AQIAw0DCAPUBNUE1QTUBA0DCAPVBBED1QQNAwwD1QQMAxEDBQMKA9YE1gQKA9gE1gTYBAQD1gQEAwUDBAPXBAMDAwPXBAIDBAPYBNcE2ATSBNcE2QTSBNEE0gTZBNwE3ATZBNEE1wTSBNwE2gTXBNwEAgPXBAADAAPXBNoEAAPaBAED3QTaBNwE2gTdBN4E2gTeBNsE3QTcBNEE3QTRBOAE4ATHBMgE4ATIBN8E4ATfBOIE3QTgBOIE4gTfBOEE6wThBOME4gThBOsE3QTiBOsE6gTeBN0E2gTbBP4C2wT/Av4C/wLbBN4E6QTeBOoE/wLeBOkE5gT/AucE5wT/AukE5gTnBO4E5gSBBv8C5wTpBOgE7gTnBOgE6gTdBOsE6wTjBOQE7ATqBOsE7ATrBOQE6gTsBOkE6QTsBOQE6QTkBOUE5QTtBOkE6ATpBO0E6ATtBO8E6ATwBO4E6ATvBPAE7wTyBPAE+ATwBPkE8ATxBPkE8QTwBPIE8wT0BPIE8gT1BPcE8gT3BPYE9wT1BCMG8gT2BPEE7gTwBPgE7gT4BOYE+AT6BOYE+QTxBPsE+QT7BP0E+wTxBPYE+wT8BP0E/AQiBR0F/AT+BP0E+QT9BPgE+AT9BPoE/QQABfoE+gQABf8EAAUBBf8E/wQBBfoCggb/BPwC+QL/BPoC+gICBQMFBAUCBfoCBAX6AgEFAgUEBQMFAwUEBQUFAwUFBQgFGQUBBQAFBQUEBQEFAQUZBQUFGQUABRwFBwUFBRkFFAUHBRcFBwUGBQUFBQUGBQgFBgUHBRQFBgUUBRMFAwUIBQkFAwUJBfcC9wIJBQgFBgUKBQgFCAUKBfcC9wIKBfgCCgUNBfgC+AINBQsFDQUKBRMFEwUKBQYFDQUTBREFDgUNBQwFDQUPBQwFDwUNBREFDQUOBQsFDwURBRAFEQUTBRIFEgUTBRQFFQUUBRYFKAUUBRUFFwUWBRQFFwUHBRkFFgUXBRgFFwUZBRgFGAUZBR0FHQUZBRwFGAUaBRsFGAUeBRoFHgUYBR0FHAUABf0EHAX9BP4EHAX+BPwEHAX8BB0FHgUdBSIFIAUeBSIFHwUaBR4FHgUgBSYFJAUgBSIFJAUiBSEFIwUiBfwEIwX8BPsEIwX7BCIGHwYiBSMFIgUfBiEFJAUhBREGIAUkBRAGEAYkBREGJgUgBRAGHgUmBR8FJQUmBRAGJgUlBScFGwUaBR8FHwUmBRsFGwUmBScFGwUWBRgFFgUbBRUFKAUVBRsFKQUoBRsFFAUoBRIFEgUoBSkFKwUpBVQGqQMSBSkFKgUSBakDEgUqBREFEQUqBRAFqwMpBSsFLAWpA6gDqQMsBSoFEAUqBSwFEAUsBQ8FDwUsBS4FLAUtBS4FNAUuBTIFMAUuBS8FLwUuBTQFDwUuBTAFDwUwBQwFDAUwBQ4FMQUvBTQFMgUuBTUFNQUuBS0FMgU2BTQFNwUyBTUFNQUtBTcFMgU3BTYFNgU3Ba8DNgWvAzQFNAU4BTEFMQU4BTMFMwU4BTkFMwU+BTEFMQU+BUYFOwU6BXsCOwV7AjwFOgU7BTgFOAU7BTkFOQU7BTwFPAU9BTkFPgUzBTkFPgU5BT0FPQU/BT4FPwU9BUAFPwVABT4FPgVBBUYFRgVCBTEFQgVGBUMFMQVCBS8FMAUvBQ4FLwVCBQ4FDgVCBUMFRAVDBUYFRQVDBUQFRwVEBUYFTwVGBUEFRgVPBUcFRAVHBfYC9gJFBUQFRQUOBUMFCwUOBUUFCwVFBfYCCwX2AvgCRwXuAvYC7gJHBewCRwVJBUgFRwVPBUkF7AJHBUgFSAXWAuwC1gJIBdUC1QJIBUsFSwVIBUoFSgVIBUkFSgVJBUwFTAVJBU4F0wJLBdICSwVKBUwFSwVMBdIC0QLSAkwF0QJMBX0CfQJMBX4CTAVOBX4CfgJOBU0FfgJNBT0FPQVNBUAFTwVNBU4FTQVPBUAFTgVJBU8FQAVPBT4FPgVPBUEFWgXyAfEBUwXyAVQF9gFTBVAFUAVTBVEFAgBRBVMFUgUCAFMFAgBSBQMAUgVTBVQFUgVUBQMAAwBUBQQAVgVUBfIBVgXyAVoFVQUEAFQFVQVUBeUA5gDkAOUAVwXlAFYFVgXlAFQF5QBXBeYAVgVZBVcFWQVWBVoFWgXxAfUBWgX1AVkFWQX1AfABWQXwAe0BWQVbBVcFWQXtAVsFVwVbBV0FVwVdBWcFWwVcBV0FXAVbBesBXQVcBesBXQXrAV4FXgXrAekBXgXpAV8FEQRhBekBEQTpAeABYQURBBIEYQUSBGAFYQVgBekBXwVgBRIEYAVfBekBXwUSBA8EXwUPBAcBZAVfBQcBXwVkBWcFZAUHAQYBZAUGAWMFYwUGAd0AZAVjBWIFYgVjBd0AYgXdAN4AYgVlBWQFZAVlBWcFYgXeAGUFZgXeAN0A3gBmBWUFZgXmAFgFZgVYBWUFZQVYBVcFVwVYBeYAZwVlBVcFXgVfBWcFXQVeBWcFUQRQBFQEUQRUBFkEUQRoBVIEaAVRBGkFbQVSBGgFWwRqBWkFaQVqBW0FWwRpBVEEbQVqBWsFaQVtBWgFbAVrBXYDawVsBW0FbQVsBW4FbQVuBaQCpAJuBbsCbQWkAlIEoAJSBKQCoAKjAqICowKgAqQCvQK7Am4FvQJuBbwCvAJuBb8CvAK/Ar4CbwVuBWwFvwJuBW8FewO/AnkDeQO/AnoDvwJvBWwFegO/AmwFegNsBXkDcAXDA3QFcAVyBXEFcAVxBcQDcAV0BXIFcgV0BXcFdAV2BXcFdAVYAXYFWAFVAXYFdgVVAXUFdgV1BXcFdwV1BYgFhwV3BYgFcgV3BXMFcwV3BXgFcwV9BXIFegVzBXgFcwV7BX0FcwV6BXkFcwV5BXsFhAV7BXkF8AN7BYQFewXwA1EAewVRAHwFewV8BX0FfQV/BXIFfQV+BX8FfgV9BdkDfgXZA9gDfgXYA38FcgV/BXEFfwXaA8QDfwXEA3EFgAXEA9gDxAOABc8DzwOABdgDeAWBBXoFeAV3BYEFgQV3BYcFegWBBTsAOwCCBXoFggU7ADgAegWCBXkF8AOEBVAAUACEBU8AhAV5BYMFTwCEBUwATACEBYMFTACDBXkFTAB5BYIFTACCBU0ATQA6AEQAOgBNAIIFhQU6AIIFOgCFBTgAOACFBYIFOwByATkAcgE7AIEFcgGBBXMBgQWHBXMBcQFzAYYFhgVzAYcFhwWIBYYFhgWIBXUFhgV1BYkFhgWJBVsBiQWKBVsBigWJBXUFWwGKBVQBVAGKBXUFQQFAAfgBQQH4AYsFiwX4AfkBiwX5AfoBjAWLBfoB+gGOA4wFjAWOA48DiwWMBY0FjQWMBY8FjgWPBZADjwWQBY0FkgWNBZ0FnQWNBZAFjQWRBYsFjQWSBZEFkQWTBYsFiwWTBZQFiwWUBZUFlAWTBUQBRAGTBUUBlAVEAUIBlAVCAZUFlQVCAZYFlgVCAUEBlgVBAYsFlgWLBZUFRQGZBUcBRQGTBZkFkgWTBZEFkwWSBZkFkgWaBZkFRwGZBUYBRgGZBZcFRgGXBUoBSgGXBa8FSgGvBUsBlwWYBa8FmAWXBa0FmQWaBZwFmgWSBZ0FmgWdBZwFnAWdBacFnAWeBZ8FnAWfBagFnAWoBZkFmQWoBZsFnwWeBaIFngWcBacFnwWgBagFnwWiBaEFoAWfBaEFoQWiBaMFoAWhBUcGoAWpBagFRwahBaMFowWkBUcGpAVIBkcGowWlBZkDowWiBaYFowWmBaUFpgWiBZMDogWeBacFpQWmBZMDpQWTA5YDpQWWA5kDogWnBZMDkwOnBZQDkAOUA6cFkAOnBY4FnQWOBacFjgWdBY8FnQWQBY8FqAWpBaoFqgWpBSwGLAapBasFqAWqBZsFqwUvBiwGLwarBawFrAWrBTsGqgWtBZsFqgUqBq0FlwWbBa0FmwWXBZkFrgWtBSoGmAWtBa8FrwWtBa4FrwWxBbAFrwWuBbEFrwWwBUsBSwGwBUwBTAGwBbEFTAGxBU0BTQGxBbIFTQGyBV8BsQUpBrIFXwGyBbMFXwGzBV4BXgGzBbIFXgGyBWIBYgGyBbQFYgG0BWQBZAG0BbUFtAWyBbUFtQWyBScGZAG1BbcFZAG3BbYFZAG2BWUBKAa3BbUFtgW3BbgFuAW3BbwFvQW8BbcFtgW4BWUBZQG4BWcBZwG4BbkFZwG6BWoBagG6BWsBuQW7BWcBuwW5BbgFZwG7BboFugW7BWsBuwW4Bb8FuAW8Bb8FvAW9Bb8FvwW+BcAFvwXABbsFvgU3Bv4FvgX+BcwFvgXMBcAF/gX8BfoF/gX6BcwFwAXMBbsFuwXMBcsFywXCBbsFuwXCBWsBawHCBYMBhAHCBcsFgwHCBYQBhAHDBYYBhAHLBcMFhgHDBYUBwwXHBYUBxwXDBcsFhgGFAcQFxAWFAccFhgHEBYwBxAXHBcUFxQXHBcYFyAXFBcYFxgXHBcoFygXHBckFyQXHBcsFywXMBckFyQXMBcEF+wXJBcEF7QXJBfsFyQXtBcoFygXtBcYFyAXGBe0F7AXIBe0F0QXIBVgGWAbIBewFyAXNBcUFzQXIBdEFzQXOBcUFxAXFBc4FxAXOBYwBzgXPBYwBjAHQBdIFjAHPBdAFzQXPBc4FzwXNBdEF0AXPBdIF0gXPBdcFjQHSBdMF0gXUBdMFjQHTBV0G1AXWBdUF1AXSBdYF0gXXBdYF2AXXBc8F2AXPBdEF2AXZBdcF1wXZBdYF1gXZBdUF1QXZBdoF4AXZBeEF2gXZBeAF2gXgBd8F3gXaBd8F2gXeBdwF3AXdBWYG3AXeBd0FFwbdBRgG3QXeBRgG3wXgBd4F4AXhBd4F3gXhBeIF4gXjBd4F4QVZBuIF4gXkBeMF4gXlBeQF4gXsBeUF4gVZBuwF5QXpBeQF5wXpBeUF5AXpBecF6gXlBewF5AXnBeYF5wXwBegF9wXnBeUF8AXnBfcF6wXlBeoF6gXsBe0F6wXqBe0F6wXtBe4F6wXuBeUF5QXuBfcF9wXuBfgF9wXyBe8F8AX3Be8F8AXxBRMG8gX3BfQF7wXyBfMF7wXzBfAF9QXyBfQF8wX2BfAF9wX5BfQF+QX3BfgF+wX4Be4F+wXuBe0F+wX6BfgF+wXBBcwF+wXMBfoF+AX6BfwF+QX4Bf0F/QX4BfwF+QX9BfQF9AX9Bf8F/wX9BQAG9AX/BfUF/QX8BQEGAAb9BQEG/wUABgYGAAYBBgIGAAYCBgYGBgYCBgQGgwYEBkEGBgYEBgUGBQYHBgYGBgb1Bf8F9QUGBggG9QUIBvIF8gUIBvMFCAYGBgcG8wUIBvYF9gUIBgsGCQb2BQsG9gUJBgoG9gUOBg0GDgb2BSUFJQX2BYcGhwb2BQoGDgYlBRAGJwUlBQ8GDQbxBfYF9gXxBfAFDQYOBhAGEAYRBg0G8QUNBhEG8QURBhIG8QUSBhMGEgYRBh0G8AUTBugF6AUTBhIG6AUSBhYGFgYSBh0G6AUUBucF5wUUBuYFFAboBeYF5gXoBRYG5gUWBuQF5AUWBuMFFQbjBRYG4wUVBt4F3gUVBhgGGAYVBhYGGAYWBhcGFwYWBhsGGwYWBh0GFwYZBt0FGQYXBiYGGgYmBhcGFwYbBhwGFwYcBhoGIAYbBh8GHwYbBh0GGwYgBh4GHQYRBiEFHQYhBR8GIAYfBh4GHwYjBR4GHgYhBhsG9wQjBSIGHgYjBfcEHgb3BCMG9gT3BCQGJAb3BCIGJAYiBvsEJAb7BPYEIwYlBh4GIQYeBhwGIQYcBhsGHgYlBhwGHAYlBhoG3QUZBiYG3QUmBmcGtQUnBigGJwayBSkGJwYpBioGKQaxBa4FKQauBSoGLAYqBqoFLQYqBiwGKgYtBisGLwYtBiwGLQYvBi4GLgYvBj0GPQYvBqwFOgYwBi4GOgYuBj0GMAY6BjMGAQY2BjMGLgYwBjIGLgYyBi0GMgYwBjMGLQYyBigGKwYtBigGKwYoBioGKgYoBicGKAYyBjMGKAa9BbcFKAYzBjYGvQUoBjYGvQU0Br8FvwU0Br4FvgU0Br0FvQU2BjUGvQU1Br4FvgU1BjYGvgU2BgEGvgUBBvwFNwa+BfwF/gU3BvwFOAYBBjMGAgYBBjgGOAYzBjoGOQYCBjgGAgY5BgQGOAY6BjkGBAY5BgMGOQY6BjEGOwYDBjkGOQYxBj0GPQYxBjoGOQY9BjsGPQasBTsGOwY8BgMGOwarBakFPgY7BqkFPgapBaAFPgY8BjsGPAY/BgMGAwY/BgQGBAY/BkEGPwY8BkEGQQY8BkAGQgZABjwGQgY8Bj4GQgY+BkUGQwZABkIGQwZCBkYGRgZCBkUGRAZFBj4GRAY+BqAFRwZEBqAFRwZIBkQGRAZIBkkGSQZIBqQFRQZEBkkGSgZJBqQFSgakBaIDSQZKBkUGSgaiA6UDRgZFBkoGRgZKBksGRgZLBkwGTAZLBk0GQwZGBkwGTwZDBkwGTAZNBk8GTQZLBk4GTgZLBqcDTQZOBlYGTQZWBlIGUAZNBlIGTwZNBlAGTwZQBkAGTwZABkMGUAaEBkAGQQZABgwGDAZABoQGhAZQBoUGUAZRBoUGUQZQBlIGUQZTBogGUwZRBlUGVQZRBlIGVAZTBisFUwZUBogGKwVTBlUGKQUbBVQGKwVVBqsDqwNVBqcDpwNVBlIGUgZWBqcDpwNWBk4GVwamA6cDpgNXBqUDVwanA0sGpQNXBkoGVwZLBkoG0QVYBlkGWQZYBuwFWgZZBuEFWQZaBtEFWgbhBdkF0QVaBtgF2AVaBtkFkQFdBlwGkQFcBo8BjwFbBpQBWwaPAVwGXAZhBlsGXAZdBmEGXQbTBV4GXgbTBdQFXgbUBdUFXgbVBdoFXgbaBdsFXQZeBl8GXgbbBWAGYAbbBdwF3AXbBdoFYAZiBl4GXgZiBmMGXgZjBmEGXgZhBl8GZQZiBmAGaAZjBmIGYwZoBmQGYgZlBmgGZQZgBtwFZQbcBWYGZgZnBmUGZwZmBt0FZQZnBmgGZwYmBmkGZwZpBmgGaQZqBmgGawZpBiYGawYmBhoGaQZrBmoGagZwBmgGcAZsBmgGbwZoBmwGaAZvBm0GaAZtBmQGbQZuBpMGbQZvBm4GbwZsBnAGmgZvBnAG2wZwBnEGcgaaBnAGcgZwBtsGqAbbBq0G2wZxBnMGcwZxBnAGcwZwBmoG2wZzBq0GcwZqBnQGdAZqBngG3AatBnMG3AZzBnQGdAZ3BnUGdAZ1BrYGdwZ0BngGeAZ2BnkGeAZ5BnsGdwZ4BnsGdwZ8BnUGdwZ7Bn0GfQZ8BncG8wR8Bn0G8wR9BvQEfAbzBPIEfAZ+BuUGfgZ8BvIE9AR9Bn8GfwZ9BnsG9AR/BvIE8gR/BvUEfwZ7BnoGfwZ6BvUE9QR6BnsG9QR7BiMGIwZ7BnkGJQYjBnkGJQZ5BmsGJQZrBhoGawZ5BnYGgAZrBnYGawaABmoGgAZ2BngGgAZ4BmoGgQb6BP8E+gSBBuYEgQb/BIIGgQaCBv8C/wKCBv0CgwYMBgQGDAaDBkEGDAYFBgQGCAYHBgsGCwYHBgwGDAYHBgUGDAaEBgsGCwaEBgkGhAaFBoYGhgaFBlEGCQaEBoYGhgZRBogGCgYJBocGCQaGBogGCQaIBocGhwaIBlQGJQWHBg8GDwaHBlQGDwZUBhsFJwUPBhsFzQQUA4kGiQaKBs0EzQSKBswEiwaKBr8ExQTMBIoGigaLBsUExQSLBsEE6wCNBu8A7wCNBowG7wCMBvEA8QCMBvIAjAaNBvIA8gCNBvYA8gD2APQAjQaOBvYAjgaPBvYAjwaOBtYA9gCPBgAB9gAAAfgA/QD4AAABggB9AH4ApwCqAKUApQCqAKMAowCqAK4AowCQBqAAowCuAJAGoACQBpEGkQaQBq4AoACRBooAigCRBpIGkgaRBq4AigCSBosArgB9AJIGkgZ9AIMAiwCSBoQAhACSBoMAlgaTBiUAJQCTBpQGJQCUBpUGJQCVBicAJwCVBiQAlQaUBpkGlAaTBm4GlAZuBpkGmQZuBm8GkwZkBm0GYwZkBpMGYwaTBpYGYQZjBpYGlgaYAVsGWwaYAZcBXwZhBl0GYQaWBlsGWwaXAZUBlAFbBpUBlwYkAJUGJACYBiMAJACXBpgGIwCYBp4GmQaXBpUGmgaZBm8GlwaZBpoGlwaaBp0GmwaaBnIGmgabBp0GpAadBpsGlwadBpgGowadBpwGngadBqMGmAadBp4GngYcACMAHACeBiAAIACeBp8GIACfBs0GnwagBs0GnwaeBqEGoQaeBqMGnwahBqIGowacBqQGpAacBp0GowakBqUGpgakBpsGpganBqQGpgabBnIGpgZyBtsGpwamBtsGpwaoBqQGpAaoBqUGpQapBqMGpQbSBqkGowapBtAGowbQBqEGpQaqBtIGqgalBqsGqwalBqgGqgarBtEGrAarBq8GqwasBtEGqwauBq8GrQarBqgGrgarBrAGrAavBtUGsgavBrAGsAavBq4GrwayBtYGsga0BrcGsga3BrMGtAayBrUGtQayBrAGtQawBtwGtAa1BrYGuAa0BrYGtwa0BroGuga0BrgGvQa6BrgGswa3BroGswa6BrkGuga7BrwGuga8BrkGuga+BrsGvga6Br0Guwa+BrwGvga/BvIGvwa+BucGwwa+BvIGwAa+BsMGvgbABrwGvAbABsEGvAbBBrkGuQbBBrMGswbBBsIGwwbyBvEGxAbIBscGxQbHBtAGxwbGBtAGxgbHBskGxwbIBskGywbKBs0GygbLBsgGyAbLBswGyAbMBskGywbNBswGzAbNBs4GzgbNBqAGzAbOBskGogbOBqAGoAafBqIGzgaiBskGxgbJBs8GzwbJBqIGogahBs8GzwahBtAGxgbPBtAG0AapBtIG0AbSBsUG0wbFBtIGxQbTBscG0gaqBtEG0gbRBqwGxwbTBsQGxAbTBtgG0wbUBtgG1QbTBtIG0wbVBtQG1QbSBqwG2AbUBtUG1gbVBq8G1QbXBtgG1wbZBtgG1wbVBtYG2QbXBtoGwQbaBsIGqAanBtsGrQaxBrAGrQawBqsGrQbcBrEGsAaxBtwG3AZ0Bt0G3QZ0BrYG3AbdBrUGtQbdBrYG3wa2BnUGtgbfBt4G3wZ1BnwG3wZ8Bt4G4AbeBnwGtgbeBuAG4gbgBnwGfAblBuIG4QbgBuIG4gblBuEG4QblBuYG4QbmBuQG5AbmBugG5Aa/BucGvwbkBvIG5AbpBvIG6QbkBugG5wa4BuQG5Aa4BuEG4Qa4BuwG4QbsBuAG4AbsBrYGtgbsBrgG7Qa4BucGuAbtBr0G7QbnBr4G7Qa+Br0G7wTuBvIE8gTuBn4GfgbuBuUG5QbuBu8E5QbvBOMG4wbvBO0E5QbjBuYG5gbjBu0E5gbtBOUE5gbvBugG5gblBO8G6AbvBusG7wblBOQE7wbkBOsG6wbqBugG6AbqBvAG6QboBvAG8AbqBvEG8AbxBvIG8AbyBukG6wbkBPMG6wbzBuoG5ATjBPQG5AT0BvMG9AbjBOEE6gbzBvQG9wb0BuEE6gb0BvcG9wbhBMgE6gb3BvUG/wbqBvUG6gb/BvYG6gb2BvEG9wbIBMYE+Qb3BsYE9Qb3BvoG+gb3BvkG9Qb6BvgG+QbGBMME+QbDBMIE+Qb7BvoG+Qb8BvsG+Qb9BvwG/gb5BsIE+Qb+Bv0G/gbCBMAE+Ab/BvUG9gb/BvEGAAf/BvgG8Qb/BgAH8QYBB8MGAQfxBgAH1gYCB9cG1wYCB9oG2gYCB8IGwgYCB7MG1gYDBwIHAgcDB7MGAwfWBrIGAweyBrMG',Uint16Array);
  for(const s of [1,-1]){
    const pos=[],col=[],base=new THREE.Color('#ffd9c7'),pink=new THREE.Color('#e8948c'),c=new THREE.Color();
    for(let i=0;i<EV.length;i+=3){
      const y=1.445+EV[i]/1e5,z=EV[i+1]/1e5,h=EV[i+2]/1e5;
      pos.push(s*(sideX(y,z)+(h<.0016?h*1.8-.0006:h+.0017))-J.head[1],y-J.head[2],z-J.head[3]);
      const d=Math.hypot((y-1.444)/.015,(z+.001)/.01);
      c.copy(base).lerp(pink,Math.max(0,1-d)*.9); col.push(c.r,c.g,c.b);
    }
    const g=new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(EI,1));
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    g.computeVertexNormals();
    const ear=new THREE.Mesh(g,kulit); ear.name='ear'+(s>0?'L':'R'); bones.head.add(ear);
  }
  for(const s of [1,-1]) bones.head.add(decal('blush'+s,s*.052,1.424,.04,.022,c=>{
    c.translate(256,256);const r=c.createRadialGradient(0,0,0,0,0,256);
    r.addColorStop(0,'rgba(255,115,120,.24)');r.addColorStop(1,'rgba(255,105,115,0)');
    c.fillStyle=r;c.fillRect(-256,-256,512,512);
  }));
  const hair=makeHair();  hair.scale.x=.9; bones.head.add(hair);
  return { model, clip: idleClip(bones, eyes) };
}
