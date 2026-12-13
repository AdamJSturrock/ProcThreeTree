"""Blender 5.x background check against the downloads written by test/bridge.js."""
import json
from pathlib import Path
import struct
import sys
import bpy

root=Path(sys.argv[-1]).resolve()
with (root/'Oak.treegen').open('rb') as stream:
    assert stream.read(4)==b'TGE1'
    header=json.loads(stream.read(struct.unpack('<I',stream.read(4))[0]))
expected=sum(p['i']//3 for p in header['levels'][0]['parts'])
for filename in ['Oak.obj','textured/tree.obj','Oak.glb','Oak.gltf','Oak.fbx','Oak.ply','Oak.stl','Oak.usdz']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    path=root/filename
    importer={'.obj':bpy.ops.wm.obj_import,'.glb':bpy.ops.import_scene.gltf,'.gltf':bpy.ops.import_scene.gltf,
              '.fbx':bpy.ops.import_scene.fbx,'.stl':bpy.ops.wm.stl_import,'.ply':bpy.ops.wm.ply_import,
              '.usdz':bpy.ops.wm.usd_import}[path.suffix]
    assert importer(filepath=str(path))=={'FINISHED'}
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    tris=sum(len(o.data.polygons) for o in meshes)
    images=[im for im in bpy.data.images if im.type=='IMAGE' and im.size[0]>0]
    print('READ',filename, len(meshes),tris,'triangles,',len(images),'maps',flush=True)
    assert tris==expected, (filename,tris,expected)
    if path.suffix in ['.obj','.glb','.gltf','.fbx','.usdz']:
        assert all(o.data.uv_layers for o in meshes)
        if filename!='Oak.obj':
            assert len(images)>=2 and all(o.data.materials for o in meshes),filename
print('TREEGEN PASS Blender formats')
