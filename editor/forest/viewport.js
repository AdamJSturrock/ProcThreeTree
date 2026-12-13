import * as T from 'three'
import {forestHeight} from '../../src/forest/plan.js'
import {stroke} from './document.js'

const groupTools=['Rotate','Scale']
const transform=new T.Matrix4(),point=new T.Vector3(),box=new T.Box3()
function bounds(o,forest){
  transform.makeRotationY(o.yaw).scale(point.set(o.width,o.height,o.depth)).setPosition(o.x,o.y,o.z)
  return box.copy(forest.models[o.model].bounds).applyMatrix4(transform)
}
export function terrainTools(canvas,camera,api){
  const layer=document.createElement('canvas')
  layer.id='terrainOverlay'
  canvas.parentNode.append(layer)
  const ctx=layer.getContext('2d'),ray=new T.Raycaster(),ndc=new T.Vector2()
  let drag,hover,preview,previewKey,previewForest
  const site=()=>api.forest().plan.site
  function pos(e){
    const r=canvas.getBoundingClientRect()
    return {x:e.clientX-r.left,y:e.clientY-r.top}
  }
  function aim({x,y}){
    camera.updateMatrixWorld()
    ray.setFromCamera(ndc.set(x/canvas.clientWidth*2-1,1-y/canvas.clientHeight*2),camera)
  }
  function ground(p){
    aim(p)
    const hit=ray.intersectObject(api.floor(),false)[0]?.point
    return hit&&Math.max(Math.abs(hit.x),Math.abs(hit.z))<=3*site().radius?hit:null
  }
  function pick(p){
    aim(p)
    const forest=api.forest()
    let first=null,best=Infinity
    for(const o of api.objects()){
      if(!o.visible||o.locked)continue
      const b=bounds(o,forest)
      if(!ray.ray.intersectBox(b,point))continue
      if(!b.containsPoint(ray.ray.origin)&&point.distanceTo(ray.ray.origin)>best)continue
      for(const mesh of forest.models[o.model].children){
        const local=new T.Mesh(mesh.geometry,mesh.material)
        local.matrixWorld.copy(transform)
        const hit=ray.intersectObject(local,false)[0]
        if(hit&&hit.distance<best){first=o;best=hit.distance}
      }
    }
    return first
  }
  function project(x,y,z){
    point.set(x,y,z).project(camera)
    return {x:(1+point.x)*canvas.clientWidth*.5,y:(1-point.y)*canvas.clientHeight*.5,z:point.z}
  }
  const enabled=()=>api.forest()&&api.tool()!=='View'&&document.getElementById('busy').hidden
  function draw(){
    const forest=api.forest(),tool=api.tool(),brush=api.brush()
    layer.hidden=!enabled()
    if(layer.hidden)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
    ctx.clearRect(0,0,w,h)
    ctx.strokeStyle='#88e4ff'
    ctx.lineWidth=1.5
    ctx.fillStyle='rgba(87,189,255,.15)'
    const ids=api.selected()
    if(tool==='Select'||tool==='Move'||groupTools.includes(tool)){
      for(const id of ids){
        const o=api.find(id)
        if(!o?.visible)continue
        const b=bounds(o,forest)
        const projected=drag?.patch?.(o)
        const x=projected?.x??(o.x+(drag?.dx||0)),z=projected?.z??(o.z+(drag?.dz||0))
        const y=forestHeight(site(),x,z)+o.lift
        const base=project(x,y,z),top=project(x,y+(b.max.y-o.y)*(drag?.scale??1),z)
        if(base.z>1||base.z< -1)continue
        if(ids.size<150&&top.z<=1){
          const width=Math.max(7,Math.min(110,Math.abs(base.y-top.y)*.3))
          ctx.beginPath();ctx.moveTo(base.x,base.y);ctx.lineTo(top.x,top.y);ctx.stroke()
          ctx.beginPath();ctx.ellipse(base.x,base.y,width,width*.42,0,0,Math.PI*2);ctx.fill();ctx.stroke()
          if(groupTools.includes(tool)){
            const yaw=projected?.yaw??o.yaw
            const radius=Math.max(.1,(b.max.x-b.min.x)*.6)*(drag?.scale??1)
            const axis=project(x+Math.sin(yaw)*radius,y,z+Math.cos(yaw)*radius)
            ctx.beginPath();ctx.moveTo(base.x,base.y);ctx.lineTo(axis.x,axis.y);ctx.stroke()
          }
        }
        ctx.beginPath();ctx.arc(base.x,base.y,4,0,Math.PI*2);ctx.stroke()
      }
    }
    if(drag&&tool==='Select'){
      const {start,end}=drag
      ctx.fillRect(start.x,start.y,end.x-start.x,end.y-start.y)
      ctx.strokeRect(start.x,start.y,end.x-start.x,end.y-start.y)
    }
    if(hover&&(tool==='Paint'||tool==='Erase')){
      const radius=brush?.radius??site().spacing
      ctx.strokeStyle=tool==='Erase'?'#ff9a87':'#c2ffbd'
      ctx.fillStyle=tool==='Erase'?'#ff70552a':'#8ff99a2a'
      ctx.beginPath()
      for(let i=0;i<=64;i++){
        const t=i*Math.PI/32,x=hover.x+radius*Math.cos(t),z=hover.z+radius*Math.sin(t)
        const p=project(x,forestHeight(site(),x,z),z)
        if(p.z>1||p.z< -1)continue
        ctx.lineTo(p.x,p.y)
      }
      ctx.closePath();ctx.fill();ctx.stroke()
      let marks=drag?.stroke?.placements??(drag?.erased?[...drag.erased].map(api.find):[hover])
      if(!drag&&tool==='Paint'&&brush){
        const key=JSON.stringify(brush)
        if(previewForest!==forest||key!==previewKey){
          preview=stroke(brush,site(),forest.plan.instances,api.target())
          previewKey=key;previewForest=forest
        }
        marks=preview.preview(hover.x,hover.z)
        if(!marks.length){ctx.strokeStyle='#ff9a87';ctx.stroke()}
      }
      for(const {x,z} of marks){
        const p=project(x,forestHeight(site(),x,z),z)
        ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fillStyle=ctx.strokeStyle;ctx.fill();ctx.stroke()
      }
    }
  }
  function touch(p,snap=false){
    const tool=api.tool(),brush=api.brush()
    if(tool==='Select'){drag.end=p;return}
    if(groupTools.includes(tool)){
      const {start,pivot}=drag
      let angle=tool==='Rotate'?(p.x-start.x)*Math.PI/180:0
      if(snap)angle=Math.round(angle*12/Math.PI)*Math.PI/12
      const k=drag.scale=tool==='Scale'?2**T.MathUtils.clamp((start.y-p.y)/120,-4,4):1
      const sin=Math.sin(angle)*k,cos=Math.cos(angle)*k
      drag.patch=o=>({
        x:pivot.x+(o.x-pivot.x)*cos+(o.z-pivot.z)*sin,
        z:pivot.z+(o.z-pivot.z)*cos-(o.x-pivot.x)*sin,
        yaw:o.yaw+angle,width:o.width*k,height:o.height*k,depth:o.depth*k,
      })
      return
    }
    hover=ground(p)
    if(!hover)return
    if(tool==='Move'){
      drag.dx=hover.x-drag.origin.x;drag.dz=hover.z-drag.origin.z
      return
    }
    const r=brush?.radius??site().spacing
    const step=Math.max(.05,r*(tool==='Erase'?.45:brush.pattern==='Single'?1:1.32))
    const last=drag.last,dist=last?Math.hypot(hover.x-last.x,hover.z-last.z):0
    const count=last?Math.min(256,Math.floor(dist/step)):1
    for(let i=1;i<=count;i++){
      const {x,z}=drag.last=last?last.clone().lerp(hover,i*step/dist):hover
      if(tool==='Paint'){
        if(drag.stroke.placements.length>=5000)break
        drag.stroke.stamp(x,z)
      }else for(const o of api.objects()){
        if(o.visible&&!o.locked&&o.layer===api.target()&&(o.x-x)**2+(o.z-z)**2<=r*r)drag.erased.add(o.id)
      }
    }
  }
  const capture=e=>{e.preventDefault();e.stopImmediatePropagation()}
  canvas.addEventListener('pointerdown',e=>{
    if(!enabled()||e.button!==0||e.altKey||drag)return
    capture(e)
    const start=pos(e),tool=api.tool(),add=e.shiftKey||e.ctrlKey||e.metaKey
    const surface=['Move','Paint','Erase'].includes(tool)
    const origin=surface?ground(start):null
    if(surface&&!origin)return
    if(tool==='Paint'&&!api.brush())return api.notify('Create or choose a brush first.')
    if((tool==='Paint'||tool==='Erase')&&!api.editable())return api.notify('Choose a visible, unlocked layer.')
    if((tool==='Move'||groupTools.includes(tool))&&!api.selected().size){
      const o=pick(start)
      if(!o)return api.notify('Select objects to transform first.')
      api.select([o.id])
    }
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,start,end:start,origin,add}
    if(groupTools.includes(tool)){
      const ids=api.selected()
      const pivot=drag.pivot={x:0,z:0}
      for(const id of ids){
        const o=api.find(id)
        pivot.x+=o.x/ids.size;pivot.z+=o.z/ids.size
      }
    }
    if(tool==='Paint')drag.stroke=stroke(api.brush(),site(),api.forest().plan.instances,api.target())
    if(tool==='Erase')drag.erased=new Set()
    touch(start);draw()
  },true)
  canvas.addEventListener('pointermove',e=>{
    if(!enabled())return
    if(drag?.id===e.pointerId){
      capture(e);touch(pos(e),e.shiftKey);draw()
    }else if(!drag&&!e.buttons&&['Paint','Erase'].includes(api.tool())){
      hover=ground(pos(e));draw()
    }
  },true)
  function cancel(){
    if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id)
    drag=hover=preview=previewForest=null
    draw()
  }
  canvas.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return
    capture(e)
    touch(pos(e),e.shiftKey)
    const {start,end,add,stroke,erased,dx,dz,patch}=drag
    cancel()
    if(patch)api.transformSelection(patch)
    else if(stroke)api.paint(stroke.placements)
    else if(erased)api.remove(erased)
    else if(api.tool()==='Move'){if(dx||dz)api.move(dx,dz)}
    else if(Math.hypot(start.x-end.x,start.y-end.y)<5){
      const o=pick(start)
      api.select(o?[o.id]:[],add)
    }else{
      const ids=[]
      for(const o of api.objects()){
        if(!o.visible||o.locked)continue
        const b=bounds(o,api.forest())
        const p=project(o.x,(b.min.y+b.max.y)*.5,o.z)
        if(p.z>=-1&&p.z<=1&&(p.x-start.x)*(p.x-end.x)<=0&&(p.y-start.y)*(p.y-end.y)<=0)ids.push(o.id)
      }
      api.select(ids,add)
    }
  },true)
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(drag?.id===e.pointerId)cancel()})
  canvas.addEventListener('pointerleave',()=>{if(!drag&&hover){hover=null;draw()}})
  canvas.addEventListener('contextmenu',e=>{
    if(!enabled())return
    capture(e)
    const o=pick(pos(e))
    if(o&&!api.selected().has(o.id))api.select([o.id])
    if(api.selected().size)api.menu(e)
  },true)
  return {draw,cancel}
}
