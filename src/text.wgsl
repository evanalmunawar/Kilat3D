@vertex
fn vs(@location(0) p: vec2<f32>) -> @builtin(position) vec4<f32> { return vec4(p, 0.0, 1.0); }

@fragment
fn fs() -> @location(0) vec4<f32> { return vec4(1.0); }
