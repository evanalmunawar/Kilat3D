/// Menjalankan bench() dari main.js di V8, untuk dibandingkan dengan QuickJS
pub fn bench(src: &str) -> Option<f64> {
    static INIT: std::sync::Once = std::sync::Once::new();
    INIT.call_once(|| {
        v8::V8::initialize_platform(v8::new_default_platform(0, false).make_shared());
        v8::V8::initialize();
    });
    let isolate = &mut v8::Isolate::new(Default::default());
    v8::scope!(let scope, isolate);
    let context = v8::Context::new(scope, Default::default());
    let scope = &mut v8::ContextScope::new(scope, context);
    let code = v8::String::new(scope, &format!("{src}\nbench()"))?;
    v8::Script::compile(scope, code, None)?.run(scope)?.number_value(scope)
}

#[cfg(test)]
mod tests {
    #[test]
    fn bench_jalan() {
        let ms = super::bench(include_str!("../js/main.js")).unwrap();
        println!("bench V8: {ms:.2} ms/frame");
    }
}
