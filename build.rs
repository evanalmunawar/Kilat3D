// V8 memanggil __clear_cache, yang ada di runtime clang milik NDK, bukan di pustaka sistem Android.
// Tanpa ini APK-nya berhasil dibuat tapi langsung force close.
use std::{env, fs, path::PathBuf};

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-env-changed=ANDROID_NDK_ROOT");
    if env::var("CARGO_CFG_TARGET_OS").unwrap() != "android" || env::var_os("CARGO_FEATURE_V8").is_none() {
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
