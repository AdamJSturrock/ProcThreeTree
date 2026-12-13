@tool
extends EditorImportPlugin

const SHADER := preload("foliage.gdshader")
const DRIVER := preload("tree.gd")

func _get_importer_name(): return "treegen.scene"
func _get_visible_name(): return "TreeGen Studio"
func _get_recognized_extensions(): return ["treegen"]
func _get_save_extension(): return "scn"
func _get_resource_type(): return "PackedScene"
func _get_preset_count(): return 1
func _get_preset_name(_preset): return "Default"
func _get_import_options(_path, _preset): return []
func _get_option_visibility(_path, _option, _options): return true
func _get_import_order(): return 0
func _get_priority(): return 1.0

func _import(path, save_path, _options, _platform_variants, _gen_files):
	var tree := read_tree(path)
	if tree == null: return ERR_FILE_CORRUPT
	var scene := PackedScene.new()
	var result := scene.pack(tree)
	tree.free()
	if result != OK: return result
	return ResourceSaver.save(scene,save_path+".scn",ResourceSaver.FLAG_COMPRESS)

func _mesh(f: FileAccess, n: int, count: int) -> ArrayMesh:
	if n < 3 or n > 4000000 or count < 3 or count > 18000000 or count%3 != 0: return null
	if f.get_length()-f.get_position() < 48*n+4*count: return null
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = f.get_buffer(12*n).to_vector3_array()
	arrays[Mesh.ARRAY_NORMAL] = f.get_buffer(12*n).to_vector3_array()
	var colors := f.get_buffer(12*n).to_vector3_array()
	var tint := PackedColorArray()
	tint.resize(n)
	for j in n:
		tint[j] = Color(colors[j].x,colors[j].y,colors[j].z)
	arrays[Mesh.ARRAY_COLOR] = tint
	arrays[Mesh.ARRAY_TEX_UV] = f.get_buffer(8*n).to_vector2_array()
	var wind := f.get_buffer(4*n)
	var faces := f.get_buffer(4*count).to_int32_array()
	for j in range(0, count, 3):
		if mini(faces[j],mini(faces[j+1],faces[j+2])) < 0 or maxi(faces[j],maxi(faces[j+1],faces[j+2])) >= n: return null
		var v := faces[j+1]
		faces[j+1] = faces[j+2]
		faces[j+2] = v
	arrays[Mesh.ARRAY_INDEX] = faces
	var st := SurfaceTool.new()
	st.create_from_arrays(arrays, Mesh.PRIMITIVE_TRIANGLES)
	st.generate_tangents()
	arrays[Mesh.ARRAY_TANGENT] = st.commit_to_arrays()[Mesh.ARRAY_TANGENT]
	arrays[Mesh.ARRAY_CUSTOM0] = wind
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},Mesh.ARRAY_CUSTOM_RGBA8_UNORM << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
	return mesh

func _point(a: Array) -> Vector3:
	return Vector3(a[0],a[1],a[2])

func read_tree(path: String) -> Node3D:
	var f := FileAccess.open(path, FileAccess.READ)
	if not f or f.get_32()!=0x31454754: return null
	var size := f.get_32()
	if size>1048576 or size<2: return null
	var h = JSON.parse_string(f.get_buffer(size).get_string_from_utf8())
	if not h is Dictionary or not h.has_all(["levels","wind","materials","capsules","height","recipe"]): return null
	if h.levels.is_empty() or h.levels.size()>6 or h.materials.size()>2 or h.capsules.size()>64: return null
	var w: Dictionary = h.wind
	var mats := {}
	for m in h.materials:
		var mat := ShaderMaterial.new()
		mat.shader = SHADER
		mat.resource_name = m.name
		if m.maps.size()!=3: return null
		for j in 3:
			var width := int(m.maps[j].width)
			var height := int(m.maps[j].height)
			if width<=0 or height<=0 or width>4096 or height>4096: return null
			var pixels := f.get_buffer(width*height*4)
			if pixels.size()!=width*height*4: return null
			var image := Image.create_from_data(width,height,false,Image.FORMAT_RGBA8,pixels)
			image.generate_mipmaps(j==1)
			mat.set_shader_parameter(["albedo_map","normal_map","orm_map"][j],ImageTexture.create_from_image(image))
		mat.set_shader_parameter("leaf",m.name=="leaf")
		mat.set_shader_parameter("opacity",m.opacity)
		var under := Color.from_string(h.recipe.get("underside", "#ffffff"),Color.WHITE).srgb_to_linear()
		mat.set_shader_parameter("underside",Vector4(under.r,under.g,under.b,h.recipe.get("undersideMix",0.)))
		mat.set_shader_parameter("transmission",h.recipe.get("transmission",1.))
		mat.set_shader_parameter("tree_height",h.height)
		mat.set_shader_parameter("motion",Vector4(0. if w.rigid else w.strength,w.speed,w.flutter,w.flutterHz))
		mats[m.name] = mat
	var root := DRIVER.new()
	root.name = "TreeGen"
	root.set_meta("recipe", h.recipe)
	root.tree_height = h.height
	root.studio_wind = Vector2.from_angle(deg_to_rad(w.direction))
	var cutoffs := PackedFloat32Array()
	for i in h.levels.size():
		var level: Dictionary = h.levels[i]
		if i>0: cutoffs.append(level.below)
		var group := Node3D.new()
		group.name = "LOD%d" % i
		group.visible = i==0
		root.add_child(group)
		group.owner = root
		for part in level.parts:
			var mesh := _mesh(f,int(part.n),int(part.i))
			if not mesh or not mats.has(part.name):
				root.free()
				return null
			var inst := MeshInstance3D.new()
			inst.mesh = mesh
			inst.name = part.name
			inst.extra_cull_margin = .65
			inst.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
			mesh.surface_set_material(0,mats[part.name])
			group.add_child(inst)
			inst.owner = root
	root.thresholds = cutoffs
	if not h.capsules.is_empty():
		var body := StaticBody3D.new()
		body.name = "Collision"
		root.add_child(body)
		body.owner = root
		for c in h.capsules:
			var a := _point(c.start)
			var b := _point(c.end)
			var node := CollisionShape3D.new()
			var shape := CapsuleShape3D.new()
			shape.radius = c.radius
			shape.height = a.distance_to(b)+2*c.radius
			node.position = (a+b)*.5
			node.quaternion = Quaternion(Vector3.UP,(b-a).normalized())
			node.shape = shape
			body.add_child(node)
			node.owner = root
	if f.get_position()!=f.get_length():
		root.free()
		return null
	return root
