import {compare} from './diff.js';
const marker=/^(?:[a-z]|\d+(?:\.\d+)*|[ivxlcdm]+)[.)]$/iu;
const sentenceEnd=t=>/[.!?]$/u.test(t)&&!marker.test(t)&&t.length>2;
// Anchor only unique, unchanged list-item openings. Preserve input order.
export function compareAnchored(a,b){
 function anchors(ts){
  const m=new Map();
  for(let i=0;i+4<ts.length;i++){
   if(!ts[i].startLine||!marker.test(ts[i].text))continue;
   const prefix=ts.slice(i+1,i+5);
   if(prefix.some(t=>marker.test(t.text)))continue;
   const key=prefix.map(t=>t.text).join(' ');
   m.set(key,[...(m.get(key)||[]),i]);
  }return m;
 }
 const x=anchors(a),y=anchors(b),pairs=[];
 for(const [k,ids] of x){const js=y.get(k);if(ids.length===1&&js?.length===1)pairs.push([ids[0],js[0]])}
 if(pairs.some((p,i)=>i>0&&p[1]<=pairs[i-1][1]))return shiftBoundaries(compare(a,b));
 const cuts=[[0,0],...pairs.filter(p=>p[0]!==0||p[1]!==0),[a.length,b.length]];
 const out=[];
 for(let i=1;i<cuts.length;i++){
  const [s,t]=cuts[i-1],[u,v]=cuts[i];
  out.push(...shiftBoundaries(compare(a.slice(s,u),b.slice(t,v))));
 }
 return out;
}
// If an insertion/deletion is ambiguously aligned across the same sentence-ending
// word, prefer the earlier occurrence as unchanged. Swap references, not strings.
export function shiftBoundaries(raw){
 const out=[];
 for(let i=0;i<raw.length;i++){
  const z=raw[i],next=raw[i+1];
  if((z.type==='Agregado'||z.type==='Eliminado')&&next?.type==='Igual'){
   const side=z.type==='Agregado'?'b':'a',ts=z[side],matched=next[side][0];
   if(ts.length>1&&matched&&ts[0].text===matched.text&&sentenceEnd(matched.text)){
    out.push({...next,[side]:[ts[0]]});
    out.push({...z,[side]:[...ts.slice(1),matched]});
    i++;continue;
   }
  }
  out.push(z);
 }
 return out;
}
