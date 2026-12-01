// Conservative recognition of four-column phase tables. No inferred missing text.
const norm=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
const phase=/^(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\.$/;
export function phaseTable(lines){
 const h=lines.findIndex(l=>/^Fase\s+Descripción\s+Criterios de aceptación\s+Términos de pago$/iu.test(norm(l.text)));
 if(h<0)return null;
 const end=lines.findIndex((l,i)=>i>h&&/^Tabla\s+\d+\s+Entregables y términos de pago$/iu.test(norm(l.text)));
 if(end<0)return null;
 const header=lines[h].items||[];
 const anchors=['Fase','Descripción','Criterios de aceptación','Términos de pago'].map(t=>header.find(i=>norm(i.text)===t)?.x);
 if(anchors.some(x=>!Number.isFinite(x))||anchors.some((x,i)=>i&&x<=anchors[i-1]))return null;
 const cuts=anchors.slice(1).map((x,i)=>(x+anchors[i])/2);
 const rows=new Map();let row=null;
 for(const l of lines.slice(h+1,end)){
  if(!l.items?.length||l.source!=='digital')return null;
  let groups=[[],[],[],[]];
  let prev=null,c=null;
  for(const item of l.items){
   if(!item.text.trim())continue;
   // Assign by start coordinate, not by gap between adjacent glyphs.
   const candidate=cuts.filter(x=>item.x>=x).length;
   if(prev===null||(candidate!==c&&item.x-prev.x-prev.width>8))c=candidate;
   // A text run can extend across a midpoint; only its start is used.
   groups[c].push(item);prev=item;
  }
  const marker=norm(groups[0].map(i=>i.text).join(' '));
  if(marker){if(!phase.test(marker)||rows.has(marker))return null;row=[[],[],[],[]];rows.set(marker,row)}
  if(!row)return null;
  for(let c=0;c<4;c++)if(groups[c].length){
   const text=norm(groups[c].map((item,i,all)=>{const prev=all[i-1];return (prev&&item.x-prev.x-prev.width>Math.max(.8,item.height*.12)?' ':'')+item.text}).join(''));
   row[c].push({text,n:l.n,page:l.page,source:l.source});
  }
 }
 if(rows.size<2||[...rows.values()].some(r=>r.some(c=>!c.length)))return null;
 return {start:h,end,rows};
}
export function cellText(ls){return norm(ls.map(l=>l.text).join(' '))}
export function structuralAudit(a,b){
 const x=phaseTable(a),y=phaseTable(b);
 if(!x||!y||[...x.rows.keys()].join('|')!==[...y.rows.keys()].join('|'))return {status:'No reconocida con seguridad; conservar comparación textual'};
 const cells=[];
 for(const [key,row] of x.rows)for(let c=1;c<4;c++){
  const original=row[c],modified=y.rows.get(key)[c],u=cellText(original),v=cellText(modified);
  cells.push({phase:key,column:['Fase','Descripción','Criterios de aceptación','Términos de pago'][c],original,modified,status:u===v?'Igual':u.replace(/-\s+/gu,'-')===v.replace(/-\s+/gu,'-')?'Espaciado candidato':'Modificado'});
 }
 return {status:'Tabla candidata reconocida por encabezados y fases; verificar contra PDF',cells};
}
