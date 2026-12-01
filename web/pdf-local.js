export async function extractPDF(buf,progress=()=>{}){
 const base=new URL('./vendor/pdf/',import.meta.url);
 let pdfjs;try{pdfjs=await import(new URL('pdf.mjs',base).href)}catch{throw Error('Motor PDF aún no disponible. Intenta después del despliegue.')}
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.mjs',base).href;
 const task=pdfjs.getDocument({data:new Uint8Array(buf),isEvalSupported:false,useWasm:false,cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,enableXfa:false});
 try{const doc=await task.promise;if(doc.numPages>200)throw Error('Límite preliminar: 200 páginas PDF.');let lines=[],missing=[];
 for(let p=1;p<=doc.numPages;p++){progress('Extrayendo PDF: página '+p+' de '+doc.numPages);const page=await doc.getPage(p);try{const content=await page.getTextContent();let row='',lastY=null;const flush=()=>{if(row.trim())lines.push(row.trim());row=''};let start=lines.length;
 for(const item of content.items){if(typeof item.str!=='string')continue;const y=item.transform[5];if(lastY!==null&&Math.abs(y-lastY)>Math.max(2,item.height*.5))flush();if(row&&!/\s$/.test(row)&&item.str&&!/^\s/.test(item.str))row+=' ';row+=item.str;lastY=y;if(item.hasEOL)flush()}flush();if(lines.length===start)missing.push(p);if(lines.length>10000)throw Error('Máximo preliminar: 10 000 líneas.');}finally{page.cleanup()}}
 if(missing.length)throw Error('PDF con páginas sin texto extraíble ('+missing.slice(0,15).join(', ')+'). OCR pendiente; no se realizará una comparación incompleta.');return lines.join('\n');
 }finally{await task.destroy()}
}
