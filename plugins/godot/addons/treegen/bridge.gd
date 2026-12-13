@tool
extends Node

const ADDRESS := "http://127.0.0.1:47831/godot"

func call_studio(method: String, args := {}):
	var http := HTTPRequest.new()
	add_child(http)
	http.timeout = 65
	http.max_redirects = 0
	var payload := JSON.stringify({"name": method, "args": args})
	var error := http.request(ADDRESS+"/call", ["X-TreeGen: 1","Content-Type: application/json"], HTTPClient.METHOD_POST, payload)
	if error != OK:
		http.queue_free()
		return null
	var response: Array = await http.request_completed
	http.queue_free()
	if response[0] != HTTPRequest.RESULT_SUCCESS or response[1] != 200:
		push_error("Open TreeGen Studio via npm run bridge. " + response[3].get_string_from_utf8())
		return null
	if method in ["treegen_pack","treegen_nanite"]:
		return response[3]
	return JSON.parse_string(response[3].get_string_from_utf8())
