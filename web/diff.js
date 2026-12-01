// LexControl Web: alineación por bloques comunes, sin almacenamiento.
export function compare(a,b,limit=12000000){
 let budget=limit, out=[];
 function walk(i,j,k,l){
  while(i<j&&k<l&&a[i].text===b[k].text){out.push({type:'Igual',a:[a[i++]],b:[b[k++]]});}
  let tail=[];while(i<j&&k<l&&a[j-1].text===b[l-1].text)tail.push({type:'Igual',a:[a[--j]],b:[b[--l]]});
  if(i===j||k===l){if(i!==j||k!==l)out.push({type:i===j?'Agregado':'Eliminado',a:a.slice(i,j),b:b.slice(k,l)});}
  else{
   const pos=new Map();for(let n=k;n<l;n++){let p=pos.get(b[n].text)||[];p.push(n);pos.set(b[n].text,p);}
   let prev=new Map(),best=0,bi=i,bk=k;
   for(let n=i;n<j;n++){let next=new Map();for(const m of pos.get(a[n].text)||[]){if(--budget<0)throw Error('Comparación demasiado compleja; divide los documentos en secciones.');let v=(prev.get(m-1)||0)+1;next.set(m,v);if(v>best){best=v;bi=n-v+1;bk=m-v+1;}}prev=next;}
   if(!best)out.push({type:'Modificado',a:a.slice(i,j),b:b.slice(k,l)});
   else{walk(i,bi,k,bk);for(let n=0;n<best;n++)out.push({type:'Igual',a:[a[bi+n]],b:[b[bk+n]]});walk(bi+best,j,bk+best,l);}
  }
  out.push(...tail.reverse());
 }
 walk(0,a.length,0,b.length);return out;
}
