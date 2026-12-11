// Lecture vectorielle des PDF e-Marque : chaque mot est un tracé rempli ; on découpe en glyphes.
export function wordsFromOps(fnArray, argsArray, OPS){
  const N={}; for(const k in OPS) N[OPS[k]]=k;
  const words=[]; let fill='#000000';
  for(let i=0;i<fnArray.length;i++){
    const f=N[fnArray[i]], a=argsArray[i];
    if(f==='setFillRGBColor') fill=String(a);
    if(f!=='constructPath') continue;
    const [op,[d]]=a; if(N[op]!=='fill'&&N[op]!=='eoFill') continue;
    if(!d||d.length<20) continue; // rectangles de cellules
    // découper en sous-tracés
    const subs=[]; let cur=null;
    for(let j=0;j<d.length;){
      const c=d[j];
      if(c===0){cur={ops:'M',pts:[d[j+1],d[j+2]]};subs.push(cur);j+=3;}
      else if(c===1){cur.ops+='L';cur.pts.push(d[j+1],d[j+2]);j+=3;}
      else if(c===2){cur.ops+='C';cur.pts.push(d[j+1],d[j+2],d[j+3],d[j+4],d[j+5],d[j+6]);j+=7;}
      else if(c===3){cur.ops+='Q';cur.pts.push(d[j+1],d[j+2],d[j+3],d[j+4]);j+=5;}
      else if(c===4){cur.ops+='Z';j+=1;}
      else {j+=1;}
    }
    for(const s of subs){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let k=0;k<s.pts.length;k+=2){x0=Math.min(x0,s.pts[k]);x1=Math.max(x1,s.pts[k]);y0=Math.min(y0,s.pts[k+1]);y1=Math.max(y1,s.pts[k+1]);}s.bb=[x0,y0,x1,y1];}
    // regrouper les sous-tracés qui se chevauchent en x => glyphes
    subs.sort((p,q)=>p.bb[0]-q.bb[0]);
    const gl=[];
    for(const s of subs){const g=gl[gl.length-1]; const cx=(s.bb[0]+s.bb[2])/2; const gx=g?(g.bb[0]+g.bb[2])/2:0; if(g&&((cx>=g.bb[0]&&cx<=g.bb[2])||(gx>=s.bb[0]&&gx<=s.bb[2]))){g.subs.push(s);g.bb=[Math.min(g.bb[0],s.bb[0]),Math.min(g.bb[1],s.bb[1]),Math.max(g.bb[2],s.bb[2]),Math.max(g.bb[3],s.bb[3])];} else gl.push({subs:[s],bb:s.bb.slice()});}
    let X0=1e9,Y0=1e9,X1=-1e9,Y1=-1e9; for(const g of gl){X0=Math.min(X0,g.bb[0]);Y0=Math.min(Y0,g.bb[1]);X1=Math.max(X1,g.bb[2]);Y1=Math.max(Y1,g.bb[3]);}
    words.push({bb:[X0,Y0,X1,Y1],fill,glyphs:gl.map(g=>feat(g))});
  }
  return words;
}
function feat(g){
  // ordre canonique des sous-tracés : par x puis y
  const subs=g.subs.slice().sort((a,b)=>(a.bb[1]-b.bb[1])||(a.bb[0]-b.bb[0]));
  const h=Math.max(g.bb[3]-g.bb[1],0.01);
  const ops=subs.map(s=>s.ops).join('|');
  const v=[];
  for(const s of subs) for(let k=0;k<s.pts.length;k+=2){v.push((s.pts[k]-g.bb[0])/h,(s.pts[k+1]-g.bb[1])/h);}
  return {ops,v,h,w:g.bb[2]-g.bb[0],bb:g.bb};
}
export function matchGlyph(f, lib){
  let best=null,bd=1e9;
  for(const e of lib){ if(e.ops!==f.ops||e.v.length!==f.v.length) continue;
    let d=0; for(let i=0;i<f.v.length;i++){const t=Math.abs(f.v[i]-e.v[i]); if(t>d)d=t; if(d>bd)break;}
    if(d<bd){bd=d;best=e;} }
  return bd<0.08?best.ch:'?';
}
export function readWords(words, lib){ return words.map(w=>({...w,text:w.glyphs.map(g=>matchGlyph(g,lib)).join('')})); }
