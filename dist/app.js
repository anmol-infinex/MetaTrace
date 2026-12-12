const $=id=>document.getElementById(id), show=(id,v)=>$(id).hidden=!v
$('help').onclick=()=>$('guide').showModal();$('close').onclick=()=>$('guide').close()
document.querySelectorAll('.pick').forEach(b=>b.onclick=()=>$('file').click())
$('file').onchange=e=>{openFiles(e.target.files);e.target.value=''}
document.ondragover=e=>{e.preventDefault();$('drop').classList.add('over')}
document.ondragleave=()=>$('drop').classList.remove('over')
document.ondrop=e=>{e.preventDefault();document.ondragleave();openFiles(e.dataTransfer.files)}
document.onpaste=e=>{if(e.clipboardData.files.length)openFiles(e.clipboardData.files)}
let version=0,url,groups,defaults,base
function clearView(){
 resetIntro();cleanLab();version++;URL.revokeObjectURL(url);$('photo').removeAttribute('src');groups={};defaults={};$('rows').replaceChildren();$('fields').replaceChildren();$('status').textContent='';show('results',false);show('home',true)
}
$('back').onclick=()=>{stopBatch();clearView()}
function tab(edit){show('data',!edit);show('editor',edit);$('inspect').classList.toggle('active',!edit);$('edit').classList.toggle('active',edit)}
$('inspect').onclick=()=>tab(false);$('edit').onclick=()=>tab(true)
function render(){
 let q=$('query').value.toLowerCase(),n=0;$('rows').replaceChildren()
 for(let [group,tags] of Object.entries(q?{'Device and camera':Object.fromEntries(Object.entries(cameraDetails(groups)).filter(([,v])=>v)),...groups}:groups)){
 let d=document.createElement('details'),s=document.createElement('summary');d.append(s)
 for(let [key,value] of Object.entries(tags)){
 if(!(group+' '+key+' '+value).toLowerCase().includes(q))continue
 let row=document.createElement('div');row.className='row'
 for(let val of [key,value]){let el=document.createElement('span');el.textContent=val;row.append(el)}
 d.append(row);n++}
 if(d.children.length>1){s.textContent=group+' · '+(d.children.length-1);d.open=true;$('rows').append(d)}
 }
 $('count').textContent=n+' matching fields'
}
$('query').oninput=render
const labels={ImageDescription:'Description',Artist:'Artist',Copyright:'Copyright',Software:'Software',Make:'Camera make',Model:'Camera model',LensModel:'Lens model',DateTimeOriginal:'Captured (YYYY:MM:DD HH:MM:SS)',Latitude:'Latitude (−90 to 90)',Longitude:'Longitude (−180 to 180)',Altitude:'Altitude (meters)'}
function reset(){
 $('fields').replaceChildren()
 for(let [k,label] of Object.entries(labels)){
 let l=document.createElement('label'),i=document.createElement('input');l.textContent=label;i.id='f'+k;i.maxLength=1024
 if(['Latitude','Longitude','Altitude'].includes(k)){i.type='number';i.step='any';let m={Latitude:90,Longitude:180,Altitude:100000}[k];i.min=-m;i.max=m}
 i.value=defaults[k]??'';l.append(i);$('fields').append(l)}
 $('error').textContent=''
}
$('reset').onclick=reset
$('clear').onclick=()=>['Latitude','Longitude','Altitude'].forEach(k=>$('f'+k).value='')
async function load(file,animate=true){
 if(!file)return
 clearView();const id=version
 if(file.size>60*1024**2||!file.size){$('status').textContent='Select a nonempty image up to 60 MB.';return}
 startIntro(file,animate);$('status').textContent='Reading image…'
 try{
 let bytes=await file.arrayBuffer(),tags={},failed=false,hash='Unavailable'
 try{tags=await ExifReader.load(bytes,{expanded:true,async:true,includeUnknown:true})}catch{failed=true;try{tags=ExifReader.load(bytes,{expanded:true})}catch{}}
 if(crypto.subtle)hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
 if(id!==version)return
 url=URL.createObjectURL(file);let img=$('photo'),decoded=false
 if(!/svg/i.test(file.type)){img.src=url;try{await img.decode();decoded=true}catch{}}
 if(id!==version)return
 if(!decoded&&!Object.keys(tags).length)throw Error('Unsupported or damaged image. Try an original JPEG or PNG.')
 show('photo',decoded);base=file.name.replace(/\.[^.]+$/,'')
 groups={'File details':{Name:file.name,Bytes:file.size,Type:file.type||'Unknown','File modified (UTC)':new Date(file.lastModified).toISOString(),'SHA-256':hash}}
 if(decoded)groups['File details']['Display pixels']=img.naturalWidth+' × '+img.naturalHeight
 for(let [group,t] of Object.entries(tags)){
 let out=Object.create(null)
 for(let [k,v] of Object.entries(t||{})){
 if(k==='image'||k==='base64'||ArrayBuffer.isView(v)||v==null)continue
 let a=v.description??v.value??v
 if(typeof a==='object')a=JSON.stringify(a,(k,v)=>ArrayBuffer.isView(v)?'Binary data':v)
 if(a!=null)out[k]=String(a).slice(0,100000)}
 if(Object.keys(out).length)groups[group]=out}
 const info=cameraDetails(groups)
 displayCamera(info,failed)
 const {Latitude:x,Longitude:y,Altitude:z}=tags.gps||{}
 let gps=Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<=90&&Math.abs(y)<=180
 show('map',gps);show('link',gps)
 $('coords').textContent=gps?x.toFixed(7)+', '+y.toFixed(7):'No valid GPS pair found. Capture location unknown.'
 if(gps){$('marker').style.left=(x+180)/3.6+'%';$('marker').style.top=(90-y)/1.8+'%';$('link').href='https://www.google.com/maps/search/?api=1&query='+x+','+y}
 for(let k in labels)defaults[k]=groups.exif?.[k]||''
 defaults.Make ||= info.Manufacturer
 defaults.Model ||= info['Device name / model']
 defaults.LensModel ||= info.Lens
 defaults.Software ||= info.Software
 Object.assign(defaults,{Latitude:gps?x:'',Longitude:gps?y:'',Altitude:gps&&Number.isFinite(z)?z:''})
 $('filename').textContent=file.name;$('summary').textContent=(file.size/1024).toFixed(1)+' KB · '+(decoded?groups['File details']['Display pixels']:'Preview unavailable')
 $('query').value='';reset();render();tab(false);show('home',false);show('results',true)
 let ok=decoded&&img.naturalWidth*img.naturalHeight<=4e7
 show('jump',ok);$('edit').disabled=!ok;$('status').textContent=ok?'':'Editing requires a browser-readable image up to 40 MP. Available file details are shown below.'
 startLab(file,bytes,info,gps,x,y,ok,id);window.scrollTo(0,0);fileReady()
 }catch(e){if(version===id){resetIntro();$('status').textContent=e.message;if(batch.length>1){show("results",true);show("home",false);hideCase(true)}}}
}
function save(blob,ext){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=base+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('report').onclick=()=>save(new Blob([JSON.stringify({'Device and camera':cameraDetails(groups),...groups},null,2)],{type:'application/json'}),'-metadata.json')
function encode(c,v){
 let jpg=c.toDataURL('image/jpeg',.96)
 if(!jpg.startsWith('data:image/jpeg'))throw Error('Unable to encode image.')
 if(!v)return jpg
 let root={},exif={},gps={}
 for(let [k,s] of Object.entries(v)){
 if(!s||['Latitude','Longitude','Altitude'].includes(k))continue
 if(/[^ -~]/.test(s))throw Error('Use printable ASCII in '+labels[k]+'.')
 if(k==='DateTimeOriginal'){
 let iso=s.replace(/^(\d{4}):(\d\d):(\d\d) /,'$1-$2-$3T')+'Z'
 if(!/^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d$/.test(s)||!Number.isFinite(Date.parse(iso))||new Date(iso).toISOString()!==iso.slice(0,-1)+'.000Z')throw Error('Use a valid date like 2026:03:18 14:30:00.')}
 if(['DateTimeOriginal','LensModel'].includes(k))exif[piexif.ExifIFD[k]]=s
 else root[piexif.ImageIFD[k]]=s}
 if(v.Latitude!==''||v.Longitude!==''||v.Altitude!==''){
 if(v.Latitude===''||v.Longitude==='')throw Error('Enter both coordinates or clear GPS.')
 let dms=n=>{let a=Math.round(Math.abs(n)*360000000);return [[Math.floor(a/360000000),1],[Math.floor(a/6000000)%60,1],[a%6000000,100000]]}
 gps={1:v.Latitude<0?'S':'N',2:dms(v.Latitude),3:v.Longitude<0?'W':'E',4:dms(v.Longitude)}
 if(v.Altitude!==''){gps[5]=v.Altitude<0?1:0;gps[6]=[Math.round(Math.abs(v.Altitude)*100),100]}}
 return piexif.insert(piexif.dump({'0th':root,Exif:exif,GPS:gps}),jpg)
}
function exportCopy(strip){
 try{
 let img=$('photo'),c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;let g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0)
 let data=encode(c,strip?null:Object.fromEntries(Object.keys(labels).map(k=>[k,$('f'+k).value.trim()])))
 let raw=atob(data.split(',')[1]),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 save(new Blob([bytes],{type:'image/jpeg'}),strip?'-clean.jpg':'-edited.jpg');$('error').textContent='JPEG prepared. Check your downloads.'
 }catch(e){$('error').textContent=e.message||String(e)}
}
$('editor').onsubmit=e=>{e.preventDefault();exportCopy(false)}
$('strip').onclick=()=>exportCopy(true)
$('sample').onclick=async()=>openFiles([new File([await (await fetch('sample.jpg')).blob()],'Himalaya-demo.jpg',{type:'image/jpeg'})])

$('jump').onclick=()=>{tab(true);$('editor').scrollIntoView({block:'start'})}
