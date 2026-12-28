//! Perintah `render`: jalankan js/render.js tanpa jendela, lalu tulis PNG dan laporan.
use crate::{
    modul::{self, Modul},
    teks,
    webgpu::{eval, runtime},
};
use deno_core::PollEventLoopOptions;
use std::rc::Rc;

const BANTUAN: &str = "pakai: kilat3d-desktop render model.js [--dari x,y,z] [--lihat x,y,z] [--fov 35]
       [--detail 0.01] [--ukuran 512] [--keluar hasil.png]";

/// Teks JSON dari argumen baris perintah, berikut jalur file model
fn baca(argumen: &[String]) -> Result<(String, String), String> {
    let mut model = None;
    let (mut dari, mut lihat) = ("null".to_string(), "null".to_string());
    let (mut fov, mut detail, mut ukuran) = (35.0_f64, "undefined".to_string(), 512_u32);
    let mut keluar = None;
    let mut i = argumen.iter();
    while let Some(a) = i.next() {
        let mut nilai = || i.next().ok_or(format!("{a} butuh nilai"));
        let vektor = |v: &str| -> Result<String, String> {
            let n: Vec<f64> = v.split(',').filter_map(|x| x.trim().parse().ok()).collect();
            if n.len() == 3 { Ok(format!("{n:?}")) } else { Err(format!("{v}: harus x,y,z")) }
        };
        let angka = |v: &str| v.parse::<f64>().map_err(|_| format!("{v}: bukan angka"));
        match a.as_str() {
            "--dari" => dari = vektor(nilai()?)?,
            "--lihat" => lihat = vektor(nilai()?)?,
            "--fov" => fov = angka(nilai()?)?,
            "--detail" => detail = angka(nilai()?)?.to_string(),
            // kelipatan 64 supaya baris piksel dari GPU tidak diberi ganjalan
            "--ukuran" => ukuran = (angka(nilai()?)? as u32).clamp(128, 2048) / 64 * 64,
            "--keluar" => keluar = Some(nilai()?.clone()),
            _ if a.starts_with("--") => return Err(format!("pilihan tidak dikenal: {a}")),
            _ => model = Some(a.clone()),
        }
    }
    let model = model.ok_or(BANTUAN)?;
    let keluar = keluar.unwrap_or_else(|| std::path::Path::new(&model).with_extension("png").display().to_string());
    let json = format!(
        "{{dari: {dari}, lihat: {lihat} ?? undefined, fov: {fov}, detail: {detail}, ukuran: {ukuran}, keluar: {keluar:?}}}"
    );
    Ok((model, json))
}

pub fn jalankan(argumen: &[String]) -> Result<String, String> {
    let (model, json) = baca(argumen)?;
    let sumber = std::fs::read_to_string(&model).map_err(|e| format!("{model}: {e}"))?;
    let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().map_err(|e| e.to_string())?;
    let _guard = rt.enter();
    let mut js = runtime(Some(Rc::new(Modul::dengan_model(sumber)?)), vec![modul::ekstensi()]);
    let jalan = |js: &mut deno_core::JsRuntime, nama: &'static str, kode: String| {
        js.execute_script(nama, kode).map(drop).map_err(|e| e.to_string())
    };
    jalan(&mut js, "shader.js", format!("globalThis.SHADER_TEKS = {:?};", include_str!("text.wgsl")))?;
    jalan(&mut js, "layar.js", include_str!("../js/layar.js").to_string())?;
    rt.block_on(js.run_event_loop(PollEventLoopOptions::default())).map_err(|e| e.to_string())?;
    jalan(&mut js, "argumen.js", format!("kilat.argumen = {json};"))?;
    rt.block_on(async {
        let utama = modul::url("render.js")?;
        let id = js.load_main_es_module(&utama).await.map_err(|e| e.to_string())?;
        let hasil = js.mod_evaluate(id);
        js.run_event_loop(PollEventLoopOptions::default()).await.map_err(|e| e.to_string())?;
        hasil.await.map_err(|e| e.to_string())
    })?;
    let error = eval(&mut js, "kilat.error")?;
    if !error.is_empty() {
        return Err(error);
    }
    eval(&mut js, "kilat.laporan")
}

/// Gambar label ke piksel RGBA lalu simpan sebagai PNG
pub fn tulis_png(jalur: &str, mut piksel: Vec<u8>, lebar: u32, tinggi: u32, label: &[(u32, u32, String)]) -> Result<(), String> {
    for (x0, y0, isi) in label {
        for (x, y) in teks::piksel(isi, 2) {
            let (x, y) = (x0 + x, y0 + y);
            if x < lebar && y < tinggi {
                let i = ((y * lebar + x) * 4) as usize;
                if let Some(p) = piksel.get_mut(i..i + 4) {
                    p.copy_from_slice(&[255, 255, 255, 255]);
                }
            }
        }
    }
    image::save_buffer(jalur, &piksel, lebar, tinggi, image::ExtendedColorType::Rgba8).map_err(|e| format!("{jalur}: {e}"))
}
