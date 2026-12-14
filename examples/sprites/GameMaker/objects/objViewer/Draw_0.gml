if (keyboard_check_pressed(vk_space)) use_import = !use_import;
var n = floor((get_timer() - start_time) * fps_target / 1000000) mod frame_count;
var current = use_import ? Sprite1 : strip;
draw_clear(make_colour_rgb(210,225,221));
draw_sprite(strip, 0, 215, 282);
draw_sprite(current, n, 587, 282);
draw_set_colour(make_colour_rgb(35,61,51));
draw_set_halign(fa_center);
draw_text(380,22,"River Red Gum   /   256 x 256   /   Origin 149, 213");
draw_text(194,325,"Still   /   Frame 1");
draw_text(566,325,"Wind   /   8 fps   /   " + string(n+1) + " of " + string(frame_count));
draw_text(380,366,(use_import ? "IDE sprite" : "PNG strip") + "     [Space] Switch source");
draw_set_halign(fa_left);
seen |= 1 << n;
if (n == 0 && last_frame == 15 && seen == 65535 && !saved_result) {
  saved_result = true;
  show_debug_message("TreeGen all sixteen frames + wrap");
}
last_frame = n;
