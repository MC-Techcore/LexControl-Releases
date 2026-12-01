import {comparePDF as baseline,findings} from './diff-pdf-v14.js';
import {classify} from './diff-pdf-v13.js';
import {comparePDF as rawSegment} from './segment-v17.js';
const segment=(a,b,audit)=>classify(rawSegment(a,b,audit),audit);
import {phaseTable,structuralAudit} from './phase-table-v16.js';
export {findings};
const norm=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
const join=ls=>norm(ls.map(l=>l.text).join(' '));
export function comparePDF(a,b,audit){
 const original=baseline(a,b,audit);
 const body=(ls,k)=>{const excluded=new Set(audit.repeatedMargins[k].map(l=>l.n));return ls.filter(l=>!excluded.has(l.n))};
 const u=body(a,'original'),v=body(b,'modified');
 audit.structuralTables=structuralAudit(u,v);
 const x=phaseTable(u),y=phaseTable(v);
 const structured=Boolean(x&&y&&audit.structuralTables.cells);
 const result=[],raw=[],expected={a:[],b:[]},segments=[];
 let relocations=0;
 function append(left,right,label){
  const local={};const strip=ls=>ls.map(l=>({...l,pageHeight:undefined}));
  const blocks=segment(strip(left),strip(right),local);
  for(const [side,ls] of [['a',left],['b',right]]){
   if(join(ls)!==join(blocks.flatMap(z=>z[side])))throw Error('Cobertura de segmento: '+label+' '+side);
   expected[side].push(...ls);
  }
  const offset=relocations;
  result.push(...blocks.map(z=>({...z,...(z.relocationId?{relocationId:z.relocationId+offset}:{}),segment:label})));
  raw.push(...local.rawBlocks.map(z=>({...z,segment:label})));
  relocations+=local.classification.relocationCandidates;
  segments.push({label,coverage:local.coverage});
 }
 try{
  if(structured){
  append(u.slice(0,x.start+1),v.slice(0,y.start+1),'Texto anterior y encabezado de tabla');
  for(const [phase,row] of x.rows)for(let c=0;c<4;c++)append(row[c],y.rows.get(phase)[c],phase+' '+['Fase','Descripción','Criterios de aceptación','Términos de pago'][c]);
  append(u.slice(x.end),v.slice(y.end),'Texto posterior a tabla');
  }else append(u,v,'Texto documental');
  for(const side of ['a','b'])if(join(expected[side])!==join(result.flatMap(z=>z[side])))throw Error('Cobertura canónica: '+side);
 }catch(e){audit.structuralTables.status='Reconocida, pero comparación segmentada no validada: '+e.message;return original}
 audit.originalLinearComparison={sequenceCoverage:audit.sequenceCoverage,coverage:audit.coverage,changes:findings(original),reviewCandidates:audit.reviewCandidates,rawBlocks:audit.rawBlocks};
 audit.rawBlocks=raw;audit.segmentCoverage=segments;
 audit.coverage=Object.fromEntries(['originalTokens','modifiedTokens','originalAccounted','modifiedAccounted'].map(k=>[k,segments.reduce((n,s)=>n+s.coverage[k],0)]));
 audit.sequenceCoverage={original:{verified:true,order:structured?'row-major':'linear',characters:join(expected.a).length},modified:{verified:true,order:structured?'row-major':'linear',characters:join(expected.b).length}};
 audit.spacingCandidates=result.flatMap((z,i)=>z.type==='Espaciado'?[{block:i,original:z.a,modified:z.b}]:[]);
 audit.relocationCandidates=findings(result).filter(z=>z.relocationId);
 audit.reviewCandidates={renumbering:[],spacing:[],table:[]};
 for(const [i,z] of findings(result).entries()){
  if(z.type==='Espaciado')audit.reviewCandidates.spacing.push({id:i+1,original:z.a,modified:z.b});
  if(z.type==='Modificado'&&/^(?:[a-z]|\d+(?:\.\d+)*)[.)]?$/iu.test(join(z.a))&&/^(?:[a-z]|\d+(?:\.\d+)*)[.)]?$/iu.test(join(z.b)))audit.reviewCandidates.renumbering.push({id:i+1,original:join(z.a),modified:join(z.b)});
 }
 audit.contextGrouping={before:raw.filter(z=>z.type!=='Igual').length,after:result.filter(z=>z.type!=='Igual').length};
 audit.classification={spacing:audit.spacingCandidates.length,relocationCandidates:relocations,tableAlignment:structured?'Comparación independiente por celda; orden canónico por fase':'Comparación textual con anclajes únicos'};
 if(structured)audit.structuralTables.status='Tabla comparada por celdas; cobertura verificada';
 return result;
}
