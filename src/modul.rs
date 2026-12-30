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

pub fn url(nama: &str) -> Result<ModuleSpecifier, String> {
    ModuleSpecifier::parse(&format!("file:///kilat/{nama}")).map_err(|e| e.to_string())
}

pub fn utama() -> Result<ModuleSpecifier, String> {
    url("game.js")
}

pub struct Modul(StaticModuleLoader);

impl Modul {
    pub fn new() -> Result<Self, String> {
        Self::dengan_model("export default null;".into())
    }

    /// `model` dipasang sebagai ./model.js (dipakai perintah render)
    pub fn dengan_model(model: String) -> Result<Self, String> {
        let tanam = tanam_modul!(
            "game.js",
            "gabung.js",
            "vendor/three.webgpu.js",
            "vendor/three.core.js",
            "vendor/three.tsl.js",
            "vendor/addons/loaders/GLTFLoader.js",
            "vendor/addons/utils/BufferGeometryUtils.js",
            "vendor/addons/utils/SkeletonUtils.js",
            "vendor/addons/tsl/display/FXAANode.js",
            "bentuk.js",
            "manusia.js",
            "manusia-nyata.js",
            "kenyal.js",
            "render.js"
        );
        let model = (url("model.js")?, deno_core::FastString::from(model));
        let semua = tanam.into_iter().map(|(u, k)| (u, deno_core::FastString::from_static(k))).chain([model]);
        Ok(Self(StaticModuleLoader::new(semua)))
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
        "manusia.bin" => Ok(include_bytes!("../aset/manusia.bin").to_vec()),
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

#[cfg(not(target_os = "android"))]
#[op2(fast)]
fn op_kilat_png(
    #[string] jalur: &str,
    #[buffer] piksel: &[u8],
    lebar: u32,
    tinggi: u32,
    #[string] label: &str,
) -> Result<(), JsErrorBox> {
    let label: Vec<(u32, u32, String)> =
        deno_core::serde_json::from_str(label).map_err(|e| JsErrorBox::generic(e.to_string()))?;
    crate::render::tulis_png(jalur, piksel.to_vec(), lebar, tinggi, &label).map_err(JsErrorBox::generic)
}

#[cfg(target_os = "android")]
#[op2(fast)]
fn op_kilat_png(#[string] _j: &str, #[buffer] _p: &[u8], _l: u32, _t: u32, #[string] _b: &str) -> Result<(), JsErrorBox> {
    Err(JsErrorBox::generic("render ke PNG hanya di PC"))
}

deno_core::extension!(kilat, ops = [op_kilat_png, op_kilat_aset, op_kilat_gambar, op_kilat_waktu, op_kilat_simpan]);

pub fn ekstensi() -> deno_core::Extension {
    kilat::init()
}
