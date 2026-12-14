window_set_caption("TreeGen - River Red Gum - GameMaker");
strip = sprite_add("river_red_gum_42_strip16.png", 16, false, false, 149, 213);
if (strip < 0) { show_error("Sprite strip failed to load", true); exit; }
frame_count = sprite_get_number(strip);
fps_target = sprite_get_speed(Sprite1);
use_import = true;
if (sprite_get_number(Sprite1) != frame_count || sprite_get_width(Sprite1) != 256 || sprite_get_height(Sprite1) != 256 || sprite_get_xoffset(Sprite1) != 149 || sprite_get_yoffset(Sprite1) != 213 || fps_target != 8) {
    show_error("Imported sprite does not match the release metadata", true);
    exit;
}
show_debug_message("TreeGen IDE import 16 frames, 256x256, 8 fps, 149,213");
start_time = get_timer();
last_frame = -1; seen = 0; saved_result = false;
show_debug_message("TreeGen strip " + string(frame_count) + " frames " + string(sprite_get_width(strip)) + "x" + string(sprite_get_height(strip)));