// Lecture des PDF e-Marque (résumé de match + feuille de match) à partir des mots vectoriels
import {wordsFromOps, matchGlyph} from './vecocr.js';
export function readPage(ol, OPS, lib){
  const W=wordsFromOps(ol.fnArray, ol.argsArray, OPS);
  for(const w of W){
    let t='', hmax=0; for(const g of w.glyphs) hmax=Math.max(hmax,g.h);
    w.glyphs.forEach((g,i)=>{ if(i&&g.bb[0]-w.glyphs[i-1].bb[2]>0.38*hmax) t+=' '; t+=matchGlyph(g,lib); });
    w.text=t; delete w.glyphs;
  }
  for(const w of W) w.yc=(w.bb[1]+w.bb[3])/2;
  W.sort((a,b)=>a.yc-b.yc);
  const rows=[]; for(const w of W){const r=rows[rows.length-1]; if(r&&Math.abs(r.y-w.yc)<2.6) r.w.push(w); else rows.push({y:w.yc,w:[w]});}
  rows.forEach(r=>r.w.sort((a,b)=>a.bb[0]-b.bb[0]));
  return rows;
}
// 2e page du résumé, courbe « Progression du score » : minute du dernier panier (l'axe du temps s'arrête là).
// La courbe est un tracé d'au moins 8 points ; les repères 0 et 20 (minutes) écrits sous l'axe donnent l'échelle.
export function finCourbe(ol, OPS, rows){
  const N={}; for(const k in OPS) N[OPS[k]]=k;
  let T=[1,0,0,1,0,0], x1=null;
  ol.fnArray.forEach((f,i)=>{const k=N[f], a=ol.argsArray[i];
    if(k==='transform'){T=a;return;} if(k!=='constructPath') return;
    const [op,[d]]=a; if(N[op]!=='stroke'||!d) return;
    let n=0,mx=-1e9; for(let j=0;j<d.length;){const c=d[j]; if(c<=1){n++;mx=Math.max(mx,d[j+1]);j+=3;} else if(c===2)j+=7; else if(c===3)j+=5; else j++;}
    if(n>=8&&T[0]>0&&!T[1]) x1=Math.max(x1??-1e9,mx*T[0]+T[4]);});
  const cx=w=>(w.bb[0]+w.bb[2])/2, r=rows.filter(r=>r.w[0]?.text==='0'&&r.w[1]?.text==='20').pop();
  if(x1==null||!r) return null;
  const x0=cx(r.w[0]), min=20*(x1-x0)/(cx(r.w[1])-x0);
  return min>0&&min<90?Math.round(min*10)/10:null;
}
// nombre de prolongations : 0 si aucun point en prolongation sur la feuille ou le résumé ; sinon d'après la minute du dernier panier
// (45 min = 1, 50 min = 2…). Courbe absente ou illisible : 1, le cas de loin le plus courant.
export function nbProlongations(R, Fe){
  const pts=(Fe?.prol?.a||0)+(Fe?.prol?.b||0)+(R?.locaux?.prol||0)+(R?.visiteurs?.prol||0);
  return pts?Math.min(6,Math.max(1,R?.fin?Math.ceil((R.fin-40)/5-0.04):1)):0;
}
const num=t=>/^\d+$/.test(t)?+t:null;
const tme=t=>{const m=/^(\d{1,3}):(\d{2})$/.exec(t);return m?(+m[1])*60+(+m[2]):null;};
export function parseResume(rows){
  const all=rows.flatMap(r=>r.w.map(w=>({...w,y:r.y})));
  const find=re=>all.find(w=>re.test(w.text.replace(/ /g,'')));
  const out={fin:rows.fin??null,equipeA:'',equipeB:'',date:'',rencontre:'',locaux:{joueurs:[]},visiteurs:{joueurs:[]}};
  const eqA=find(/^ÉquipeA$/), eqB=find(/^ÉquipeB$/);
  const right=(w)=>all.filter(v=>Math.abs(v.y-w.y)<2.5&&v.bb[0]>w.bb[2]).sort((a,b)=>a.bb[0]-b.bb[0]).map(v=>v.text).join(' ');
  if(eqA) out.equipeA=right(eqA); if(eqB) out.equipeB=right(eqB);
  const d=find(/^Date$/); if(d){const n=all.filter(v=>Math.abs(v.y-d.y)<2.5&&v.bb[0]>d.bb[2]).sort((a,b)=>a.bb[0]-b.bb[0])[0]; if(n) out.date=n.text;}
  const rn=find(/^RencontreN°$/); if(rn){const n=all.filter(v=>v.y>rn.y+3&&v.y<rn.y+14&&Math.abs(v.bb[0]-rn.bb[0])<3)[0]; if(n) out.rencontre=n.text;}
  const yV=(find(/^VISITEURS$/)||{y:1e9}).y;
  for(const r of rows){
    const ws=r.w, side=r.y<yV?out.locaux:out.visiteurs;
    const t0=ws[0].text.replace(/ /g,'');
    const nums=ws.filter(w=>w.bb[0]>320).map(w=>num(w.text.replace(/ /g,'')));
    const time=ws.map(w=>tme(w.text.replace(/ /g,''))).find(v=>v!==null);
    const nom0=ws.filter(w=>w.bb[0]>45&&w.bb[0]<250).map(w=>w.text).join(' ').trim();
    // temps de jeu parfois absent du résumé (colonne vide) : le joueur est gardé, sans minutes
    if(num(t0)!==null && ws[0].bb[0]<45 && nums.length>=7 && (time!==undefined || /[A-Za-z]/.test(nom0))){
      const name=ws.filter(w=>w.bb[0]>45&&w.bb[0]<250).map(w=>w.text).join(' ');
      const [pts,tirs,p3,p2i,p2e,lf,fautes]=nums.slice(-7);
      side.joueurs.push({num:num(t0),nom:name,sec:time===undefined?null:time,pts,tirs,p3,p2i,p2e,lf,fautes});
    } else if(/^TotalÉquipe/.test(t0)) { const [pts,tirs,p3,p2i,p2e,lf,fautes]=nums.slice(-7); side.total={sec:time||null,pts,tirs,p3,p2i,p2e,lf,fautes}; }
    else if(/^Total1èreMi/.test(t0)) side.mt1=nums.slice(-7)[0];
    else if(/^Total2èmeMi/.test(t0)) side.mt2=nums.slice(-7)[0];
    else if(/^TotalProlong/.test(t0)) side.prol=nums.slice(-7)[0];
  }
  return out;
}
export function parseFeuille(rows){
  const all=rows.flatMap(r=>r.w.map(w=>({...w,y:r.y,t:w.text.replace(/ /g,'')})));
  const qt=[];
  const res=all.find(v=>/^RÉSULTATS/.test(v.t)); const y0=res?res.y:0;
  for(const q of ['QT1','QT2','QT3','QT4']){
    const w=all.find(v=>v.t===q&&v.y>y0); if(!w){qt.push(null);continue;}
    const seq=all.filter(v=>Math.abs(v.y-w.y)<4&&v.bb[0]>w.bb[2]&&v.bb[0]<w.bb[2]+120&&v.t!==w.t).sort((a,b)=>a.bb[0]-b.bb[0]);
    let a=null,b=null; for(let i=0;i<seq.length-1;i++){ if(seq[i].t==='A'&&num(seq[i+1].t)!==null) a=num(seq[i+1].t); if(seq[i].t==='B'&&num(seq[i+1].t)!==null) b=num(seq[i+1].t);}
    qt.push({a,b});
  }
  let prol=null; const p=all.find(v=>v.t==='Prolongations'&&v.y>y0);
  if(p){const seq=all.filter(v=>Math.abs(v.y-p.y)<4&&v.bb[0]>p.bb[2]).sort((a,b)=>a.bb[0]-b.bb[0]); let a=null,b=null; for(let i=0;i<seq.length-1;i++){if(seq[i].t==='A'&&num(seq[i+1].t)!==null)a=num(seq[i+1].t);if(seq[i].t==='B'&&num(seq[i+1].t)!==null)b=num(seq[i+1].t);} if(a!==null||b!==null) prol={a,b};}
  // date et numéro de rencontre (pour relier la feuille au bon match lors d'un import groupé)
  let date=null,rencontre=null;
  const iD=all.findIndex(v=>v.t==='Date'); if(iD>=0){const d=all.slice(iD+1,iD+4).find(v=>/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(v.t)); if(d) date=d.t;}
  const rc=all.find(v=>/^Rencontre/.test(v.t)); if(rc){const n=all.filter(v=>v.y>rc.y&&v.y<rc.y+20&&/^\d{3,6}$/.test(v.t)).sort((a,b)=>Math.abs(a.bb[0]-rc.bb[0])-Math.abs(b.bb[0]-rc.bb[0]))[0]; if(n) rencontre=n.t;}
  return {qt,prol,date,rencontre};
}
