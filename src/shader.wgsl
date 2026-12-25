@group(0) @binding(0) var<uniform> u: vec4<f32>; // x = sudut, y = aspek

struct Out { @builtin(position) pos: vec4<f32>, @location(0) color: vec3<f32> };

@vertex
fn vs(@builtin(vertex_index) i: u32) -> Out {
    let a = u.x + f32(i) * 2.0943951;
    var color = array<vec3<f32>, 3>(vec3(1.0, 0.3, 0.3), vec3(0.3, 1.0, 0.4), vec3(0.3, 0.5, 1.0));
    return Out(vec4(0.6 * cos(a) / max(u.y, 1.0), 0.6 * sin(a) * min(u.y, 1.0), 0.0, 1.0), color[i]);
}

@fragment
fn fs(in: Out) -> @location(0) vec4<f32> { return vec4(in.color, 1.0); }
