//! File yang ditanam di binary: modul JavaScript (dengan nama "three" seperti di browser),
//! aset, dan op untuk membaca keduanya dari JavaScript.
use deno_core::{
    op2, ModuleLoadOptions, ModuleLoadReferrer, ModuleLoadResponse, ModuleLoader, ModuleResolveResponse,
    ModuleSpecifier, ResolutionKind, StaticModuleLoader,
};
use deno_error::JsErrorBox;

macro_rules! tanam_modul {
    ($($nama:literal),+) => {
        [$((url($nama)?, include_str!(concat!("../js/", $nama)))),+]
    };
}

fn url(nama: &str) -> Result<ModuleSpecifier, String> {
    ModuleSpecifier::parse(&format!("file:///kilat/{nama}")).map_err(|e| e.to_string())
}

pub fn utama() -> Result<ModuleSpecifier, String> {
    url("game.js")
}

pub struct Modul(StaticModuleLoader);

impl Modul {
    pub fn new() -> Result<Self, String> {
        Ok(Self(StaticModuleLoader::new(tanam_modul!(
            "game.js",
            "gabung.js",
            "vendor/three.webgpu.js",
            "vendor/three.core.js",
            "vendor/three.tsl.js",
            "vendor/addons/loaders/GLTFLoader.js",
            "vendor/addons/utils/BufferGeometryUtils.js",
            "vendor/addons/utils/SkeletonUtils.js",
            "vendor/addons/tsl/display/FXAANode.js"
        ))))
    }
}

impl ModuleLoader for Modul {
    fn resolve(&self, specifier: &str, referrer: &str, kind: ResolutionKind) -> ModuleResolveResponse {
        // pengganti importmap
        let specifier = match specifier {
            "three" | "three/webgpu" => "file:///kilat/vendor/three.webgpu.js".into(),
            "three/tsl" => "file:///kilat/vendor/three.tsl.js".into(),
            s => match s.strip_prefix("three/addons/") {
                Some(sisa) => format!("file:///kilat/vendor/addons/{sisa}"),
                None => s.into(),
            },
        };
        self.0.resolve(&specifier, referrer, kind)
    }

    fn load(
        &self,
        specifier: &ModuleSpecifier,
        referrer: Option<&ModuleLoadReferrer>,
        options: ModuleLoadOptions,
    ) -> ModuleLoadResponse {
        self.0.load(specifier, referrer, options)
    }
}

#[op2]
#[buffer]
fn op_kilat_aset(#[string] nama: String) -> Result<Vec<u8>, JsErrorBox> {
    match nama.as_str() {
        "karakter.glb" => Ok(include_bytes!("../aset/karakter.glb").to_vec()),
        "karakter-ringan.glb" => Ok(include_bytes!("../aset/karakter-ringan.glb").to_vec()),
        _ => Err(JsErrorBox::generic(format!("aset tidak ada: {nama}"))),
    }
}

/// PNG/JPEG menjadi: lebar (u32), tinggi (u32), lalu piksel RGBA
#[op2]
#[buffer]
fn op_kilat_gambar(#[buffer] data: &[u8]) -> Result<Vec<u8>, JsErrorBox> {
    let gambar = image::load_from_memory(data).map_err(|e| JsErrorBox::generic(e.to_string()))?.to_rgba8();
    let mut hasil = Vec::with_capacity(8 + gambar.len());
    hasil.extend_from_slice(&gambar.width().to_le_bytes());
    hasil.extend_from_slice(&gambar.height().to_le_bytes());
    hasil.extend_from_slice(&gambar);
    Ok(hasil)
}

/// Jam milidetik beresolusi tinggi untuk mengukur waktu kerja CPU
#[op2(fast)]
fn op_kilat_waktu() -> f64 {
    static AWAL: std::sync::OnceLock<std::time::Instant> = std::sync::OnceLock::new();
    AWAL.get_or_init(std::time::Instant::now).elapsed().as_secs_f64() * 1000.0
}

/// Tulis log ke folder Download. Satu file per kali app dibuka, ditimpa tiap ada hasil baru.
#[op2]
#[string]
fn op_kilat_simpan(#[string] isi: String) -> Result<String, JsErrorBox> {
    static NAMA: std::sync::OnceLock<String> = std::sync::OnceLock::new();
    let nama = NAMA.get_or_init(|| {
        let detik = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs());
        format!("kilat3d-log-{detik}.txt")
    });
    #[cfg(target_os = "android")]
    let folder = std::path::PathBuf::from("/storage/emulated/0/Download");
    #[cfg(not(target_os = "android"))]
    let folder = std::env::var_os("HOME").map_or_else(|| ".".into(), |h| std::path::PathBuf::from(h).join("Downloads"));
    let jalur = folder.join(nama);
    std::fs::create_dir_all(&folder)
        .and_then(|()| std::fs::write(&jalur, isi))
        .map_err(|e| JsErrorBox::generic(format!("{}: {e}", jalur.display())))?;
    Ok(jalur.display().to_string())
}

deno_core::extension!(kilat, ops = [op_kilat_aset, op_kilat_gambar, op_kilat_waktu, op_kilat_simpan]);

pub fn ekstensi() -> deno_core::Extension {
    kilat::init()
}
