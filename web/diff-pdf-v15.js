import {comparePDF as baseline,findings} from './diff-pdf-v14.js';
import {structuralAudit} from './phase-table-v15.js';
export {findings};
export function comparePDF(a,b,audit){
 const blocks=baseline(a,b,audit);
 const body=(ls,k)=>{const excluded=new Set(audit.repeatedMargins[k].map(l=>l.n));return ls.filter(l=>!excluded.has(l.n))};
 audit.structuralTables=structuralAudit(body(a,'original'),body(b,'modified'));
 return blocks;
}