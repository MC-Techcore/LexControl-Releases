export async function extractPDF(buf,progress=()=>{}){
 const base=new URL('./vendor/pdf/',import.meta.url);
 let pdfjs;try{pdfjs=await import(new URL('pdf.mjs',base).href)}catch{throw Error('Motor PDF aún no disponible. Intenta después del despliegue.')}
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.mjs',base).href;
 const task=pdfjs.getDocument({data:new Uint8Array(buf),isEvalSupported:false,useWasm:false,cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,enableXfa:false});
 try{const doc=await task.promise;if(doc.numPages>200)throw Error('Límite preliminar: 200 páginas PDF.');let lines=[],missing=[],worker=null;try{
 for(let p=1;p<=doc.numPages;p++){progress('Extrayendo PDF: página '+p+' de '+doc.numPages);const page=await doc.getPage(p);try{const content=await page.getTextContent();let row='',lastY=null,lastEnd=null,rowY=null,items=[];const pageHeight=page.getViewport({scale:1}).height;const flush=()=>{if(row.trim())lines.push({text:row.trim(),page:p,y:rowY,pageHeight,items,source:'digital'});row='';lastEnd=null;rowY=null;items=[]};let start=lines.length;
 for(const item of content.items){if(typeof item.str!=='string')continue;const y=item.transform[5];if(lastY!==null&&Math.abs(y-lastY)>Math.max(2,item.height*.5))flush();if(rowY===null)rowY=y;const x=item.transform[4];if(row&&!/\s$/.test(row)&&item.str&&!/^\s/.test(item.str)&&lastEnd!==null&&x-lastEnd>Math.max(0.8,item.height*.12))row+=' ';items.push({text:item.str,x,y,width:item.width,height:item.height});row+=item.str;lastEnd=x+item.width;lastY=y;if(item.hasEOL)flush()}flush();if(lines.length===start){
 if(!globalThis.Tesseract)throw Error('Motor OCR no disponible.');
 const baseOCR=new URL('./vendor/ocr/',import.meta.url);
 if(!worker)worker=await Tesseract.createWorker('spa+eng',1,{workerPath:new URL('worker.min.js',baseOCR).href,corePath:baseOCR.href,langPath:new URL('lang/',baseOCR).href,workerBlobURL:false,cacheMethod:'none',logger:m=>progress('OCR página '+p+' · '+m.status+' '+Math.round((m.progress||0)*100)+'%')});
 const viewport=page.getViewport({scale:2.5});if(viewport.width*viewport.height>20000000)throw Error('Página demasiado grande para OCR');
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
 try{await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;const {data}=await worker.recognize(canvas);if(!data.text.trim())missing.push(p);else {lines.push(...data.text.split(/\r?\n/).filter(x=>x.trim()).map(text=>({text,page:p,source:'ocr',confidence:data.confidence})));progress('OCR página '+p+' · confianza '+Math.round(data.confidence)+'% (revisar original)');}}finally{canvas.width=canvas.height=0}
 }if(lines.length>10000)throw Error('Máximo preliminar: 10 000 líneas.');}finally{page.cleanup()}}
 if(missing.length)throw Error('PDF con páginas sin texto extraíble ('+missing.slice(0,15).join(', ')+'). OCR sin texto reconocido; no se realizará una comparación incompleta.');return lines.map((l,i)=>({...l,n:i+1}));}finally{if(worker)await worker.terminate()}
 }finally{await task.destroy()}
}
