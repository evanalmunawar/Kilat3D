//! Menyambungkan surface jendela ke JavaScript. Surface dibuat di instance wgpu-core milik
//! deno_webgpu, lalu diberikan ke JavaScript sebagai GPUCanvasContext.
use crate::modul::{self, Modul};
use crate::webgpu::{eval, runtime};
use deno_core::{v8, JsRuntime, PollEventLoopOptions};
use deno_webgpu::canvas::{self, ContextData, Descriptor, GPUCanvasContext, SurfaceData};
use std::{cell::RefCell, rc::Rc, task::Poll};
use winit::raw_window_handle::{HasDisplayHandle, HasWindowHandle};
use winit::window::Window;

struct Sambungan {
    surface: Rc<RefCell<SurfaceData>>,
    context: v8::Global<v8::Value>,
}

pub struct Layar {
    // urutan penting: sambungan harus dibuang sebelum runtime-nya
    sambungan: Option<Sambungan>,
    js: JsRuntime,
    rt: tokio::runtime::Runtime,
    pub gpu: String,
    pub bench: String,
    /// ukuran jendela; ukuran surface = ukuran jendela x skala
    ukuran: (u32, u32),
    skala: f32,
}

impl Layar {
    pub fn new() -> Result<Self, String> {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().map_err(|e| e.to_string())?;
        let guard = rt.enter();
        let mut js = runtime(Some(Rc::new(Modul::new()?)), vec![modul::ekstensi()]);
        let main = include_str!("../js/main.js");
        js.execute_script("main.js", main.to_string()).map_err(|e| e.to_string())?;
        let bench = eval(&mut js, "bench().toFixed(2)")?;
        let shader = format!("globalThis.SHADER_TEKS = {:?};", include_str!("text.wgsl"));
        js.execute_script("shader.js", shader).map_err(|e| e.to_string())?;
        js.execute_script("layar.js", include_str!("../js/layar.js").to_string()).map_err(|e| e.to_string())?;
        rt.block_on(js.run_event_loop(PollEventLoopOptions::default())).map_err(|e| e.to_string())?;
        cek(&mut js)?;
        rt.block_on(muat_game(&mut js))?;
        cek(&mut js)?;
        let gpu = eval(&mut js, "kilat.gpu")?;
        drop(guard);
        Ok(Self { sambungan: None, js, rt, gpu, bench, ukuran: (1, 1), skala: 1.0 })
    }

    /// Buat surface untuk jendela ini dan berikan ke JavaScript.
    /// lepas() harus dipanggil sebelum jendelanya dihancurkan.
    pub fn sambung(&mut self, window: &Window) -> Result<(), String> {
        let _guard = self.rt.enter();
        let instance = self.js.op_state().borrow().borrow::<deno_webgpu::Instance>().clone();
        let display = window.display_handle().map_err(|e| e.to_string())?.as_raw();
        let handle = window.window_handle().map_err(|e| e.to_string())?.as_raw();
        // SAFETY: jendela tetap hidup sampai lepas() dipanggil
        let id = unsafe { instance.instance_create_surface(Some(display), handle, None) }
            .map_err(|e| format!("surface: {e}"))?;
        let size = window.inner_size();
        let surface = Rc::new(RefCell::new(SurfaceData {
            width: size.width.max(1),
            height: size.height.max(1),
            id,
            instance,
        }));
        let context = {
            deno_core::scope!(scope, &mut self.js);
            let canvas = v8::Object::new(scope);
            let canvas = v8::Global::new(scope, canvas);
            let options = v8::undefined(scope).into();
            let context = canvas::create(None, canvas, ContextData::Surface(surface.clone()), scope, options, "", "")
                .map_err(|e| e.to_string())?;
            let global = scope.get_current_context().global(scope);
            let key = v8::String::new(scope, "kilatContext").ok_or("string")?;
            let value = v8::Local::new(scope, &context);
            global.set(scope, key.into(), value);
            context
        };
        self.sambungan = Some(Sambungan { surface, context });
        eval(&mut self.js, "kilat.sambung(kilatContext); delete globalThis.kilatContext; ''")?;
        cek(&mut self.js)?;
        self.atur(size.width, size.height)
    }

    /// Konfigurasi surface dengan alpha mode otomatis. Dipanggil juga saat ukuran layar berubah.
    pub fn atur(&mut self, width: u32, height: u32) -> Result<(), String> {
        let Some(s) = &self.sambungan else { return Ok(()) };
        if width == 0 || height == 0 {
            return Ok(());
        }
        self.ukuran = (width, height);
        let width = ((width as f32 * self.skala) as u32).max(1);
        let height = ((height as f32 * self.skala) as u32).max(1);
        let _guard = self.rt.enter();
        {
            let mut surface = s.surface.borrow_mut();
            surface.width = width;
            surface.height = height;
        }
        deno_core::scope!(scope, &mut self.js);
        let value = v8::Local::new(scope, &s.context);
        let context = deno_core::cppgc::try_unwrap_cppgc_object::<GPUCanvasContext>(scope, value)
            .ok_or("bukan GPUCanvasContext")?;
        let configuration = context.configuration.borrow();
        let configuration = configuration.as_ref().ok_or("surface belum dikonfigurasi")?;
        let config = wgpu_types::SurfaceConfiguration {
            usage: wgpu_types::TextureUsages::RENDER_ATTACHMENT,
            format: configuration.format.clone().into(),
            width,
            height,
            present_mode: wgpu_types::PresentMode::Fifo,
            desired_maximum_frame_latency: 2,
            alpha_mode: wgpu_types::CompositeAlphaMode::Auto,
            view_formats: vec![],
        };
        let surface = s.surface.borrow();
        let device = &configuration.device;
        if let Some(e) = surface.instance.surface_configure(surface.id, device.id, &config) {
            return Err(format!("konfigurasi surface: {e}"));
        }
        context.current_texture.borrow_mut().take();
        context.texture_descriptor.replace(Some(Descriptor::Surface(config)));
        Ok(())
    }

    pub fn teks(&mut self, titik: &[f32]) -> Result<(), String> {
        let _guard = self.rt.enter();
        eval(&mut self.js, format!("kilat.teks({titik:?}); ''")).map(drop)
    }

    /// Gambar satu frame lewat JavaScript, lalu tampilkan
    pub fn frame(&mut self, t: f64) -> Result<(), String> {
        let Some(s) = &self.sambungan else { return Ok(()) };
        let (width, height) = {
            let surface = s.surface.borrow();
            (surface.width, surface.height)
        };
        let _guard = self.rt.enter();
        let hasil = eval(&mut self.js, format!("kilat.frame({}, {width}, {height})", t * 1000.0));
        // tekstur layar harus selalu ditampilkan atau dibuang, juga saat frame gagal,
        // karena wgpu panik kalau surface dihancurkan selagi teksturnya masih dipegang
        self.selesaikan(hasil.is_ok())?;
        if let Err(e) = hasil {
            // surface kedaluwarsa (rotasi, ganti ukuran): konfigurasi ulang, coba lagi frame berikutnya
            if e.contains("Invalid Surface Status") {
                return self.atur(self.ukuran.0, self.ukuran.1);
            }
            return Err(e);
        }
        let skala = hasil.ok().and_then(|s| s.parse::<f32>().ok()).unwrap_or(1.0).clamp(0.25, 1.0);
        // satu putaran event loop, supaya promise dan event error dari WebGPU ikut diproses
        let js = &mut self.js;
        self.rt
            .block_on(std::future::poll_fn(|cx| match js.poll_event_loop(cx, PollEventLoopOptions::default()) {
                Poll::Ready(r) => Poll::Ready(r),
                Poll::Pending => Poll::Ready(Ok(())),
            }))
            .map_err(|e| e.to_string())?;
        cek(&mut self.js)?;
        if eval(&mut self.js, "{ const p = kilat.pungut; kilat.pungut = false; String(p) }")? == "true" {
            self.js.v8_isolate().low_memory_notification();
        }
        if skala != self.skala {
            self.skala = skala;
            self.atur(self.ukuran.0, self.ukuran.1)?;
        }
        Ok(())
    }

    pub fn ketuk(&mut self, x: f64, y: f64) -> Result<(), String> {
        let _guard = self.rt.enter();
        eval(&mut self.js, format!("kilat.ketuk({x}, {y}); ''")).map(drop)
    }

    /// Label tombol dari JavaScript, dipisah karakter '|'
    pub fn tombol(&mut self) -> Result<String, String> {
        let _guard = self.rt.enter();
        eval(&mut self.js, "kilat.tombol.join('|')")
    }

    /// Pemberitahuan singkat dari JavaScript
    pub fn toast(&mut self) -> Result<String, String> {
        let _guard = self.rt.enter();
        eval(&mut self.js, "kilat.toast")
    }

    /// Teks tambahan dari JavaScript untuk ditampilkan di layar
    pub fn catatan(&mut self) -> Result<String, String> {
        let _guard = self.rt.enter();
        eval(&mut self.js, "kilat.catatan")
    }

    /// Tampilkan (atau buang) tekstur layar frame ini, kalau ada
    fn selesaikan(&mut self, tampilkan: bool) -> Result<(), String> {
        let Some(s) = &self.sambungan else { return Ok(()) };
        deno_core::scope!(scope, &mut self.js);
        let value = v8::Local::new(scope, &s.context);
        let context = deno_core::cppgc::try_unwrap_cppgc_object::<GPUCanvasContext>(scope, value)
            .ok_or("bukan GPUCanvasContext")?;
        if context.current_texture.borrow_mut().take().is_none() {
            return Ok(());
        }
        let surface = s.surface.borrow();
        if tampilkan {
            surface.instance.surface_present(surface.id).map_err(|e| format!("present: {e}"))?;
        } else {
            surface.instance.surface_texture_discard(surface.id).map_err(|e| format!("discard: {e}"))?;
        }
        Ok(())
    }

    /// Hancurkan surface (app keluar dari layar). JavaScript dan device tetap hidup.
    pub fn lepas(&mut self) {
        let Some(Sambungan { surface, context }) = self.sambungan.take() else { return };
        let _guard = self.rt.enter();
        if let Err(e) = eval(&mut self.js, "kilat.lepas(); ''") {
            log::error!("lepas: {e}");
        }
        // pungut dulu view dan tekstur layar yang tersisa, baru context-nya
        self.js.v8_isolate().low_memory_notification();
        drop(context);
        // Surface baru hancur setelah objek context-nya dipungut garbage collector
        self.js.v8_isolate().low_memory_notification();
        let sisa = Rc::strong_count(&surface) - 1;
        if sisa > 0 {
            log::warn!("surface lama belum dilepas ({sisa} pemakai)");
        } else {
            log::info!("surface dilepas");
        }
    }
}

/// game.js dan three.js ditanam di binary, dimuat sebagai ES module
async fn muat_game(js: &mut JsRuntime) -> Result<(), String> {
    let utama = modul::utama()?;
    let id = js.load_main_es_module(&utama).await.map_err(|e| e.to_string())?;
    let hasil = js.mod_evaluate(id);
    js.run_event_loop(PollEventLoopOptions::default()).await.map_err(|e| e.to_string())?;
    hasil.await.map_err(|e| e.to_string())
}

/// Error yang dicatat JavaScript (termasuk error WebGPU yang tidak tertangkap)
fn cek(js: &mut JsRuntime) -> Result<(), String> {
    match eval(js, "kilat.error")? {
        e if e.is_empty() => Ok(()),
        e => Err(e),
    }
}
