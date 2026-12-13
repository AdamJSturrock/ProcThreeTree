extends Node3D

# Pairs share the same lens, pose, ground, light direction and native GLB.
const ASSETS = ["blue", "scots", "spruce"]
const LABELS = ["Blue Spruce 755", "Scots Pine 98", "Norway Spruce 2203"]
const STATIONS = ["whole", "eye", "detail"]
const MODES = ["stock", "d75", "d50", "d25", "h75", "h50", "h25", "a75", "a50", "a25"]
const TITLES = [
	"Original 100%", "GLB blend 75%", "GLB blend 50%", "GLB blend 25%",
	"Hash 75%", "Hash 50%", "Hash 25%", "Plain blend 75%", "Plain blend 50%", "Plain blend 25%"
]
const POLICIES = {
	"d": BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS,
	"h": BaseMaterial3D.TRANSPARENCY_ALPHA_HASH,
	"a": BaseMaterial3D.TRANSPARENCY_ALPHA,
}
var camera := Camera3D.new()
var sunlight := DirectionalLight3D.new()
var env := Environment.new()
var scale_guide := MeshInstance3D.new()
var last_blend := 2
var actor: Node3D
var hud := Label.new()
var surfaces: Array = []
var asset := 0
var shot := 2
var look := 2
var azimuth := 0.0
var zoom := 1.0
var height_offset := 0.0
var output := ""
var capturing := false

func _ready():
	capturing = OS.get_cmdline_user_args().has("--capture")
	print("DEVICE ", RenderingServer.get_video_adapter_name(), " / ", RenderingServer.get_current_rendering_method())
	var world := WorldEnvironment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = Sky.new()
	env.sky.sky_material = ProceduralSkyMaterial.new()
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_sky_contribution = 0.0
	env.ambient_light_color = Color("#e6f2ff")
	env.ambient_light_energy = 0.83
	world.environment = env
	add_child(world)
	add_child(sunlight)
	sunlight.light_energy = 1.0
	sunlight.shadow_enabled = true
	sunlight.directional_shadow_max_distance = 65.0
	sunlight.look_at(Vector3(0.72,-1.0,0.46), Vector3.UP)
	var ground := MeshInstance3D.new()
	ground.mesh = PlaneMesh.new()
	ground.mesh.size = Vector2(800,800)
	ground.material_override = solid(Color("#b5a57c"))
	add_child(ground)
	add_child(scale_guide)
	scale_guide.mesh = CapsuleMesh.new()
	scale_guide.mesh.radius = 0.225
	scale_guide.mesh.height = 1.8
	scale_guide.material_override = solid(Color("#fa751e"))
	add_child(camera)
	camera.current = true
	camera.fov = 52
	camera.near = 0.025
	camera.far = 500
	add_child(hud)
	hud.visible = not capturing
	if capturing:
		batch.call_deferred()
	else:
		hud.position = Vector2(20, 17)
		hud.add_theme_font_size_override("font_size",17)
		hud.add_theme_constant_override("outline_size",5)
		hud.add_theme_color_override("font_outline_color",Color("#192024"))
		open_asset()
		set_shot()
		apply_look()

func solid(colour: Color):
	var mat := StandardMaterial3D.new()
	mat.albedo_color = colour
	mat.roughness = 0.93
	return mat

func open_asset():
	surfaces.clear()
	if is_instance_valid(actor):
		actor.free()
	var packed = load("res://models/" + ASSETS[asset] + ".glb")
	if packed == null:
		push_error("Import the GLBs in Godot first.")
		get_tree().quit(2)
		return
	actor = packed.instantiate()
	add_child(actor)
	for mi in actor.find_children("*", "MeshInstance3D", true, false):
		for j in range(mi.mesh.get_surface_count()):
			var material = mi.get_active_material(j)
			if material and material.resource_name == "leaf":
				surfaces.append([mi, j, material])
	assert(not surfaces.is_empty(), "Expected a leaf material on the TreeGen GLB.")

func set_shot():
	var id: String = ASSETS[asset]
	var sizes: Dictionary = {"blue":[14.0,0.08],"spruce":[24.0,0.17],"scots":[15.0,0.43]}
	var h: float = sizes[id][0]
	var low: float = sizes[id][1]
	var centre := Vector3(0,h*0.5+height_offset,0)
	var delta := Vector3(0,0,h*1.33)
	camera.fov = 52.0
	if shot == 1:
		centre.y = maxf(2.3,h*low) + height_offset
		delta = Vector3(h*.11,1.62-centre.y+height_offset,h*.32)
	if shot == 2:
		camera.fov = 28.0
		centre.y = h*(.55+low*.38)+height_offset
		delta = Vector3(.32,.14,1).normalized()*h*.51
	camera.position = centre + delta.rotated(Vector3.UP,azimuth)*zoom
	camera.look_at(centre,Vector3.UP)
	scale_guide.position = Vector3(0.082*h,0.90,0.4)
	scale_guide.visible = shot != 2

func apply_look():
	if look != 0:
		last_blend = look
	for item in surfaces:
		var mat = null
		if look != 0:
			mat = item[2].duplicate()
			# In Godot 4.8 the GLB importer maps BLEND to alpha with a depth prepass.
			var mode: String = MODES[look]
			mat.transparency = POLICIES[mode.left(1)]
			var colour: Color = mat.albedo_color
			colour.a = float(mode.substr(1)) / 100.0
			mat.albedo_color = colour
		item[0].set_surface_override_material(item[1],mat)
	hud.text = LABELS[asset] + "    /    " + STATIONS[shot] + "    /    " + TITLES[look] + "\n1 Original   2–4 GLB   5–7 Hash   8/9/0 Plain   B Compare   ← → Model   V View   R Reset   H Hide"

func batch():
	output = OS.get_environment("CAPTURE_OUT")
	if output.is_empty():
		output = ProjectSettings.globalize_path("user://renders")
	DirAccess.make_dir_recursive_absolute(output)
	for id in subset("MODELS",ASSETS):
		asset = ASSETS.find(id)
		open_asset()
		for station in subset("VIEWS",STATIONS):
			shot = STATIONS.find(station)
			set_shot()
			for mode in subset("MODES",MODES):
				look = MODES.find(mode)
				apply_look()
				for frame in range(2):
					await RenderingServer.frame_post_draw
				var img := get_viewport().get_texture().get_image()
				var path = output.path_join(id + "_" + station + "_" + mode + ".png")
				var result = img.save_png(path)
				if result != OK:
					push_error("Could not save " + path)
					get_tree().quit(3)
					return
				print("SAVED ", path.get_file(), " ", img.get_size())
	get_tree().quit()

func subset(key, fallback):
	var value = OS.get_environment(key)
	if value.is_empty():
		return fallback
	return value.split(",")

func _unhandled_input(event):
	if capturing or not is_instance_valid(actor):
		return
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_B:
				look = last_blend if look == 0 else 0
			KEY_C:
				shot = 2
				reset_pose()
			KEY_RIGHT, KEY_LEFT:
				asset = posmod(asset + (1 if event.keycode==KEY_RIGHT else -1), ASSETS.size())
				open_asset()
				reset_pose()
			KEY_V:
				shot = (shot+1)%STATIONS.size()
				reset_pose()
			KEY_1, KEY_2, KEY_3, KEY_4, KEY_5, KEY_6, KEY_7, KEY_8, KEY_9:
				look = event.keycode - KEY_1
			KEY_0:
				look = 9
			KEY_SPACE:
				look = (look+1)%MODES.size()
			KEY_H:
				hud.visible = not hud.visible
			KEY_R:
				reset_pose()
			KEY_ESCAPE:
				get_tree().quit()
		apply_look()
	if event is InputEventMouseMotion and (event.button_mask & MOUSE_BUTTON_MASK_LEFT):
		azimuth -= event.relative.x*0.006
		height_offset += event.relative.y*zoom*0.006
	if event is InputEventMouseButton and event.pressed:
		if event.button_index == MOUSE_BUTTON_WHEEL_UP:
			zoom = maxf(zoom/1.1,0.15)
		if event.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			zoom = minf(zoom*1.1,4.0)
	set_shot()

func reset_pose():
	zoom = 1
	azimuth = 0
	height_offset = 0
