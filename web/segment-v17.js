import {compare} from './diff.js';
import {compareAnchored} from './align-v17.js';
export function comparePDF(a,b,audit){
 const key=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
 function split(lines){
  const pages=new Set(lines.map(l=>l.page).filter(Boolean)),freq=new Map();
  const zone=l=>l.source==='digital'&&l.pageHeight&& (l.y>l.pageHeight*.88?'header':l.y<l.pageHeight*.12?'footer':'');
  const signature=l=>zone(l)+'|'+key(l.text).replace(/^\d+\s*\/\s*\d+$/,'#/#');
  for(const l of lines)if(zone(l)){const k=signature(l);if(!freq.has(k))freq.set(k,new Set());freq.get(k).add(l.page)}
  const meta=[],body=[];for(const l of lines){if(pages.size>=3&&zone(l)&&freq.get(signature(l)).size>=Math.max(3,Math.ceil(pages.size*.6)))meta.push({...l,zone:zone(l),signature:signature(l)});else body.push(l)}return {meta,body};
 }
 const x=split(a),y=split(b);audit.repeatedMargins={original:x.meta,modified:y.meta};
 const unique=ls=>Array.from(new Map(ls.map(l=>[l.signature,{...l,text:l.signature.split('|').slice(1).join('|'),occurrences:ls.filter(z=>z.signature===l.signature).map(z=>({page:z.page,text:z.text}))}])).values());
 audit.marginChanges=compare(unique(x.meta),unique(y.meta)).filter(z=>z.type!=='Igual');
 const tokens=ls=>ls.flatMap(l=>key(l.text).split(' ').filter(Boolean).map((text,i)=>({text,n:l.n,page:l.page,source:l.source,confidence:l.confidence,startLine:i===0})));
 const u=tokens(x.body),v=tokens(y.body);if(u.length+v.length>150000)throw Error('Documento demasiado extenso');
 const raw=compareAnchored(u,v),out=[];let eq=[];
 const pack=ts=>ts.length?[{text:ts.map(t=>t.text).join(' '),n:ts[0].n,pages:[...new Set(ts.map(t=>t.page).filter(Boolean))],lines:[...new Set(ts.map(t=>t.n))]}]:[];
 function flush(){while(eq.length){const c=eq.splice(0,18);out.push({type:'Igual',a:pack(c.flatMap(z=>z.a)),b:pack(c.flatMap(z=>z.b))})}}
 for(const z of raw){if(z.type==='Igual'){eq.push(z);if(eq.length===18)flush()}else{flush();out.push({type:z.type,a:pack(z.a),b:pack(z.b)})}}flush();
 audit.relocationCandidates=[];audit.spacingCandidates=[];
 for(let i=0;i<out.length;i++){const z=out[i];if(z.type==='Modificado'&&z.a[0].text.replace(/\s/gu,'')===z.b[0].text.replace(/\s/gu,''))audit.spacingCandidates.push({block:i,original:z.a,modified:z.b,reason:'Revisar separación de palabras; no descartado'});
 if(z.type==='Eliminado'&&z.a[0].text.split(' ').length>=5){const matches=out.map((w,j)=>w.type==='Agregado'&&w.b[0].text===z.a[0].text?j:-1).filter(j=>j>=0);if(matches.length===1)audit.relocationCandidates.push({deletedBlock:i,addedBlock:matches[0],original:z.a,modified:out[matches[0]].b})}}
 audit.coverage={originalTokens:u.length,modifiedTokens:v.length,originalAccounted:raw.reduce((n,z)=>n+z.a.length,0),modifiedAccounted:raw.reduce((n,z)=>n+z.b.length,0)};
 if(audit.coverage.originalTokens!==audit.coverage.originalAccounted||audit.coverage.modifiedTokens!==audit.coverage.modifiedAccounted)throw Error('Error de cobertura de tokens');
 // Preserve every original block in the audit before contextual grouping.
 audit.rawBlocks=out;
 const grouped=[];
 for(let i=0;i<out.length;i++){
  const z=out[i];
  if(z.type==='Igual'){grouped.push(z);continue}
  const parts=[z];let j=i;
  while(j+2<out.length && out[j+1].type==='Igual' && out[j+2].type!=='Igual'){
   const bridge=out[j+1],next=out[j+2];
   const t=bridge.a.map(x=>x.text).join(' ');
   if(t.split(' ').length>5 || /[.;:!?]/u.test(t) || !parts.at(-1).a.length || !parts.at(-1).b.length || !next.a.length || !next.b.length)break;
   const same=(side)=>{const p=parts.at(-1)[side].at(-1)?.pages||[],q=next[side][0]?.pages||[];return p.length===1&&q.length===1&&p[0]===q[0]};
   if(!same('a')||!same('b'))break;
   parts.push(bridge,next);j+=2;
  }
  if(parts.length===1)grouped.push(z);
  else {const merge=side=>{const ls=parts.flatMap(p=>p[side]);return [{text:ls.map(l=>l.text).join(' '),n:ls[0].n,pages:[...new Set(ls.flatMap(l=>l.pages))],lines:[...new Set(ls.flatMap(l=>l.lines))]}]};grouped.push({type:'Modificado',a:merge('a'),b:merge('b')});}
  i=j;
 }
 audit.contextGrouping={before:out.filter(z=>z.type!=='Igual').length,after:grouped.filter(z=>z.type!=='Igual').length};
 return grouped;
}