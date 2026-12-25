// V8 memanggil __clear_cache, yang ada di runtime clang milik NDK, bukan di pustaka sistem Android.
// Tanpa ini APK-nya berhasil dibuat tapi langsung force close.
use std::{env, fs, path::PathBuf};

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-env-changed=ANDROID_NDK_ROOT");
    if env::var_os("CARGO_FEATURE_V8").is_none() {
        return;
    }
    tanam_js();
    if env::var("CARGO_CFG_TARGET_OS").unwrap() != "android" {
        return;
    }
    let ndk = PathBuf::from(env::var("ANDROID_NDK_ROOT").expect("ANDROID_NDK_ROOT belum diisi"));
    let clang = ndk.join("toolchains/llvm/prebuilt/linux-x86_64/lib/clang");
    let dir = fs::read_dir(clang)
        .expect("folder clang NDK")
        .filter_map(|e| Some(e.ok()?.path().join("lib/linux")))
        .find(|p| p.join("libclang_rt.builtins-aarch64-android.a").exists())
        .expect("libclang_rt.builtins tidak ada di NDK");
    println!("cargo:rustc-link-search=native={}", dir.display());
    println!("cargo:rustc-link-lib=static=clang_rt.builtins-aarch64-android");
}

// deno_core hanya mencatat alamat file JavaScript extension di komputer build, yang tidak ada
// di HP. Isinya ditanam ke binary lewat tabel ini. Versi harus sama dengan Cargo.lock.
const EXTENSIONS: [&str; 3] = ["deno_webidl-0.262.0", "deno_web-0.293.0", "deno_webgpu-0.229.0"];

fn tanam_js() {
    let home = env::var_os("CARGO_HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(env::var_os("HOME").expect("HOME")).join(".cargo"));
    let registries: Vec<PathBuf> = fs::read_dir(home.join("registry/src"))
        .expect("registry cargo")
        .filter_map(|e| Some(e.ok()?.path()))
        .collect();
    let mut table = String::from("static SUMBER_JS: &[(&str, &str)] = &[\n");
    for name in EXTENSIONS {
        let dir = registries
            .iter()
            .map(|r| r.join(name))
            .find(|p| p.is_dir())
            .unwrap_or_else(|| panic!("sumber {name} tidak ditemukan"));
        for file in fs::read_dir(&dir).unwrap().map(|e| e.unwrap().path()) {
            if file.extension().is_some_and(|x| x == "js") {
                let key = format!("{name}/{}", file.file_name().unwrap().to_str().unwrap());
                table += &format!("    ({key:?}, include_str!({:?})),\n", file.to_str().unwrap());
            }
        }
    }
    table += "];\n";
    let out = PathBuf::from(env::var("OUT_DIR").unwrap()).join("sumber_js.rs");
    fs::write(out, table).unwrap();
}
