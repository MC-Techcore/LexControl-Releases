const norm=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
const phase=/^(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\.$/;
const names=['Fase','Descripción','Criterios de aceptación','Términos de pago'];
const joinItems=items=>norm(items.map((t,i)=>{const p=items[i-1];return (p&&t.x-p.x-p.width>Math.max(.8,t.height*.12)?' ':'')+t.text}).join(''));
export function phaseTable(lines){
 const h=lines.findIndex(l=>/^Fase\s+Descripción\s+Criterios de aceptación\s+Términos de pago$/iu.test(norm(l.text)));
 const end=lines.findIndex((l,i)=>i>h&&/^Tabla\s+\d+\s+Entregables y términos de pago$/iu.test(norm(l.text)));
 if(h<0||end<=h)return null;
 const body=lines.slice(h+1,end);
 if(body.some(l=>l.source!=='digital'||!l.items?.length||l.items.some(t=>!Number.isFinite(t.x)||!Number.isFinite(t.width))))return null;
 const starts=body.map(l=>l.items.filter(t=>t.text.trim()));
 const markers=starts.map((g,i)=>phase.test(norm(g[0]?.text||''))?i:-1).filter(i=>i>=0);
 if(markers.length<2||markers[0]!==0)return null;
 // First complete row establishes left-aligned body anchors, not centered headers.
 const first=starts.slice(0,markers[1]);
 const description=first[0][1]?.x;
 const other=first.slice(1).map(g=>g[0]?.x).filter(x=>x>description+3).sort((a,b)=>a-b);
 const clusters=[];for(const x of other)if(!clusters.length||x-clusters.at(-1)>3)clusters.push(x);
 if(!Number.isFinite(description)||clusters.length!==2)return null;
 const anchors=[description,...clusters],cuts=anchors.map(x=>x-3);
 const headers=names.map(n=>lines[h].items?.find(t=>norm(t.text)===n));
 if(headers.some((t,i)=>!t||cuts.filter(x=>t.x>=x).length!==i))return null;
 const rows=new Map();let row=null,assigned=0,total=0;
 for(const [i,l] of body.entries()){
  const groups=[[],[],[],[]];
  for(const t of starts[i]){
   total++;const c=cuts.filter(x=>t.x>=x).length;
   if(c<3&&t.x+t.width>cuts[c]+3)return null;
   groups[c].push(t);assigned++;
  }
  const marker=joinItems(groups[0]);
  if(marker){if(!phase.test(marker)||rows.has(marker))return null;row=[[],[],[],[]];rows.set(marker,row)}
  if(!row)return null;
  const rebuilt=groups.filter(g=>g.length).map(joinItems).join(' ');
  if(norm(rebuilt)!==norm(l.text))return null;
  for(let c=0;c<4;c++)if(groups[c].length)row[c].push({text:joinItems(groups[c]),n:l.n,page:l.page,source:l.source});
 }
 if(rows.size!==markers.length||[...rows.values()].some(r=>r.some(c=>!c.length))||assigned!==total)return null;
 return {start:h,end,rows,anchors,coverage:{assigned,total,verified:true}};
}
export function cellText(ls){return norm(ls.map(l=>l.text).join(' '))}
export function structuralAudit(a,b){
 const x=phaseTable(a),y=phaseTable(b);
 if(!x||!y||[...x.rows.keys()].join('|')!==[...y.rows.keys()].join('|'))return {status:'No reconocida con seguridad; conservar comparación textual'};
 const cells=[];
 for(const [key,row] of x.rows)for(let c=1;c<4;c++){
  const original=row[c],modified=y.rows.get(key)[c],u=cellText(original),v=cellText(modified);
  cells.push({phase:key,column:names[c],original,modified,status:u===v?'Igual':u.replace(/-\s+/gu,'-')===v.replace(/-\s+/gu,'-')?'Espaciado candidato':'Modificado'});
 }
 return {status:'Tabla reconocida con cobertura textual verificada',cells,coverage:{original:x.coverage,modified:y.coverage},anchors:{original:x.anchors,modified:y.anchors}};
}
