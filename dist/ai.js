// Separate file-bound declarations, editable tags and user-reported watermark results.
function classifyAI(meta,store,manual='none'){
 const hints=new Set(),types=new Set(),signed=new Set()
 function type(s,set){
  for(const value of (Array.isArray(s)?s:[s])){
   const term=String(value).trim().replace(/^https?:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\//i,'').toLowerCase()
   if(term==='trainedalgorithmicmedia')set.add('generated')
   if(['compositewithtrainedalgorithmicmedia','algorithmicallyenhancedwithtrainedalgorithmicmedia'].includes(term))set.add('edited')
   if(term==='digitalcapture')set.add('capture')
  }
 }
 for(const group of ['exif','xmp','iptc','png','pngText','webp','gif']){
  for(const [key,value] of Object.entries(meta[group]||{})){
   const k=key.split(':').pop().replace(/[ _-]/g,'').toLowerCase(),v=String(value)
   if(k==='digitalsourcetype')type(value,types)
   if(['software','creatortool','generator','processingsoftware','program','originatingprogram'].includes(k)){
    const hit=v.match(/\b(?:midjourney|stable diffusion|DALL[· -]?E(?: [23])?|ComfyUI|Adobe Firefly|Automatic1111|DiffusionPipeline|InvokeAI|Fooocus|NovelAI|Leonardo\.ai|ChatGPT|Google Imagen|Gemini|Nano Banana)\b/i)
    if(hit)hints.add(group+' / '+key+' mentions '+hit[0])
   }
   if(['parameters','usercomment','comment'].includes(k)&&/\bsteps:\s*\d+/i.test(v)&&/\bsampler:/i.test(v)&&/\bseed:\s*\d+/i.test(v))hints.add('Diffusion parameters in '+group+' / '+key)
   if(['prompt','workflow'].includes(k)&&/KSampler|CheckpointLoaderSimple|CLIPTextEncode/.test(v)&&/class_type|"nodes"/.test(v))hints.add('ComfyUI workflow in '+group+' / '+key)
  }
 }
 const state=store?.validation_state,valid=['Trusted','Valid'].includes(state)
 const active=store?.manifests?.[store.active_manifest]
 for(const assertion of active?.assertions||[]){
  if(!/^c2pa\.actions(?:\.v\d+)?$/.test(assertion.label))continue
  for(const action of assertion.data?.actions||[])type(action.digitalSourceType,signed)
 }
 const gen=set=>set.has('generated')||set.has('edited')
 const wording=set=>set.has('edited')?'AI editing or compositing':'AI generation'
 let verdict='Inconclusive',reason='No recognized AI evidence. Missing credentials and camera tags cannot establish how a picture was made.'
 if(hints.size){verdict='Possible AI involvement';reason=[...hints].join(' · ')+'. Editable software tags and settings are clues only.'}
 if(gen(types)){verdict=wording(types)+' declared';reason='An editable digital source tag reports '+wording(types).toLowerCase()+'.'}
 if(valid&&gen(signed)){verdict=wording(signed)+' declared in C2PA';reason='The active manifest passed file integrity checks. The signer’s identity and truth of the declaration are unverified.'}
 if(valid&&signed.has('capture')&&!gen(signed)&&!gen(types)&&!hints.size){verdict='Camera capture declared';reason='C2PA records a capture action. AI editing remains possible.'}
 if(state==='Invalid'){reason+=' The invalid C2PA manifest was excluded.'}
 if(manual==='positive'){verdict='AI involvement reported';reason='You recorded a positive external SynthID check. MetaTrace did not independently verify it. '+(gen(signed)&&valid?wording(signed)+' is also declared in C2PA.':'')}
 if(manual==='negative')reason+=' A negative SynthID result cannot exclude other AI tools.'
 return {Verdict:verdict,Evidence:reason,'Digital source tags':[...types].join(', ')||'None recognized','Generator clues':[...hints].join(' · ')||'None recognized','C2PA actions':valid?[...signed].join(', ')||'No known generation or capture action':state==='Invalid'?'Invalid · ignored':'No validated action',SynthID:({none:'Not checked locally',positive:'Detected · user reported',negative:'Not detected · user reported',uncertain:'Inconclusive · user reported'})[manual]}
}
let manifestAI,proofState
const manualResults=new WeakMap()
function drawAI(){
 manualResults.set(current,$('watermark').value)
 const info=classifyAI(groups,manifestAI,$('watermark').value)
 if(proofState==='Checking C2PA…'&&info.Verdict==='Inconclusive'){info.Verdict='Checking image credentials…';info.Evidence='The local integrity check is running.'}
 if(!$('simulation').hidden)info.Simulation=$('simulation').textContent
 info['C2PA status']=proofState
 groups['AI assessment']=info
 write('verdict',info.Verdict);write('reason',info.Evidence);write('credential',proofState)
 write('traceTags','Metadata · '+info['Digital source tags']+' / C2PA · '+info['C2PA actions']+' / Software · '+info['Generator clues'])
 $('verdict').classList.toggle('found',info.Verdict!=='Inconclusive')
 groups.Findings['AI assessment']=info.Verdict
 render()
}
$('watermark').onchange=drawAI
$('testAI').onclick=async()=>openFiles([new File([await (await fetch('test-claim.jpg')).blob()],'Simulation-only.jpg',{type:'image/jpeg'})])
