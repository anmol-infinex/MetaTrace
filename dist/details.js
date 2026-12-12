function cameraDetails(groups){
 const fields=new Map()
 for(const source of new Set(['exif','xmp',...Object.keys(groups)])){
  if(['File details','thumbnail','icc','mpf'].includes(source))continue
  for(const [key,value] of Object.entries(groups[source]||{})){
   const name=key.split(':').pop().replace(/[^a-z0-9]/gi,'').toLowerCase()
   const text=String(value).replaceAll('\0','').trim()
   if(text&&!fields.has(name)&&!/^unknown$|^undefined$|^\[object Object\]$/i.test(text))fields.set(name,text)
  }
 }
 const read=(...names)=>names.map(n=>fields.get(n.toLowerCase())).find(Boolean)||''
 const brand=read('Make','CameraMake','DeviceManufacturer','CameraManufacturer')
 const model=read('Model','CameraModelName','CameraModel','UniqueCameraModel','LocalizedCameraModel','DeviceModel')
 const device=read('DeviceName','PhoneName','DeviceModel')||model
 const camera=read('CameraName','CameraModelName','CameraModel','UniqueCameraModel','LocalizedCameraModel')||model
 const lens=read('LensModel','Lens','LensSpecification','DNGLensInfo')
 return {
 'Device name / model':device,
 'Manufacturer':brand,
 'Camera name':camera&&brand&&!camera.toLowerCase().includes(brand.toLowerCase())?brand+' '+camera:camera,
 'Lens':lens,
 'Capture date & time':read('DateTimeOriginal','DateTimeDigitized','DateCreated'),
 'Software':read('Software','CreatorTool','ProcessingSoftware'),
 'Resolution':groups['File details']?.['Display pixels']||'',
 'Camera serial number':read('BodySerialNumber','CameraSerialNumber','SerialNumber'),
 'ISO':read('ISOSpeedRatings','PhotographicSensitivity','ISOSpeed','ISO','StandardOutputSensitivity'),
 'Aperture':read('FNumber','ApertureValue','Aperture'),
 'Shutter speed':read('ExposureTime','ShutterSpeedValue','ShutterSpeed'),
 'Focal length':read('FocalLength'),
 'Flash':read('Flash'),
 'White balance':read('WhiteBalance'),
 'Exposure mode':read('ExposureMode','ExposureProgram'),
 'Lens serial number':read('LensSerialNumber')
 }
}
function displayCamera(info,failed){
 const grid=$('overview');grid.replaceChildren()
 for(const [key,value] of Object.entries(info)){
  const cell=document.createElement('div'),label=document.createElement('dt'),data=document.createElement('dd')
  label.textContent=key;data.textContent=value||(failed?'Unreadable':'Not recorded')
  if(!value)data.className='absent'
  cell.append(label,data);grid.append(cell)
 }
 $('notice').textContent=failed?'Some metadata could not be read. Try the original camera file.':
 !info['Device name / model']||!info['Camera name']?'Missing device details? Try the original camera file. Screenshots and messaging apps often omit camera tags.':
 'Device and camera may share the same model tag. A separate camera module name is only available if recorded.'
}
