@tool
extends EditorPlugin

var bridge: Node
var importer := preload("import.gd").new()

func _enter_tree():
	bridge = preload("bridge.gd").new()
	add_child(bridge)
	add_import_plugin(importer)
	add_tool_menu_item("Open TreeGen Studio", func(): OS.shell_open(bridge.ADDRESS))
	add_tool_menu_item("Import from TreeGen Studio", import_current)

func _exit_tree():
	remove_tool_menu_item("Open TreeGen Studio")
	remove_tool_menu_item("Import from TreeGen Studio")
	remove_import_plugin(importer)
	bridge.queue_free()

func call_studio(method: String, args := {}):
	return await bridge.call_studio(method, args)

func import_current():
	var bytes = await call_studio("treegen_pack")
	if bytes == null:
		return
	var path := "res://Tree.treegen"
	var i := 1
	while FileAccess.file_exists(path):
		path = "res://Tree%d.treegen" % i
		i += 1
	var file := FileAccess.open(path, FileAccess.WRITE)
	if not file:
		push_error("Cannot write " + path)
		return
	file.store_buffer(bytes)
	file.close()
	EditorInterface.get_resource_filesystem().scan()
