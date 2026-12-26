#[cfg(test)]
use deno_core::PollEventLoopOptions;
use deno_core::{Extension, ExtensionFileSource, ExtensionFileSourceCode, JsRuntime, ModuleLoader, RuntimeOptions};
use std::{rc::Rc, sync::Arc};

include!(concat!(env!("OUT_DIR"), "/sumber_js.rs"));

/// Ganti "baca file ini dari disk" dengan isi file yang sudah ditanam di binary
#[allow(deprecated)]
fn tanam(mut ext: Extension) -> Extension {
    for list in [&mut ext.js_files, &mut ext.esm_files, &mut ext.lazy_loaded_esm_files, &mut ext.lazy_loaded_js_files] {
        for file in list.to_mut() {
            if let ExtensionFileSourceCode::LoadedFromFsDuringSnapshot(path) = file.code {
                let (_, code) = SUMBER_JS
                    .iter()
                    .find(|(key, _)| path.ends_with(key))
                    .unwrap_or_else(|| panic!("JS belum ditanam: {path}"));
                *file = ExtensionFileSource::new_computed(file.specifier, Arc::from(*code));
            }
        }
    }
    ext
}

/// JsRuntime dengan WebGPU terpasang
pub fn runtime(module_loader: Option<Rc<dyn ModuleLoader>>, tambahan: Vec<Extension>) -> JsRuntime {
    JsRuntime::new(RuntimeOptions {
        module_loader,
        extensions: [
            deno_webidl::deno_webidl::init(),
            deno_web::deno_web::init(Arc::new(deno_web::BlobStore::default()), None, false, Default::default()),
            deno_webgpu::deno_webgpu::init(),
        ]
        .map(tanam)
        .into_iter()
        .chain(tambahan)
        .collect(),
        ..Default::default()
    })
}

/// Uji beban V8 dan uji WebGPU dari JavaScript (deno_webgpu), hasilnya teks untuk layar
#[cfg(test)]
pub fn report(main_js: &str) -> Result<String, String> {
    let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().map_err(|e| e.to_string())?;
    rt.block_on(async {
        let mut js = runtime(None, vec![]);
        js.execute_script("main.js", main_js.to_string()).map_err(|e| e.to_string())?;
        let bench = eval(&mut js, "bench().toFixed(2)")?;
        js.execute_script("probe.js", include_str!("../js/probe.js")).map_err(|e| e.to_string())?;
        js.run_event_loop(PollEventLoopOptions::default()).await.map_err(|e| e.to_string())?;
        let webgpu = eval(&mut js, "String(globalThis.result)")?;
        Ok(format!("BENCH V8: {bench} ms/frame\nWEBGPU JS: {webgpu}"))
    })
}

pub fn eval(js: &mut JsRuntime, code: impl Into<String>) -> Result<String, String> {
    let value = js.execute_script("eval.js", code.into()).map_err(|e| e.to_string())?;
    deno_core::scope!(scope, js);
    let local = deno_core::v8::Local::new(scope, value);
    Ok(local.to_rust_string_lossy(scope))
}

#[cfg(test)]
mod tests {
    #[test]
    fn webgpu_dari_js() {
        let text = super::report(include_str!("../js/main.js")).unwrap();
        println!("{text}");
        assert!(text.contains("255,0,0,255"));
    }
}
