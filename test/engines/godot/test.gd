extends SceneTree

func _initialize():
	run.call_deferred()

func check(value: bool, message: String):
	if not value:
		push_error(message)
		quit(1)
		assert(value,message)

func run():
	if "--bridge" in OS.get_cmdline_user_args():
		var bridge := preload("res://addons/treegen/bridge.gd").new()
		root.add_child(bridge)
		var state = await bridge.call_studio("treegen_state")
		check(state.model.species=="English Oak","Studio state")
		var data = await bridge.call_studio("treegen_pack")
		check(data.decode_u32(0)==0x31454754,"Studio pack")
		print("PASS Godot bridge ",data.size())
	var packed = load("res://Oak.treegen")
	check(packed is PackedScene,"Cannot open Oak.treegen")
	var tree = packed.instantiate()
	root.add_child(tree)
	check(tree.get_node("Collision").get_child_count()==22,"Capsules")
	for i in 3:
		var tris := 0
		for part in tree.get_child(i).get_children():
			var data: Array = part.mesh.surface_get_arrays(0)
			tris += data[Mesh.ARRAY_INDEX].size()/3
			check(data[Mesh.ARRAY_TANGENT].size()==4*data[Mesh.ARRAY_VERTEX].size(),"Tangents")
			if part.name=="leaf":
				check(data[Mesh.ARRAY_CUSTOM0].has(255),"Missing flutter weights")
			var material = part.mesh.surface_get_material(0)
			check(material.get_shader_parameter("albedo_map").get_width()==128,"Albedo")
			check(is_equal_approx(material.get_shader_parameter("underside").w,.15),"Underside")
		check(tris==[11496,6166,3700][i],"Triangle count")
	var camera := Camera3D.new()
	camera.set_orthogonal(12.,.05,500.)
	camera.position=Vector3(0,4.7,16)
	var sky := Environment.new()
	sky.background_mode=Environment.BG_COLOR
	sky.background_color=Color("#9cc7ed")
	sky.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	sky.reflected_light_source=Environment.REFLECTION_SOURCE_DISABLED
	sky.ambient_light_color=Color("#f2e9df")
	sky.ambient_light_energy=.50
	camera.environment=sky
	root.add_child(camera)
	var light := DirectionalLight3D.new()
	root.add_child(light)
	light.look_at_from_position(Vector3.ZERO,Vector3(6,-10,-5))
	light.light_color=Color("#fff3d7")
	light.light_energy=3.55/PI
	var area:=Area3D.new()
	root.add_child(area)
	tree.wind_area=area
	area.rotation.y=-PI/2
	area.wind_force_magnitude=0
	await process_frame
	await process_frame
	check(tree.current==0,"Near level")
	check(tree.last_flow.length()<.01,"Calm")
	var render := DisplayServer.get_name()!="headless"
	var still: Image
	if render:
		await RenderingServer.frame_post_draw
		still=root.get_texture().get_image()
		still.save_png("user://treegen-still.png")
	area.wind_force_magnitude=2
	await process_frame
	await process_frame
	check(tree.last_flow.x>1.99,"Wind direction")
	if render:
		await RenderingServer.frame_post_draw
		var gust:=root.get_texture().get_image()
		gust.save_png("user://treegen-gust.png")
		var green := 0
		var difference := 0
		for y in range(0,still.get_height(),3):
			for x in range(0,still.get_width(),3):
				var p := still.get_pixel(x,y)
				if p.g > p.r+.01 and p.g > p.b+.03: green += 1
				if absf(p.r-gust.get_pixel(x,y).r)>.04: difference += 1
		print("Green samples ", green, ", changed ", difference)
		check(green>100 and difference>100 and difference<still.get_width()*still.get_height()/18,"Wind render incorrect")
	camera.set_perspective(50.,.05,500.)
	camera.position.z=300
	await process_frame
	await process_frame
	check(tree.current==2,"Far level")
	print("TREEGEN PASS Godot. Rendered ", render, " at ", OS.get_user_data_dir())
	quit()
