shader_type spatial;
render_mode cull_disabled, depth_prepass_alpha;

uniform sampler2D albedo_map : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_map : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D orm_map : filter_linear_mipmap_anisotropic;
uniform bool leaf;
uniform float opacity = 1.0;
uniform vec4 underside;
uniform float transmission = 1.0;
uniform vec4 motion;
uniform float tree_height;
instance uniform vec2 flow;

void vertex() {
	vec3 world = (MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
	float t = TIME*motion.y;
	float gust = sin(t*1.72+dot(world.xz,vec2(.35,.22)));
	float h = clamp(VERTEX.y/tree_height,0.,1.);
	float sway = h*h*min(1.,tree_height*.55)*(.084+.112*gust+.047*sin(t*2.45+world.y));
	float phase = CUSTOM0.y*6.283185+dot(MODEL_MATRIX[3].xz,vec2(.21,.33));
	float a = t*(motion.w>0. ? motion.w*6.283185 : 8.+CUSTOM0.z*7.)+phase;
	float tip = CUSTOM0.x*CUSTOM0.x*CUSTOM0.w*motion.z*(.055+.13*CUSTOM0.z)*(.78+.27*gust);
	vec3 dir = vec3(flow.x,0.,flow.y)/max(.001,length(flow));
	vec3 delta = dir*sway + tip*(MODEL_NORMAL_MATRIX*NORMAL*(sin(a)+.34*sin(a*1.71+phase))+
		(dir+vec3(0.,.35,0.))*.48*cos(a));
	VERTEX += inverse(mat3(MODEL_MATRIX))*delta*motion.x*min(2.,length(flow));
}

void fragment() {
	vec4 base = texture(albedo_map, UV);
	vec3 orm = texture(orm_map, UV).rgb;
	if (leaf && !FRONT_FACING) {
		float luminance = dot(base.rgb,vec3(.2126,.7152,.0722));
		base.rgb = mix(base.rgb,underside.rgb*sqrt(luminance),underside.w);
	}
	ALBEDO = base.rgb*COLOR.rgb;
	if (leaf && base.a<.43) discard;
	if (leaf && opacity<1. && fract(52.982*fract(dot(floor(FRAGCOORD.xy),vec2(.06711,.005838))))>=opacity) discard;
	if (!FRONT_FACING) NORMAL = -NORMAL;
	NORMAL_MAP = texture(normal_map,UV).rgb;
	AO = orm.r;
	ROUGHNESS = orm.g;
	METALLIC = orm.b;
	BACKLIGHT = leaf ? ALBEDO*.25*transmission : vec3(0.);
}
