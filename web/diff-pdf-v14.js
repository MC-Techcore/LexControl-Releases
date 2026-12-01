import {comparePDF as baseline,findings} from './diff-pdf-v13.js';
export {findings};
const norm=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
const join=ls=>norm(ls.map(l=>l.text).join(' '));
export function comparePDF(a,b,audit){
 const blocks=baseline(a,b,audit);
 const sides=[['original','a',a],['modified','b',b]];
 audit.pagination={};audit.marginInventory={};audit.sequenceCoverage={};audit.geometry={};
 for(const [name,side,lines] of sides){
 const margins=audit.repeatedMargins[name],excluded=new Set(margins.map(l=>l.n));
 const body=lines.filter(l=>!excluded.has(l.n));
 const expected=join(body),actual=join(blocks.flatMap(z=>z[side]));
 if(expected!==actual)throw Error('Secuencia textual inconsistente: '+name);
 audit.sequenceCoverage[name]={verified:true,characters:expected.length,marginLines:margins.length,bodyLines:body.length};
 const pages=[...new Set(lines.map(l=>l.page).filter(Boolean))];
 audit.pagination[name]={pages:pages.length?Math.max(...pages):null,extractedPages:pages};
 audit.marginInventory[name]=lines.filter(l=>l.source==='digital'&&l.pageHeight&&(l.y>l.pageHeight*.88||l.y<l.pageHeight*.12)).map(l=>({page:l.page,n:l.n,text:l.text,y:l.y,excluded:excluded.has(l.n)}));
 audit.geometry[name]=lines.filter(l=>l.items?.length>1).flatMap(l=>l.items.slice(1).map((item,i)=>({page:l.page,n:l.n,left:l.items[i].text,right:item.text,gap:item.x-l.items[i].x-l.items[i].width})).filter(g=>g.gap>12));
 }
 audit.pagination.changed=audit.pagination.original.pages!==audit.pagination.modified.pages;
 audit.reviewCandidates={renumbering:[],spacing:[],table:[]};
 for(const [i,z] of findings(blocks).entries()){
 const x=join(z.a),y=join(z.b),id=i+1;
 if(z.type==='Espaciado')audit.reviewCandidates.spacing.push({id,original:z.a,modified:z.b,status:'No confirmado visualmente'});
 if(z.type==='Modificado'&&/^(?:[a-z]|\d+(?:\.\d+)*)[.)]?$/iu.test(x)&&/^(?:[a-z]|\d+(?:\.\d+)*)[.)]?$/iu.test(y))audit.reviewCandidates.renumbering.push({id,original:x,modified:y,status:'Candidato; verificar inciso'});
 const evidence=(name,ls)=>audit.geometry[name].filter(g=>ls.some(l=>(l.lines||[l.n]).includes(g.n)));
 const original=evidence('original',z.a),modified=evidence('modified',z.b);
 if(original.length||modified.length)audit.reviewCandidates.table.push({id,original,modified,status:'Separaciones geométricas; no prueban celdas'});
 }
 audit.classification.tableAlignment='Evidencia geométrica candidata; estructura de celdas no confirmada';
 return blocks;
}
