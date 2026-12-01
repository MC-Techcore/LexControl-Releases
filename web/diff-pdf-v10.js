import {compare} from './diff.js';
// Ignore layout whitespace only. Preserve case, accents, punctuation and numbers.
export function comparePDF(a,b){
 const tokens=lines=>lines.flatMap(l=>l.text.normalize('NFC').trim().split(/\s+/u).filter(Boolean).map(text=>({text,n:l.n})));
 const x=tokens(a),y=tokens(b);
 if(x.length+y.length>150000)throw Error('Documento demasiado extenso para la comparación experimental por palabras.');
 const raw=compare(x,y),out=[];let equal=[];
 const pack=arr=>arr.length?[{text:arr.map(t=>t.text).join(' '),n:arr[0].n}]:[];
 function flush(){while(equal.length){const chunk=equal.splice(0,18);out.push({type:'Igual',a:pack(chunk.map(z=>z.a[0])),b:pack(chunk.map(z=>z.b[0]))})}}
 for(const z of raw){if(z.type==='Igual'){equal.push(z);if(equal.length===18)flush()}else{flush();out.push({type:z.type,a:pack(z.a),b:pack(z.b)})}}flush();return out;
}
