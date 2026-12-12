let batch=[],serial=0,current,diff,worker,instance
const hex=a=>Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('')
const digest=async(bytes,alg)=>hex(await crypto.subtle.digest(alg,bytes))
const write=(k,t)=>$(k).textContent=t
const pages=[...document.querySelectorAll('#lab>section')]
const buttons=[...$('tabs').children]
buttons.forEach((b,i)=>b.onclick=()=>pages.forEach((p,j)=>{p.hidden=i!==j;buttons[j].classList.toggle('active',i===j)}))
function stopBatch(){batch=[];serial++;show('batch',false);$('queue').replaceChildren()}
function hideCase(v){document.querySelectorAll('#sheet,#shell,#lab,.layout,.overview').forEach(e=>e.hidden=v);$('jump').parentNode.parentNode.hidden=v}
async function openFiles(files){
 if(!files.length)return
 const total=files.length
 stopBatch();let token=serial
 batch=Array.from(files).slice(0,20).map(file=>({file,result:{name:file.name,size:file.size}}))
 batch.forEach(({file},i)=>$('queue').add(new Option((i+1)+' · '+file.name,i)))
 show('batch',batch.length>1);load(batch[0].file)
 if(batch.length<2)return
 $('batchSave').disabled=true
 const seen=new Map()
 for(let [i,{file,result}] of batch.entries()){
 if(token!==serial)return
 try{
 if(file.size>60*1024**2)throw Error()
 let bytes=await file.arrayBuffer()
 result.sha256=await digest(bytes,'SHA-256')
 if(seen.has(result.sha256))result.duplicateOf=seen.get(result.sha256)
 else seen.set(result.sha256,i+1)
 const t=ExifReader.load(bytes,{expanded:true})
 result.device=t.exif?.Model?.description||t.xmp?.Model?.description||null
 result.gps=t.gps||null
 const fields=Object.fromEntries(['exif','xmp','pngText','png','iptc'].map(k=>[k,Object.fromEntries(Object.entries(t[k]||{}).map(([key,v])=>[key,v.description??v.value??v]))]))
 result.aiMetadataOnly=classifyAI(fields,null).Verdict
 }catch{result.note='Unreadable, oversized or unavailable metadata'}
 if(token!==serial)return
 $('queue').options[i].text+=' · '+(result.duplicateOf?'Duplicate of #'+result.duplicateOf:result.device||'No model')
 write('progress',(i+1)+' / '+batch.length+' checked. '+(total>20?'Only the first 20 files were included.':'Choose a file for detailed analysis.'))
 }
 $('batchSave').disabled=false
}
$('batchSave').onclick=()=>save(new Blob([JSON.stringify(batch.map(b=>b.result),null,2)],{type:'application/json'}),'-batch.json')
$('queue').onchange=()=>load(batch[+$('queue').value].file,false)
function cleanLab(){
 worker?.terminate();instance?.dispose();worker=instance=diff=current=null
 for(let k of ['thumb','before','after'])$(k).removeAttribute('src')
 for(let k of ['words','signals','prints','caseName'])write(k,'')
 for(let k of ['pair','gainLabel','heat'])show(k,false)
 $('heat').width=0;$('second').value='';$('gain').value=10
 write('pixelNote','Compare two aligned images or view JPEG recompression differences. Bright areas indicate larger differences.')
 write('ocrNote','Runs locally. Check names and numbers against the image.')
 write('proof','Embedded checks only. Signer trust and online revocation are not checked.')
 $('verify').disabled=false;buttons[0].click();hideCase(false)
}
function scaled(img,limit,w,h){
 const a=img.naturalWidth||img.width,b=img.naturalHeight||img.height,r=Math.min(1,limit/Math.max(a,b))
 const c=document.createElement('canvas');c.width=w||Math.max(1,Math.round(a*r));c.height=h||Math.max(1,Math.round(b*r))
 const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);return c
}
const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height)
function dhash(img){
 const p=pixels(scaled(img,9,9,8)).data
 const gray=i=>p[i*4]*299+p[i*4+1]*587+p[i*4+2]*114
 let a=0n;for(let i=0;i<72;i++)if(i%9!==8)a=a*2n+BigInt(gray(i)>gray(i+1))
 return a.toString(16).padStart(16,'0')
}
function trailing(a){
 let end=0
 if(a[0]===255&&a[1]===216){
 let i=2
 while(i<a.length-1){
 if(a[i++]!==255)continue
 let t=a[i++];if(t===217){end=i;break}
 if(t===255){i--;continue}
 if(!t||t>=208&&t<=216)continue
 let len=a[i]*256+a[i+1];if(len<2)break;i+=len
 }
 }else if(a[0]===137&&a[1]===80){
 for(let i=8;i+12<=a.length;){
 let len=new DataView(a.buffer,a.byteOffset+i,4).getUint32(0)
 if(String.fromCharCode(...a.slice(i+4,i+8))==='IEND'){end=i+12;break}i+=len+12}
 }else if(String.fromCharCode(...a.slice(8,12))==='WEBP')end=new DataView(a.buffer).getUint32(4,true)+8
 if(!end||end>a.length)return 'End marker unavailable or unsupported format'
 const n=a.length-end
 let zip=a[end]===80&&a[end+1]===75
 return n?n+' extra bytes after image'+(zip?' · possible ZIP header':'')+'. May include a motion photo or padding.':'No trailing bytes detected. Embedded content can still exist.'
}
function line(parent,k,v,warn=false){
 const el=document.createElement('div'),b=document.createElement('b'),t=document.createElement('span')
 el.className='signal'+(warn?' warn':'');b.textContent=k;t.textContent=v;el.append(b,t);$(parent).append(el)
}
function startLab(file,bytes,info,gps,x,y,ok,id){
 show('nextFile',ok&&batch.length>1)
 $('more').open=false
 write('stamp',new Date().toISOString().slice(0,19).replace('T',' ')+' UTC')
 write('ref','SHA-256 / '+groups['File details']['SHA-256'].slice(0,16).toUpperCase())
 write('figureInfo',$('summary').textContent)
 current=file;write('caseName',file.name);show('thumb',!$('photo').hidden);if(!$('photo').hidden)$('thumb').src=url
 $('ocr').disabled=$('compare').disabled=!ok
 const raw=new Uint8Array(bytes),jpeg=raw[0]===255&&raw[1]===216
 $('ela').disabled=!ok||!jpeg
 if(!jpeg)write('pixelNote','Error analysis requires a JPEG. Compare two images below.')
 show('geoExtra',gps)
 if(gps){
 $('sat').href='https://maps.google.com/maps?q='+x+','+y+'&t=k&z=17'
 write('gpsExtra','Altitude · '+(groups.exif?.GPSAltitude||'Unavailable')+' / Direction · '+(groups.exif?.GPSImgDirection||'Unavailable'))
 }
 const ex=groups.exif||{},signals=groups['Findings']={},hashes=groups['Fingerprints']={}
 function note(k,v,w){signals[k]=v;line('signals',k,v,w)}
 const risks=[gps&&'GPS coordinates',(info['Camera serial number']||info['Lens serial number'])&&'serial number',(ex.Artist||ex.CameraOwnerName||groups.xmp?.Creator||groups.iptc?.['By-line'])&&'author or owner',info['Capture date & time']&&'capture time'].filter(Boolean)
 note('Privacy',risks.length?'Exposed · '+risks.join(', '):'No common identifying tags detected',risks.length)
 manifestAI=null;proofState='Checking C2PA…';$('watermark').value=manualResults.get(file)||'none'
 show('simulation',file.name==='Simulation-only.jpg')
 const a=ex.DateTimeOriginal,b=ex.DateTime,valid=t=>/^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d$/.test(t)
 const conflict=valid(a)&&valid(b)&&a>b
 note('Timeline',conflict?'Modification precedes capture. Check clock and time zone.':valid(a)&&valid(b)?'No reversed EXIF dates detected':'Insufficient EXIF dates to compare',conflict)
 note('Software',info.Software||'No software tag found')
 const tail=trailing(raw);note('File structure',tail,tail.includes('extra bytes'))
 hashes['SHA-256']=groups['File details']['SHA-256'];hashes.MD5=hex(md5(raw))
 if(ok)hashes.dHash=dhash($('photo'))
 for(let [k,v] of Object.entries(hashes))line('prints',k,v)
 digest(bytes,'SHA-512').then(h=>{if(id===version){line('prints','SHA-512',hashes['SHA-512']=h);render()}})
 drawAI();$('verify').click()
}
function repaint(){
 if(!diff)return
 const c=$('heat'),ctx=c.getContext('2d'),img=ctx.createImageData(c.width,c.height)
 for(let i=0;i<diff.length;i++)img.data[i]=i%4===3?255:diff[i]*+$('gain').value
 ctx.putImageData(img,0,0);groups['Pixel review'].Amplification=$('gain').value+'×';render()
}
$('gain').oninput=repaint
let revision=0
async function compare(file){
 const id=version,rev=++revision
 try{
 show('pair',false);show('gainLabel',false);show('heat',false);delete groups['Pixel review'];diff=null;render()
 if(file&&file.size>60*1024**2)throw Error()
 const a=scaled($('photo'),1600)
 const source=file||await new Promise(r=>a.toBlob(r,'image/jpeg',.9))
 const bitmap=await createImageBitmap(source)
 if(id!==version||revision!==rev){bitmap.close();return}
 const b=scaled(bitmap,1600,a.width,a.height),size=bitmap.width+' × '+bitmap.height;bitmap.close()
 const first=pixels(a),second=pixels(b);diff=new Uint8Array(first.data.length);let count=0
 for(let i=0;i<diff.length;i+=4){
 let max=0;for(let j=i;j<i+3;j++){diff[j]=Math.abs(first.data[j]-second.data[j]);max=Math.max(max,diff[j])}
 if(max>15)count++}
 const label=file?file.name+' ('+size+')':'JPEG recompressed at 90%'
 const text=a.width+' × '+a.height+' working pixels · '+(count*100/(a.width*a.height)).toFixed(2)+'% differ by over 15/255 in a channel. '+(file?'Second image resized to match. Alignment affects results.':'Bright edges and texture can be normal. This cannot prove tampering.')
 groups['Pixel review']={Comparison:label,Measurement:text}
 write('caption',label);write('pixelNote',text);$('before').src=a.toDataURL();$('after').src=b.toDataURL()
 for(let k of ['pair','gainLabel','heat'])show(k,true)
 $('heat').width=a.width;$('heat').height=a.height;repaint()
 }catch{if(id===version&&rev===revision)write('pixelNote','Could not compare. Choose a readable image under 60 MB.')}
}
$('ela').onclick=()=>compare()
$('compare').onclick=()=>$('second').click()
$('second').onchange=e=>{if(e.target.files.length)compare(e.target.files[0]);e.target.value=''}
$('ocr').onclick=async()=>{
 const id=version,local=name=>new URL(name,location.href).href
 $('ocr').disabled=true;write('ocrNote','Loading English OCR…')
 let w
 try{
 w=await Tesseract.createWorker('eng',1,{workerPath:local('worker.min.js'),corePath:local('tesseract-core-lstm.wasm.js'),langPath:local('.').slice(0,-1),cacheMethod:'none',logger:m=>{if(id===version)write('ocrNote',m.status+' · '+Math.round(100*m.progress)+'%')}})
 if(id!==version)return
 worker=w
 const {data}=await w.recognize(scaled($('photo'),2600))
 if(id!==version)return
 const value=data.confidence<45?'No reliable text detected.':data.text.trim()||'No readable text detected.'
 groups.OCR={English:value,Confidence:data.confidence+'/100'};write('words',value);write('ocrNote','OCR confidence · '+data.confidence+'/100. Verify any extracted text.');render()
 }catch{if(id===version)write('ocrNote','OCR unavailable. Reload and retry.')}
 finally{w?.terminate();if(id===version){worker=null;$('ocr').disabled=false}}
}
$('verify').onclick=async()=>{
 const id=version,f=current;const checkStart=manifestAI||proofState!=='Checking C2PA…'?performance.now():scanStart;let sdk,r,msg,verified=null,summary="C2PA · inconclusive"
 $('verify').disabled=true;write('proof','Reading embedded credentials…')
 try{
 const {Reader,createC2pa,Context}=await import('./sdk.js')
 sdk=await createC2pa({wasmSrc:new URL('c2pa_bg.wasm',location.href).href})
 if(version!==id)return
 instance=sdk
 r=await Reader.fromBlob(sdk,f.type||'image/jpeg',f,new Context({verify:{verifyTrust:false,ocspFetch:false,remoteManifestFetch:false}}))
 if(!r){msg='No readable embedded manifest.';summary='C2PA · no manifest'}
 else{
 const store=await r.manifestStore(),m=store.manifests?.[store.active_manifest]
 verified=store
 summary='C2PA · '+(store.validation_state||'unknown')+' · signer trust unchecked'
 const ai=['Valid','Trusted'].includes(store.validation_state)&&/generated|edited/.test(classifyAI({},store)['C2PA actions'])
 msg='C2PA validation state · '+(store.validation_state||'undetermined')+' / Issuer · '+(m?.signature_info?.issuer||'unknown')+'. '+(ai?'Active manifest declares AI involvement. ':'')+(store.validation_status||[]).map(t=>t.code).join(', ')
 }
 }catch(e){msg=/no manifest|manifest not found|jumbfnotfound|no jumbf|manifestnotfound/i.test(String(e))?'No embedded manifest found.':'Check inconclusive · '+String(e).slice(0,180)}
 finally{
 if(id===version){
 write('runtime','Analysis · '+((performance.now()-checkStart)/1000).toFixed(3)+' s');manifestAI=verified;proofState=summary;write('proof',msg+' Signer trust and online revocation were not checked.');groups.Findings.C2PA=$('proof').textContent;drawAI();$('verify').disabled=false;instance=null
 try{await r?.free()}finally{sdk?.dispose()}
 }else if(instance!==sdk)sdk?.dispose()
 }
}
$('pdf').onclick=()=>{
 const el=document.createElement('div');el.id='paper';el.hidden=true;document.body.append(el)
 function heading(name){const h=document.createElement('h2');h.textContent=name;el.append(h)}
 heading('MetaTrace / Image analysis report')
 el.append(current.name+'\nGenerated '+new Date().toISOString()+'\nOriginal file · Metadata may be altered. Indicators do not prove authenticity.\n')
 if(!$('thumb').hidden)el.append($('thumb').cloneNode())
 for(let [key,data] of Object.entries({Findings:groups.Findings,Fingerprints:groups.Fingerprints,Camera:cameraDetails(groups),...groups})){
 heading(key)
 for(let [k,v] of Object.entries(data))el.append(k+'  ·  '+(v||'—')+'\n')
 if(key==='Pixel review'){const image=new Image();image.src=$('heat').toDataURL();el.append(image)}
 }
 window.onafterprint=()=>el.remove();window.print()
}
$('nextFile').onclick=()=>compare(batch[(+$('queue').value+1)%batch.length].file)
$('demoPair').onclick=async()=>{
 const token=serial
 const original=await (await fetch('sample.jpg')).blob()
 const image=await createImageBitmap(original)
 const canvas=scaled(image,1600);image.close()
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#061621';ctx.fillRect(0,600,1200,200)
 ctx.fillStyle='#ffffff';ctx.font='bold 72px sans-serif';ctx.fillText('METATRACE SAMPLE 2026',70,725)
 const modified=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.95))
 if(token===serial)openFiles([new File([modified],'Captioned-copy.jpg',{type:'image/jpeg'}),new File([original],'Himalaya-demo.jpg',{type:'image/jpeg'})])
}
