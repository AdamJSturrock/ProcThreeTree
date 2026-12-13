import {maxForestTrees} from '../../src/forest/plan.js'
import {rules} from '../../src/rules.js'
import {variantRecipe} from '../../src/catalog.js'
import {choice,section} from '../controls.js'
import {newScene,newBrush,sourceId,editObject,duplicateObject,removeObjects,layer,readScene,composeScene} from './document.js'
import {element,button,row,hint,field,modelFields,brushFields,renderFields} from './inspector.js'
import {terrainTools} from './viewport.js'
import './workbench.css'

const $=id=>document.getElementById(id)
const tabs=['Terrain','Objects','Brushes','Render']
const tools=['View','Select','Move','Rotate','Scale','Paint','Erase']
const nameOf=o=>o.name||o.recipe.species+' · '+(o.id>=maxForestTrees?'P'+(o.id-maxForestTrees+1):o.id+1)
const multi=e=>e.shiftKey||e.ctrlKey||e.metaKey

export function workbench({canvas,camera,forest,scene,notify,redraw,rebuild,remember,getSpecimen,trace,focus,tabChanged,lightPosition}){
  let doc=newScene(),tab='Terrain',tool='View',current=0,target=1,open=false
  let previous,model,base,anchor,assetAnchor,search='',page=0
  const undo=[],redo=[],selected=new Set(),assets=new Map()
  const root=$('forestPanel'),bar=element(root,'div','terrainTabs'),panel=element(root,'div','terrainPanel')
  root.prepend(bar)
  const terrain=[...root.querySelectorAll('.forestSetup,#forestFields,.speciesMix')]
  const toolbar=element($('stage'),'div','terrainTools')
  const popup=element(document.body,'div','terrainMenu')
  popup.hidden=true
  const dialog=element(document.body,'dialog','terrainDialog')
  const find=id=>model?.byId.get(id)
  const selection=()=>[...selected].map(find).filter(o=>o&&!o.locked)
  const brush=()=>doc.brushes[current]
  const activeLayer=()=>doc.layers.find(l=>l.id===target)
  const editable=()=>activeLayer()&&!activeLayer().hidden&&!activeLayer().locked
  const objects=()=>model?.objects??[]
  const overlay=terrainTools(canvas,camera,{forest,floor:()=>scene().floor,objects,tool:()=>tool,brush,selected:()=>selected,
    find,target:()=>target,editable,select,paint,remove,move,transformSelection:patch,menu:objectMenu,notify})
  for(const key of tabs)button(bar,key,()=>show(key)).dataset.terrainTab=key
  for(const [i,key] of tools.entries()){
    const btn=button(toolbar,key,()=>activate(key),['Camera','MousePointer2','Move','Rotate3d','Scaling','Brush','Eraser'][i])
    btn.dataset.tool=key
    btn.title=['Navigate the camera','Click or drag a selection box','Drag selected objects over the terrain','Drag horizontally to rotate around the selection centre','Drag up to enlarge the selection','Paint the active brush','Erase only on the active layer'][i]
  }
  function refreshHistory(){
    $('undo').disabled=!undo.length
    $('redo').disabled=!redo.length
  }
  function updateUI(){
    for(const btn of bar.children)btn.setAttribute('aria-pressed',btn.dataset.terrainTab===tab)
    for(const btn of toolbar.children)btn.setAttribute('aria-pressed',btn.dataset.tool===tool)
    for(const node of terrain)node.hidden=tab!=='Terrain'
    panel.hidden=tab==='Terrain'
    document.body.classList.toggle('terrainEditing',open&&tool!=='View')
    document.body.classList.toggle('terrainPicking',open&&tab==='Brushes')
    refreshHistory()
    overlay.draw()
  }
  function show(key,mode){
    if(!open)return
    if(tab!==key){
      tabChanged(tab,key)
      tab=key
      root.scrollTop=0
    }
    tool=mode??(key==='Objects'?'Select':key==='Brushes'&&brush()?'Paint':'View')
    if(tool!=='View')trace.stop()
    overlay.cancel()
    refresh()
  }
  function activate(key){
    if(key==='View')return show(tab,'View')
    if(key==='Paint'&&!brush()){
      show('Brushes','View')
      notify('Pick assets in the library and create a brush.')
      return
    }
    show(['Paint','Erase'].includes(key)?'Brushes':'Objects',key)
  }
  function refresh(index){
    if(!open)return
    const scroll=root.scrollTop
    const collapsed=new Set([...panel.querySelectorAll(':scope > details:not([open])')].map(d=>d.firstChild.textContent))
    const oldScroll=panel.querySelector('.terrainList')?.scrollTop
    panel.replaceChildren()
    if(!brush())current=Math.max(0,doc.brushes.length-1)
    if(!activeLayer())target=1
    if(tab==='Objects')hierarchy()
    if(tab==='Brushes')brushes()
    if(tab==='Render')renderFields(panel,doc,change,trace,lightPosition)
    updateUI()
    if(index!==undefined)panel.querySelectorAll('.terrainSource').forEach((el,i)=>el.open=i===index)
    for(const d of panel.querySelectorAll(':scope > details'))if(collapsed.has(d.firstChild.textContent))d.open=false
    const list=panel.querySelector('.terrainList')
    if(list&&oldScroll)list.scrollTop=oldScroll
    root.scrollTop=scroll
  }
  // One transaction per gesture or batch. Slider drags preview without
  // putting every intermediate value into the undo stack.
  function change(kind,apply,index){
    if(kind==='preview'){
      apply();illuminate();return
    }
    try{
      apply()
      readScene(doc)
      if(kind==='objects'&&base)composeScene(base,doc)
      if(kind==='lod'&&doc.lod.mode==='mesh'&&forest()?.stats.trees>5000)throw Error('Use hybrid rendering for more than 5,000 meshes.')
      const next=JSON.stringify(doc)
      if(previous!==next){
        undo.push(previous)
        while(undo.length>40||(undo.length>1&&undo.length*next.length>16000000))undo.shift()
        redo.length=0
        previous=next
      }
    }catch(error){
      doc=JSON.parse(previous)
      if(base&&kind==='objects'){
        try{model=composeScene(base,doc)}catch{model=null}
      }
      notify(error.message)
      refresh()
      return
    }
    if(kind==='objects'||kind==='lod'){
      overlay.cancel()
      rebuild(kind==='objects')
    }else{
      if(kind==='light'||kind==='trace')illuminate()
      remember()
    }
    refresh(index)
  }
  function illuminate(){
    scene()?.updateLight(doc.light)
    trace.invalidate()
    redraw()
  }
  function history(forward){
    const from=forward?redo:undo,to=forward?undo:redo
    if(!from.length)return
    overlay.cancel()
    to.push(previous)
    previous=from.pop()
    doc=JSON.parse(previous)
    selected.clear()
    rebuild(true)
    refresh()
  }
  function askName(title,suggestion,accept){
    dialog.replaceChildren()
    const form=element(dialog,'form')
    element(form,'h3','',title)
    const input=element(form,'input')
    input.setAttribute('aria-label',title+' name')
    input.value=suggestion.slice(0,80)
    input.maxLength=80
    input.required=true
    const actions=row(form)
    button(actions,'Cancel',()=>dialog.close())
    const submit=element(actions,'button','primary',title)
    submit.type='submit'
    form.onsubmit=e=>{
      e.preventDefault()
      if(!input.value.trim())return
      dialog.close()
      accept(input.value.trim())
    }
    dialog.showModal()
    input.select()
  }
  function menu(e,actions){
    e.preventDefault()
    popup.replaceChildren()
    popup.hidden=false
    for(const [label,fn,icon] of actions)button(popup,label,()=>{popup.hidden=true;fn()},icon)
    popup.style.left=Math.min(e.clientX,innerWidth-popup.offsetWidth-8)+'px'
    popup.style.top=Math.min(e.clientY,innerHeight-popup.offsetHeight-8)+'px'
  }
  document.addEventListener('pointerdown',e=>{if(!popup.contains(e.target))popup.hidden=true},true)
  function objectMenu(e){
    if(!selection().length)return
    menu(e,[['Create brush from selection',fromObjects,'Brush'],['Frame selection',()=>focus(selection()),'Focus'],['Duplicate',duplicate,'Copy'],['Delete',()=>remove(selected),'Trash2']])
  }
  function mark(){
    for(const btn of $('trees').querySelectorAll('[data-asset]')){
      const picked=assets.has(btn.dataset.asset)
      btn.classList.toggle('picked',picked)
      if(tab==='Brushes')btn.setAttribute('aria-pressed',picked)
    }
  }
  function pickAsset(e,item){
    const nodes=[...$('trees').querySelectorAll('[data-asset]')]
    const names=nodes.map(b=>b.dataset.asset)
    const start=names.indexOf(assetAnchor),end=names.indexOf(item.name)
    if(e.shiftKey&&start>=0){
      for(const node of nodes.slice(Math.min(start,end),Math.max(start,end)+1))assets.set(node.dataset.asset,node.brushRecipe)
    }else if(assets.has(item.name))assets.delete(item.name)
    else assets.set(item.name,item.recipe)
    assetAnchor=item.name
    if(tab!=='Brushes')show('Brushes','View')
    mark();refresh()
  }
  function libraryButton(btn,item){
    const name=item.name
    btn.dataset.asset=name
    btn.brushRecipe={species:name,seed:rules({species:name}).seed,...variantRecipe(item,$('plantVariant').value)}
    btn.classList.toggle('picked',assets.has(name))
    if(tab==='Brushes')btn.setAttribute('aria-pressed',assets.has(name))
    btn.title+='\nCtrl / ⌘ or Shift to select · Right-click for brushes'
    btn.oncontextmenu=e=>{
      if(!assets.has(name))pickAsset(e,{name,recipe:btn.brushRecipe})
      const actions=[['Create brush ('+assets.size+')',fromAssets,'Brush']]
      if(brush())actions.push(['Add to '+brush().name,addAssets,'Plus'])
      actions.push(['Clear selection',clearAssets,'X'])
      menu(e,actions)
    }
  }
  function libraryClick(e,btn){
    if(tab!=='Brushes'&&!multi(e))return false
    pickAsset(e,{name:btn.dataset.asset,recipe:btn.brushRecipe})
    return true
  }
  function clearAssets(){assets.clear();assetAnchor=null;mark();refresh()}
  function createBrush(items){
    const unique=[...new Map(items.map(item=>[JSON.stringify(item),item])).values()]
    if(!unique.length)return notify('Select assets or scene objects first.')
    if(unique.length>64||doc.brushes.length>=128)return notify('Use up to 64 models per brush and 128 brushes per scene.')
    askName('Create brush',unique[0].species+(unique.length>1?' mix':''),name=>{
      change('brush',()=>{
        current=doc.brushes.push(newBrush(name,unique,forest()?.plan.site.spacing))-1
      })
      clearAssets()
      show('Brushes','Paint')
      root.scrollTop=0
    })
  }
  function fromObjects(){createBrush(selection().map(o=>o.recipe))}
  function fromAssets(){createBrush([...assets.values()])}
  function addAssets(){
    if(brush().items.length+assets.size>64)return notify('Use up to 64 models per brush.')
    change('brush',()=>brush().items.push(...newBrush('',[...assets.values()]).items))
    clearAssets()
  }
  function chooseTarget(parent){
    choice(parent,'Paint layer',target,doc.layers.map(l=>[l.id,l.name+(l.hidden?' · hidden':l.locked?' · locked':'')]),id=>{target=id;refresh()})
    if(!editable())hint(parent,'Unlock and show this layer in Objects to paint or erase.')
  }
  function brushes(){
    const palette=section(panel,'Brush library','Brush')
    const picked=assets.size
    hint(palette,picked?[...assets.keys()].slice(0,4).join(' · ')+(picked>4?' +'+(picked-4):''):'Select assets in the library, then right-click to create a named brush. Shift selects a range.')
    const actions=row(palette)
    const add=button(actions,'Create brush'+(picked?' ('+picked+')':''),fromAssets,'Plus')
    add.className='primary'
    add.disabled=!picked
    if(picked&&brush())button(actions,'Add to brush',addAssets)
    if(picked)button(actions,'Clear',clearAssets)
    else button(actions,'Use current mesh',()=>createBrush([getSpecimen()]))
    const b=brush()
    if(!b){
      hint(palette,'You can also make a brush from selected scene objects. Their model seeds and edits are preserved.')
      chooseTarget(palette)
      return
    }
    choice(palette,'Active brush',current,doc.brushes.map((a,i)=>[i,a.name]),i=>{current=i;activate('Paint')})
    chooseTarget(palette)
    const manage=row(palette)
    button(manage,'Rename',()=>askName('Rename brush',b.name,name=>change('brush',()=>{b.name=name})))
    button(manage,'Copy',()=>askName('Copy brush',b.name+' copy',name=>change('brush',()=>{current=doc.brushes.push({...structuredClone(b),name})-1})))
    button(manage,'Delete',()=>{change('brush',()=>doc.brushes.splice(current,1));if(!brush())activate('View')})
    hint(palette,tool==='Erase'?'Drag to erase objects on the paint layer.':'Click or drag on the terrain. Hold Alt to look around.')
    brushFields(panel,b,(fn,i)=>change('brush',fn,i))
  }
  function select(ids,add=false){
    if(!add)selected.clear()
    for(const id of ids)if(add&&selected.has(id))selected.delete(id);else if(!find(id)?.locked)selected.add(id)
    if(ids.length){
      anchor=ids.at(-1)
      const o=find(anchor)
      if(o&&o.layer!==target){
        target=o.layer
        search=''
        page=Math.floor(objects().filter(p=>p.layer===target).indexOf(o)/50)
      }
    }
    refresh()
  }
  function paint(points){
    if(!points.length)return notify('No room here. Reduce spacing or allow planting on the trail.')
    change('objects',()=>{
      const cache=new Map()
      for(const {recipe,...p} of points){
        const key=JSON.stringify(recipe)
        if(!cache.has(key))cache.set(key,sourceId(doc,recipe))
        doc.objects.push({...p,id:doc.next++,source:cache.get(key)})
      }
    })
  }
  function remove(ids){
    const allowed=new Set([...ids].filter(id=>find(id)&&!find(id).locked))
    if(!allowed.size)return
    change('objects',()=>{removeObjects(doc,allowed);selected.clear()})
  }
  function duplicate(){
    const group=selection(),d=forest()?.plan.site.spacing*.35||1
    change('objects',()=>{
      selected.clear()
      for(const o of group)selected.add(duplicateObject(doc,o,o.layer,d,d))
    })
  }
  function patch(fn){
    const group=selection()
    change('objects',()=>{for(const o of group)editObject(doc,o,fn(o))})
  }
  function move(x,z){patch(o=>({x:o.x+x,z:o.z+z}))}
  function layerPanel(){
    const area=section(panel,'Layers','Layers2')
    const counts=new Map()
    for(const o of objects())counts.set(o.layer,(counts.get(o.layer)||0)+1)
    for(const l of doc.layers){
      const line=row(area)
      line.classList.add('terrainLayer')
      const title=button(line,l.name+' · '+(counts.get(l.id)||0),()=>{target=l.id;page=0;search='';refresh()})
      title.setAttribute('aria-pressed',l.id===target)
      for(const [text,icon,fn] of [
        [l.hidden?'Show':'Hide',l.hidden?'EyeOff':'Eye',()=>{l.hidden=!l.hidden}],
        [l.locked?'Unlock':'Lock',l.locked?'Lock':'LockOpen',()=>{l.locked=!l.locked;selected.clear()}],
        ['Rename','Pencil',null],
      ]){
        const control=button(line,'',()=>fn?change('objects',fn):askName('Rename layer',l.name,name=>change('brush',()=>{l.name=name})),icon)
        control.title=text+' '+l.name
        control.setAttribute('aria-label',control.title)
      }
    }
    const controls=row(area)
    button(controls,'New layer',()=>askName('New layer','Layer '+(doc.layers.length+1),name=>change('objects',()=>{
      target=Math.max(...doc.layers.map(l=>l.id))+1
      doc.layers.push(layer(target,name));page=0
    })),'Plus')
    if(target>1&&!counts.get(target))button(controls,'Delete empty',()=>change('objects',()=>{doc.layers=doc.layers.filter(l=>l.id!==target);target=1}))
    else if(target!==0)button(controls,'Paint here',()=>activate('Paint'),'Brush')
  }
  function hierarchy(){
    layerPanel()
    const box=section(panel,'Hierarchy','List')
    const filter=element(box,'input','terrainSearch')
    filter.type='search';filter.placeholder='Find an object in this layer';filter.value=search
    filter.setAttribute('aria-label',filter.placeholder)
    filter.oninput=()=>{search=filter.value;page=0;build()}
    const list=element(box,'div','terrainList')
    const pages=row(box)
    function build(){
      list.replaceChildren();pages.replaceChildren()
      const matches=objects().filter(o=>o.layer===target&&nameOf(o).toLowerCase().includes(search.toLowerCase()))
      page=Math.min(page,Math.max(0,Math.ceil(matches.length/50)-1))
      if(!matches.length)hint(list,search?'No objects match.':'This layer is empty.')
      for(const o of matches.slice(page*50,page*50+50)){
        const btn=button(list,nameOf(o),e=>{
          if(e.shiftKey&&matches.includes(find(anchor))){
            const a=matches.indexOf(find(anchor)),b=matches.indexOf(o)
            select(matches.slice(Math.min(a,b),Math.max(a,b)+1).map(o=>o.id))
          }else select([o.id],multi(e))
        },o.visible?'TreePine':'EyeOff')
        btn.disabled=o.locked
        btn.dataset.object=o.id
        btn.setAttribute('aria-pressed',selected.has(o.id))
        btn.oncontextmenu=e=>{
          if(!selected.has(o.id))select([o.id])
          objectMenu(e)
        }
      }
      if(matches.length>50){
        button(pages,'Prev',()=>{page--;build()}).disabled=!page
        element(pages,'span','',page+1+' / '+Math.ceil(matches.length/50))
        button(pages,'Next',()=>{page++;build()}).disabled=page*50+50>=matches.length
      }
      if(matches.length)button(pages,'Select all',()=>select(matches.map(o=>o.id))).disabled=activeLayer().locked
    }
    build()
    const group=selection()
    if(!group.length){hint(box,'Click a tree or drag a box in the viewport. Ctrl / ⌘ adds to the selection.');return}
    const inspector=section(panel,group.length+' selected','MousePointer2')
    panel.insertBefore(inspector,box)
    if(tool==='Rotate'||tool==='Scale')hint(inspector,tool==='Rotate'?'Drag horizontally to rotate. Hold Shift to snap to 15°.':'Drag up or down to resize the selection around its centre.')
    const actions=row(inspector)
    button(actions,'Brush',fromObjects,'Brush')
    button(actions,'Frame',()=>focus(group),'Focus')
    button(actions,'Clear',()=>select([]),'X')
    const modify=row(inspector)
    button(modify,'Duplicate',duplicate)
    button(modify,group[0].hidden?'Show':'Hide',()=>patch(()=>({hidden:!group[0].hidden})))
    button(modify,'Delete',()=>remove(selected))
    const single=group.length===1,o=group[0]
    if(single)field(inspector,'Name',nameOf(o),name=>patch(()=>({name})))
    choice(inspector,'Move to layer',group.every(p=>p.layer===o.layer)?o.layer:-1,[[-1,'Multiple layers'],...doc.layers.filter(l=>!l.locked).map(l=>[l.id,l.name])],id=>{if(id>=0){target=id;patch(()=>({layer:id}))}})
    const xyz=section(panel,single?'Transform':'Transform selection','Move')
    for(const [key,label] of [['x','X'],['lift','Y above ground'],['z','Z']])
      field(xyz,(single?'':'Offset ')+label+' (m)',single?o[key]:0,v=>patch(p=>({[key]:single?v:p[key]+v})),-100000,100000)
    field(xyz,single?'Rotation Y (°)':'Rotate by (°)',single?o.yaw*180/Math.PI:0,v=>patch(p=>({yaw:(single?0:p.yaw)+v*Math.PI/180})),-3600,3600)
    field(xyz,'Multiply size',1,v=>patch(p=>({width:p.width*v,height:p.height*v,depth:p.depth*v})),.01,25)
    for(const [key,label] of [['width','X'],['height','Y'],['depth','Z']])field(xyz,'Scale '+label,o[key],v=>patch(()=>({[key]:v})),.001,100)
    const src=section(panel,'Model overrides','TreePine')
    if(single){
      hint(src,o.recipe.species+' · Only this object will change.')
      modelFields(src,o.recipe,recipe=>patch(()=>({source:sourceId(doc,recipe)})))
    }else field(src,'Shared seed',o.recipe.seed,seed=>patch(p=>({source:sourceId(doc,{...p.recipe,seed})})),0,999999,1)
    if(group.every(p=>p.id<maxForestTrees))button(row(src),'Reset to generated',()=>change('objects',()=>{for(const p of group)delete doc.overrides[p.id]}),'RotateCcw')
  }
  document.addEventListener('keydown',e=>{
    if(!open||document.querySelector('dialog[open]')||e.target.closest?.('input,select,textarea,[contenteditable]'))return
    if(e.key==='Escape'){popup.hidden=true;activate('View');return}
    if(tab!=='Objects'||!selected.size)return
    if(e.key==='Delete'){e.preventDefault();remove(selected)}
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyD'){e.preventDefault();duplicate()}
  })
  return {
    exportPlan:()=>composeScene(base,doc,true).plan,
    get doc(){return doc},get tab(){return tab},
    libraryClick,libraryButton,history,refresh,draw:overlay.draw,
    showRender:()=>show('Render'),compose(plan){
      base=plan
      model=composeScene(plan,doc)
      for(const id of selected)if(!find(id)||find(id).locked)selected.delete(id)
      return model.plan
    },
    enter(file){
      open=true
      if(file){
        doc=file.scene?structuredClone(file.scene):newScene()
        undo.length=redo.length=0;current=page=0;target=1;search=''
      }
      previous=JSON.stringify(doc)
      show('Terrain')
    },
    exit(){
      open=false
      popup.hidden=true
      tab='Terrain';tool='View'
      model=base=undefined
      assets.clear();selected.clear()
      overlay.cancel()
      document.body.classList.remove('terrainEditing','terrainPicking')
    }
  }
}
