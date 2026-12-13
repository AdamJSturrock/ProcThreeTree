import {choice,section,slider} from '../controls.js'
import {plantLimits,rules} from '../../src/rules.js'
import {patterns,skies} from './document.js'
import {svg} from '../icons.js'

export function element(parent,tag,cls='',text=''){
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=text
  parent.append(node)
  return node
}
export function button(parent,label,click,icon){
  const btn=element(parent,'button','',label)
  if(icon)btn.insertAdjacentHTML('afterbegin',svg(icon))
  btn.type='button'
  btn.onclick=click
  return btn
}
export const row=parent=>element(parent,'div','terrainRow')
export const hint=(parent,text)=>element(parent,'p','',text)
const options=values=>values.map(v=>[v,v])
export function field(parent,title,value,change,min,max,step=.01){
  const label=element(parent,'label','terrainField',title)
  const input=element(label,'input')
  input.setAttribute('aria-label',title)
  if(typeof value==='number'){
    input.type='number';input.min=min;input.max=max;input.step=step
    input.value=Number(value.toFixed(4))
  }else{
    input.maxLength=80;input.value=value
  }
  const initial=input.value
  input.onchange=()=>{
    if(!input.value.trim()){input.value=initial;return}
    change(typeof value==='number'?Math.min(max,Math.max(min,step===1?Math.round(+input.value):+input.value)):input.value.trim())
  }
  return input
}
export function modelFields(parent,recipe,update){
  const p=rules(recipe)
  for(const [label,k,step] of [['Model seed','seed',1],['Tree height (m)','height',.01],['Branches','branches',1],['Forks','forks',1],['Crown spread','spread',.01],['Leaf density','density',.01],['Leaf size','leafSize',.01],['Leaf opacity','leafOpacity',.01]]){
    const range=plantLimits(recipe.species,k)
    if(!range||typeof p[k]!=='number')continue
    field(parent,label,p[k],v=>update({...recipe,[k]:v}),range[0],range[1],step)
  }
  for(const [label,key] of [['Foliage','leaf'],['Tips','tips'],['Bark','bark']]){
    if(typeof p[key]!=='string'||!p[key].startsWith('#'))continue
    field(parent,label,p[key],v=>update({...recipe,[key]:v})).type='color'
  }
}
function card(parent,title){
  const box=element(parent,'details','terrainSource')
  element(box,'summary','',title).insertAdjacentHTML('beforeend',svg('ChevronDown'))
  return box
}
export function brushFields(root,b,change){
  const edit=(key,value)=>change(()=>{b[key]=value})
  const strokes=section(root,'Placement','Waypoints')
  choice(strokes,'Pattern',b.pattern,options(patterns),v=>edit('pattern',v))
  const control=(title,key,min,max,step)=>field(strokes,title,b[key],v=>edit(key,v),min,max,step)
  control('Placement seed','seed',0,999999,1)
  control('Radius (m)','radius',.05,100)
  if(b.pattern!=='Single')control('Trees per stamp','count',1,100,1)
  control('Min. spacing (m)','gap',0,50)
  if(['Grid','Row','Ring'].includes(b.pattern))control('Pattern jitter','jitter',0,1)
  control('Direction (°)','angle',-180,180,1)
  control('Random yaw (±°)','yaw',0,180,1)
  control('Scale','size',.05,5)
  field(strokes,'Size variance (±%)',b.variance*100,v=>edit('variance',v/100),0,95,1)
  field(strokes,'Tint variance (±%)',b.tint*100,v=>edit('tint',v/100),0,60,1)
  choice(strokes,'Paths',b.trail,[[true,'Avoid trail'],[false,'Allow on trail']],v=>edit('trail',v))
  const sources=section(root,'Source models','TreePine')
  hint(sources,'Each model has its own seed and settings. Changes apply to new strokes.')
  for(const [index,item] of b.items.entries()){
    const box=card(sources,item.recipe.species+' · #'+item.recipe.seed)
    box.open=index===0
    const update=(key,value)=>change(()=>{item[key]=value},index)
    field(box,'Weight',item.weight,v=>update('weight',v),1,100,1)
    field(box,'Model scale',item.scale,v=>update('scale',v),.05,5)
    field(box,'Seed variants',item.variants,v=>update('variants',v),1,8,1)
    modelFields(box,item.recipe,v=>update('recipe',v))
    const actions=row(box)
    if(b.items.length<64)button(actions,'Add variant',()=>change(()=>b.items.push({...item,recipe:{...item.recipe,seed:(item.recipe.seed+1)%1000000}}),b.items.length))
    if(b.items.length>1)button(actions,'Remove',()=>change(()=>b.items.splice(index,1)))
  }
}

export function renderFields(root,doc,change,trace,lightPosition){
  const {light,lod,trace:t}=doc
  const action=section(root,'Whole scene','Sparkles')
  const buttons=row(action)
  const traceButton=button(buttons,trace.active?'Stop tracing':'Path trace scene',trace.toggle,'Play')
  traceButton.id='terrainTrace'
  traceButton.className='primary'
  const pause=button(buttons,trace.paused?'Resume':'Pause',trace.pause)
  pause.id='terrainPause'
  pause.disabled=!trace.active
  hint(action,trace.status||'Traces terrain, grass and visible objects using their mesh geometry.').id='terrainProgress'
  const set=(type,o,k,v)=>change(type,()=>{o[k]=v})
  choice(action,'Resolution',t.resolution,[[0,'Native'],...[256,384,640,960,1280,1920].map(v=>[v,v+' px'])],v=>set('trace',t,'resolution',v))
  field(action,'Samples',t.samples,v=>set('trace',t,'samples',v),1,2048,1)
  field(action,'Bounces',t.bounces,v=>set('trace',t,'bounces',v),1,8,1)
  field(action,'Indirect light',t.indirect,v=>set('trace',t,'indirect',v),0,3)
  field(action,'Leaf transmission',t.transmission,v=>set('trace',t,'transmission',v),0,.9)
  choice(action,'Denoise',t.denoise,[[true,'On'],[false,'Off']],v=>set('trace',t,'denoise',v))
  const sky=section(root,'Lighting & atmosphere','Sun')
  const preset=Object.keys(skies).find(key=>Object.entries(skies[key]).every(([k,v])=>light[k]===v))||''
  choice(sky,'Light rig',preset,[['','Custom'],...options(Object.keys(skies))],name=>{if(name)change('light',()=>Object.assign(light,skies[name]))})
  for(const [label,k,min,max,step,unit=''] of [
    ['Sun azimuth','angle',-180,180,1,'°'],['Elevation','elevation',1,90,1,'°'],['Sun strength','power',0,12,.05],['Sky strength','sky',0,6,.05],
    ['Exposure','exposure',-4,4,.05,'EV'],['Fog density','fog',0,4,.05],['Sun radius','sunSize',.1,12,.1,'°'],['Shadow softness','softness',0,8,.1],
  ]){
    const apply=(v,done)=>change(done?'light':'preview',()=>{light[k]=v})
    slider(sky,label,k,step,unit,light,[min,max],apply,null,()=>apply(light[k],true))
  }
  for(const [label,k] of [['Sun colour','sun'],['Sky colour','zenith'],['Horizon','horizon'],['Ground bounce','bounce']])
    field(sky,label,light[k],v=>set('light',light,k,v)).type='color'
  choice(sky,'Shadow map',light.shadows,[[0,'Off'],...options([512,1024,2048,4096])],v=>set('light',light,'shadows',v))
  const local=section(root,'Point lights','Sunset')
  const lamps=light.lamps??[]
  const addLight=button(row(local),'Add at view centre',()=>change('light',()=>{
    light.lamps=lamps
    lamps.push({name:'Point light '+(lamps.length+1),enabled:true,...lightPosition(),color:'#ffca8d',power:85,range:14})
  }),'Plus')
  addLight.disabled=lamps.length>=8
  if(!lamps.length)hint(local,'Place up to eight local lights. Position and colour each independently.')
  for(const [i,lamp] of lamps.entries()){
    const box=card(local,lamp.name)
    box.open=true
    const edit=(k,v)=>set('light',lamp,k,v)
    field(box,'Light name',lamp.name,v=>edit('name',v))
    field(box,'Light colour',lamp.color,v=>edit('color',v)).type='color'
    for(const k of ['x','y','z'])field(box,'Light '+k.toUpperCase()+' (m)',lamp[k],v=>edit(k,v),-100000,100000)
    field(box,'Intensity (cd)',lamp.power,v=>edit('power',v),0,50000,.1)
    field(box,'Range (m)',lamp.range,v=>edit('range',v),.1,1000,.1)
    const controls=row(box)
    button(controls,lamp.enabled?'Turn off':'Turn on',()=>edit('enabled',!lamp.enabled))
    button(controls,'Centre',()=>change('light',()=>Object.assign(lamp,lightPosition())))
    button(controls,'Delete',()=>change('light',()=>lamps.splice(i,1)))
  }
  const cards=section(root,'Scene impostors','Layers2')
  choice(cards,'Display',lod.mode,[['auto','Automatic'],['hybrid','Mesh + impostor'],['mesh','Meshes only'],['impostor','Impostors only']],v=>set('lod',lod,'mode',v))
  if(lod.mode==='mesh'){hint(cards,'Uses mesh geometry at every distance. Best for small scenes.');return}
  if(lod.mode!=='impostor'){
    field(cards,'Near mesh budget',lod.budget,v=>set('lod',lod,'budget',v),1,512,1)
    field(cards,'Switch distance (m)',lod.distance,v=>set('lod',lod,'distance',v),0,5000,.5)
    hint(cards,(lod.mode==='auto'?'Automatic switches on above 240 objects. ':'')+'Set distance to 0 for screen-size switching.')
  }
  choice(cards,'View grid',lod.grid,[3,5,7].map(n=>[n,n+' × '+n]),v=>set('lod',lod,'grid',v))
  choice(cards,'Tile size',lod.tile,[64,128,192,256].map(n=>[n,n+' px']),v=>set('lod',lod,'tile',v))
  choice(cards,'Parallax',lod.parallax,[['none','Off'],['single','Single'],['iterative','Iterative']],v=>set('lod',lod,'parallax',v))
  hint(cards,'These settings affect the real-time view. Ground cards keep their own geometry.')
}
