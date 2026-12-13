import { random, rules } from '../../src/rules.js'
import { assetKind } from '../../src/catalog.js'
import { forestHeight, maxForestTrees, trailDistance } from '../../src/forest/plan.js'

export const patterns=['Single','Scatter','Clusters','Grid','Row','Ring']
export const daylight={
  angle:-108,elevation:46,power:4.35,sky:1.52,sun:'#fff1d9',
  zenith:'#69a6df',horizon:'#d5e4eb',bounce:'#a69880',
  fog:1,exposure:0,shadows:2048,softness:1.8,sunSize:1.5,
}
export const skies={
  Daylight:daylight,
  Sunset:{...daylight,angle:-42,elevation:12,power:5,sky:1.14,sun:'#ffb477',zenith:'#687cbd',horizon:'#ffd1a3',bounce:'#ae7058',fog:1.2},
  Overcast:{...daylight,elevation:63,power:.85,sky:2.8,sun:'#f4f9ff',zenith:'#a3b7c7',horizon:'#e3e8eb',fog:1.45,softness:4,sunSize:7},
  Moonlight:{...daylight,angle:70,elevation:32,power:1.1,sky:.61,sun:'#90bbff',zenith:'#142650',horizon:'#516594',bounce:'#273559',fog:1.18,exposure:-.5},
}
export const layer=(id,name)=>({id,name,hidden:false,locked:false})
export function newScene(){
  return {
    layers:[layer(0,'Generated stand'),layer(1,'Painted trees')],
    brushes:[],sources:[],objects:[],overrides:{},next:maxForestTrees,
    light:{...daylight,lamps:[]},lod:{mode:'auto',budget:80,distance:0,grid:5,tile:128,parallax:'single'},
    trace:{samples:32,bounces:3,resolution:640,denoise:true,transmission:.36,indirect:1}
  }
}
export function newBrush(name,recipes,spacing=4){
  return {name,seed:734,pattern:'Scatter',radius:Math.max(1,Math.min(100,Math.round(spacing*1.8))),count:5,
    gap:Math.min(50,Math.round(spacing*5)/10),angle:0,jitter:.12,yaw:180,size:1,variance:.22,tint:.1,trail:true,
    items:recipes.map(recipe=>({recipe:{...recipe},weight:1,scale:1,variants:1}))}
}

// Generated slots are stable and sparse. Hand-placed objects get their own IDs.
export function sourceId(doc,recipe){
  const key=JSON.stringify(recipe)
  const index=doc.sources.findIndex(s=>JSON.stringify(s)===key)
  return index<0?doc.sources.push({...recipe})-1:index
}
export function editObject(doc,o,patch){
  if(o.id<maxForestTrees)Object.assign(doc.overrides[o.id]??={},patch)
  else Object.assign(o.record,patch)
}
export function removeObjects(doc,ids){
  for(const id of ids)if(id<maxForestTrees)doc.overrides[id]={deleted:true}
  doc.objects=doc.objects.filter(o=>!ids.has(o.id))
}
export function duplicateObject(doc,o,target,dx,dz){
  const {x,z,lift,yaw,width,height,depth,tint,name}=o
  doc.objects.push({id:doc.next++,layer:target,source:sourceId(doc,o.recipe),x:x+dx,z:z+dz,lift,yaw,width,height,depth,tint,...(name&&{name})})
  return doc.next-1
}
export function composeScene(base,doc,all=false){
  const layers=new Map(doc.layers.map(l=>[l.id,l]))
  const models=[],instances=[],objects=[],byId=new Map(),palette=new Map()
  function add(original,id,patch,record){
    if(patch?.deleted)return
    const item={...original,...patch,id}
    const l=layers.get(item.layer??0)
    item.layer=l.id
    item.lift??=record?0:original.y-forestHeight(base.site,original.x,original.z)
    item.y=forestHeight(base.site,item.x,item.z)+item.lift
    const recipe=doc.sources[item.source]??base.models[item.model]
    const obj={...item,recipe,record,locked:l.locked,visible:!l.hidden&&!item.hidden}
    byId.set(id,obj)
    objects.push(obj)
    if(!obj.visible&&!all)return
    if(!palette.has(recipe)){
      const key=JSON.stringify(recipe)
      if(!palette.has(key))palette.set(key,models.push(recipe)-1)
      palette.set(recipe,palette.get(key))
    }
    item.model=palette.get(recipe)
    obj.model=item.model
    instances.push(item)
  }
  base.instances.forEach((o,i)=>add(o,i,doc.overrides[i]))
  for(const o of doc.objects)add(o,o.id,null,o)
  if(!all&&instances.length>maxForestTrees)throw Error('A scene supports 100,000 visible objects. Hide a layer or reduce Instances.')
  if(!all&&models.length>64)throw Error('Scene exceeds 64 unique models. Reduce seed variants or hide a layer.')
  return {objects,byId,plan:{...base,models,instances,config:{...base.config,count:instances.length}}}
}

// A spatial hash per stroke enforces minimum spacing across stamps.
export function stroke(b,site,existing,layerId){
  const placements=[],cells=new Map()
  let rng=random(b.seed)
  const cell=x=>Math.floor(x/b.gap)
  function occupy({x,z}){
    if(!b.gap)return
    const k=cell(x)+','+cell(z)
    if(!cells.has(k))cells.set(k,[])
    cells.get(k).push({x,z})
  }
  if(b.gap)existing.forEach(occupy)
  function crowded(x,z){
    if(!b.gap)return false
    for(let i=cell(x)-1;i<=cell(x)+1;i++)for(let j=cell(z)-1;j<=cell(z)+1;j++)
      if(cells.get(i+','+j)?.some(p=>(p.x-x)**2+(p.z-z)**2<b.gap*b.gap))return true
    return false
  }
  const angle=b.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
  const count=b.pattern==='Single'?1:b.count,n=Math.ceil(Math.sqrt(count))
  const weight=b.items.reduce((v,item)=>v+item.weight,0)
  function stamp(cx,cz){
    const centres=Array.from({length:3},(_,i)=>{
      const a=(i+rng()*.4)*Math.PI*2/3
      return [.58*Math.cos(a),.58*Math.sin(a)]
    })
    const loose=['Scatter','Clusters'].includes(b.pattern)
    let made=0
    for(let i=0;i<(loose?count*5:count)&&made<count;i++){
      const theta=2*Math.PI*i/count,u=count===1?0:2*i/(count-1)-1
      let x=0,z=0
      if(loose){
        const a=rng()*Math.PI*2,r=Math.sqrt(rng())*(b.pattern==='Clusters'?.38:1)
        x=r*Math.cos(a);z=r*Math.sin(a)
        if(b.pattern==='Clusters'){x+=centres[i%3][0];z+=centres[i%3][1]}
      }else if(b.pattern==='Grid'&&n>1){
        x=(2*(i%n)/(n-1)-1)*.7071;z=(2*Math.floor(i/n)/(n-1)-1)*.7071
      }else if(b.pattern==='Ring'){x=.94*Math.cos(theta);z=.94*Math.sin(theta)}
      else if(b.pattern==='Row')x=u
      if(!loose&&b.pattern!=='Single'){
        x+=(rng()-.5)*b.jitter/n;z+=(rng()-.5)*b.jitter/n
      }
      const X=cx+(c*x-s*z)*b.radius,Z=cz+(s*x+c*z)*b.radius
      if(Math.max(Math.abs(X),Math.abs(Z))>site.radius*3||(b.trail&&trailDistance(site,X,Z)<site.trailWidth)||crowded(X,Z))continue
      let ticket=rng()*weight
      const item=b.items.find(it=>(ticket-=it.weight)<=0)??b.items.at(-1)
      const recipe={...item.recipe,seed:(item.recipe.seed+Math.floor(rng()*item.variants))%1000000}
      const size=b.size*item.scale*(1+(rng()*2-1)*b.variance)
      const k=1+(rng()*2-1)*b.tint
      const point={layer:layerId,x:X,z:Z,lift:0,yaw:angle+(rng()*2-1)*b.yaw*Math.PI/180,
        width:size,height:size,depth:size,tint:[k,k,k],recipe}
      placements.push(point)
      occupy(point)
      made++
    }
  }
  function preview(x,z){
    if(placements.length)return placements
    stamp(x,z)
    const result=placements.splice(0)
    if(b.gap)for(const p of result){
      const key=cell(p.x)+','+cell(p.z)
      const list=cells.get(key)
      list.pop()
      if(!list.length)cells.delete(key)
    }
    rng=random(b.seed)
    return result
  }
  return {stamp,placements,preview}
}

export function readScene(input){
  const check=ok=>{if(!ok)throw Error('Invalid terrain scene or brush settings.')}
  const object=v=>check(v&&typeof v==='object'&&!Array.isArray(v))
  const num=(v,min,max,int=false)=>check(Number.isFinite(v)&&v>=min&&v<=max&&(!int||Number.isInteger(v)))
  const name=v=>check(typeof v==='string'&&v.trim()&&v.length<=80)
  const bool=v=>check(typeof v==='boolean')
  const colour=v=>check(typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))
  const array=(v,max)=>check(Array.isArray(v)&&v.length<=max)
  const recipe=r=>{object(r);check(typeof r.species==='string'&&Object.hasOwn(assetKind,r.species));num(r.seed,0,999999,true);rules(r)}
  object(input)
  const {layers,brushes,sources,objects,overrides,next,light,lod,trace}=input
  array(layers,256);array(brushes,128);array(sources,4096);array(objects,maxForestTrees);object(overrides)
  num(next,maxForestTrees,Number.MAX_SAFE_INTEGER,true)
  const ids=new Set(),groups=new Set()
  for(const l of layers){
    object(l);name(l.name);bool(l.hidden);bool(l.locked);num(l.id,0,1e9,true)
    check(!groups.has(l.id));groups.add(l.id)
  }
  check(groups.has(0)&&groups.has(1))
  sources.forEach(recipe)
  function transform(o,partial){
    object(o)
    if(!partial||o.layer!==undefined)check(groups.has(o.layer))
    if(!partial||o.source!==undefined)num(o.source,0,sources.length-1,true)
    for(const k of ['x','z','yaw','lift'])if(!partial||o[k]!==undefined)num(o[k],-1e6,1e6)
    for(const k of ['width','height','depth'])if(!partial||o[k]!==undefined)num(o[k],.0001,1000)
    if(!partial||o.tint!==undefined){array(o.tint,3);check(o.tint.length===3);o.tint.forEach(c=>num(c,0,10))}
    if(o.name!==undefined)name(o.name)
    if(o.hidden!==undefined)bool(o.hidden)
    if(o.deleted!==undefined)bool(o.deleted)
    check(Object.keys(o).every(k=>['layer','source','x','z','yaw','lift','width','height','depth','tint','name','hidden','deleted','id'].includes(k)))
  }
  for(const o of objects){
    transform(o,false);num(o.id,maxForestTrees,next-1,true);check(!ids.has(o.id));ids.add(o.id)
  }
  for(const [key,o] of Object.entries(overrides)){
    num(+key,0,maxForestTrees-1,true);check(String(+key)===key);transform(o,true)
  }
  for(const b of brushes){
    object(b);name(b.name);array(b.items,64);check(b.items.length&&patterns.includes(b.pattern));bool(b.trail)
    num(b.seed,0,999999,true);num(b.count,1,100,true);num(b.radius,.05,100);num(b.gap,0,50);check(!b.gap||b.gap>=.01)
    num(b.angle,-180,180);num(b.yaw,0,180);num(b.variance,0,.95);num(b.jitter,0,1);num(b.size,.05,5);num(b.tint,0,.6)
    for(const i of b.items){object(i);recipe(i.recipe);num(i.weight,1,100,true);num(i.scale,.05,5);num(i.variants,1,8,true)}
  }
  object(light);object(lod);object(trace)
  for(const k of ['sun','zenith','horizon','bounce'])colour(light[k])
  if(light.lamps!==undefined){
    array(light.lamps,8)
    for(const lamp of light.lamps){
      object(lamp);name(lamp.name);colour(lamp.color);bool(lamp.enabled)
      for(const k of ['x','y','z'])num(lamp[k],-100000,100000)
      num(lamp.power,0,50000);num(lamp.range,.1,1000)
    }
  }
  num(light.angle,-180,180);num(light.elevation,1,90);num(light.sky,0,6);num(light.power,0,12);num(light.fog,0,4);num(light.exposure,-4,4)
  num(light.softness,0,8);num(light.sunSize,.1,12);check([0,512,1024,2048,4096].includes(light.shadows))
  check(['auto','hybrid','mesh','impostor'].includes(lod.mode));num(lod.budget,1,512,true);num(lod.distance,0,5000)
  check([3,5,7].includes(lod.grid)&&[64,128,192,256].includes(lod.tile)&&['none','single','iterative'].includes(lod.parallax))
  num(trace.samples,1,2048,true);num(trace.bounces,1,8,true);num(trace.indirect,0,3);num(trace.transmission,0,.9);bool(trace.denoise)
  check([0,256,384,640,960,1280,1920].includes(trace.resolution))
  return input
}
