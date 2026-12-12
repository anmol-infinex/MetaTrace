const fs=require('node:fs'),assert=require('node:assert/strict')
const classify=Function(fs.readFileSync(__dirname+'/dist/ai.js','utf8').split('let manifestAI')[0]+';return classifyAI')()
const ai='trainedAlgorithmicMedia',edit='compositeWithTrainedAlgorithmicMedia'
const store=(kind,state='Valid')=>({validation_state:state,active_manifest:'a',manifests:{a:{assertions:[{label:'c2pa.actions.v2',data:{actions:[{digitalSourceType:'http://cv.iptc.org/newscodes/digitalsourcetype/'+kind}]}}]}}})
const cases=[
 ['no tags',{},null,'Inconclusive'],
 ['camera EXIF',{exif:{Make:'Apple',Model:'iPhone 16'}},null,'Inconclusive'],
 ['false watermark keyword',{exif:{ImageDescription:'SynthID Midjourney'}},null,'Inconclusive'],
 ['ordinary software',{exif:{Software:'Photoshop'}},null,'Inconclusive'],
 ['XMP generation',{xmp:{DigitalSourceType:ai}},null,'AI generation declared'],
 ['XMP composite',{xmp:{DigitalSourceType:edit}},null,'AI editing or compositing declared'],
 ['diffusion settings',{pngText:{parameters:'Steps: 23, Sampler: Euler, Seed: 23'}},null,'Possible AI involvement'],
 ['workflow',{pngText:{prompt:'{"class_type":"KSampler"}'}},null,'Possible AI involvement'],
 ['software',{exif:{Software:'Midjourney'}},null,'Possible AI involvement'],
 ['signed generation',{},store(ai),'AI generation declared in C2PA'],
 ['signed edit',{},store(edit),'AI editing or compositing declared in C2PA'],
 ['invalid credential',{},store(ai,'Invalid'),'Inconclusive'],
 ['camera action',{},store('digitalCapture'),'Camera capture declared'],
 ['manual positive',{},null,'AI involvement reported','positive'],
 ['negative does not exclude AI',{},store(ai),'AI generation declared in C2PA','negative'],
 ['negative unknown',{},null,'Inconclusive','negative'],
 ['ignore unknown source',{xmp:{DigitalSourceType:'not'+ai}},null,'Inconclusive']
]
for(const [name,t,m,expected,manual] of cases)assert.equal(classify(t,m,manual).Verdict,expected,name)
console.log(cases.length+' cases passed')
