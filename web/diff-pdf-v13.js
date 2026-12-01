import {comparePDF as baseline} from './diff-pdf-v12.js';
export function classify(blocks,audit){
 const text=(z,s)=>z[s].map(l=>l.text).join(' ');
 const compact=s=>s.replace(/\s/gu,'');
 const result=blocks.map(z=>({...z}));
 const removed=new Map(),added=new Map();
 for(let i=0;i<result.length;i++){
 const z=result[i];
 if(z.type==='Modificado'&&compact(text(z,'a'))===compact(text(z,'b')))z.type='Espaciado';
 if(z.type==='Eliminado'||z.type==='Agregado'){
 const s=text(z,z.type==='Eliminado'?'a':'b');
 if(s.split(/\s+/u).length<5)continue;
 const m=z.type==='Eliminado'?removed:added;
 m.set(s,[...(m.get(s)||[]),i]);
 }}
 let count=0;
 for(const [s,ids] of removed){const targets=added.get(s);
 if(ids.length!==1||targets?.length!==1)continue;
 // A unique changed pair is a candidate, not proof of relocation.
 const i=ids[0],j=targets[0],id=++count;
 result[i]={...result[i],type:'Reubicación candidata',relocationId:id,relocationRole:'original'};
 result[j]={...result[j],type:'Reubicación candidata',relocationId:id,relocationRole:'modified'};
 }
 audit.classification={spacing:result.filter(z=>z.type==='Espaciado').length,relocationCandidates:count,tableAlignment:'No validada; extracción textual sin estructura de celdas'};
 return result;
}
export function comparePDF(a,b,audit){return classify(baseline(a,b,audit),audit)}
export function findings(blocks){
 const out=[],pairs=new Map();
 for(const z of blocks){if(z.type==='Igual')continue;
 if(z.relocationId){let p=pairs.get(z.relocationId);if(!p){p={type:z.type,a:[],b:[],relocationId:z.relocationId};pairs.set(z.relocationId,p);out.push(p)}p.a.push(...z.a);p.b.push(...z.b)}
 else out.push(z);
 }return out;
}
