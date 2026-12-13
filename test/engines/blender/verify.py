import sys
from pathlib import Path
import bpy
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[3]/'plugins/blender'))
import treegen
treegen.register()
folder=Path(sys.argv[sys.argv.index('--')+1])
for source in (folder/'Oak.ptt',folder/'Oak.treegen'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tree=treegen.grow(source.read_bytes())
    assert len(tree.children)==(2 if source.suffix=='.ptt' else 6)
    assert all(m.data.uv_layers and m.data.has_custom_normals and 'Tree tint' in m.data.color_attributes for m in tree.children)
    if source.suffix=='.treegen':
        assert all('Tree wind' in m.data.attributes for m in tree.children)
    print('PASS', source.name)
if '--bridge' in sys.argv:
    assert treegen.call_studio('treegen_state')['model']['species']=='English Oak'
    assert len(treegen.grow(treegen.call_studio('treegen_pack')).children)==6
    print('PASS Blender bridge')
treegen.unregister()
bpy.ops.wm.open_mainfile(filepath=str((folder/'Oak.blend').resolve()),load_ui=False)
assert sum(bool(i.packed_file) for i in bpy.data.images)==6
assert len([o for o in bpy.context.scene.objects if o.type=='MESH'])==6
_,maps,_=treegen.read_tree((folder/'Oak.treegen').read_bytes())
for part,(textures,_) in maps.items():
    for name,data in zip(['albedo','normal','ORM'],textures):
        image=bpy.data.images[part+' '+name]
        assert image.colorspace_settings.name==('sRGB' if name=='albedo' else 'Non-Color')
        pixels=np.empty(data.size,np.float32)
        image.pixels.foreach_get(pixels)
        error=np.max(np.abs(pixels*255-data.ravel()))
        print(part,name,'max byte error',error)
        assert error<1
print('PASS reopened .blend with six packed maps')
