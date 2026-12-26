//! Aplikasi versi V8: semua gambar dari JavaScript. Kalau gagal, errornya ditampilkan
//! lewat renderer Rust (gfx.rs) supaya bisa dibaca di layar HP.
use crate::{gfx::Gfx, layar::Layar, teks};
use std::{
    panic::{catch_unwind, AssertUnwindSafe},
    sync::{Arc, Mutex},
    time::Instant,
};
use winit::{
    application::ApplicationHandler,
    event::WindowEvent,
    event_loop::{ActiveEventLoop, ControlFlow, EventLoop},
    window::{Window, WindowId},
};

static PANIK: Mutex<String> = Mutex::new(String::new());

/// Jalankan sesuatu; panik diubah jadi pesan error biasa
fn aman<T>(f: impl FnOnce() -> Result<T, String>) -> Result<T, String> {
    catch_unwind(AssertUnwindSafe(f)).unwrap_or_else(|_| {
        let pesan = PANIK.lock().map(|p| p.clone()).unwrap_or_default();
        // buang awalan folder cargo yang panjang
        Err(match pesan.find("index.crates.io-") {
            Some(i) => format!("panik di {}", pesan[i..].split_once('/').map_or("", |x| x.1)),
            None => pesan,
        })
    })
}

struct App {
    // urutan penting: surface dan renderer dibuang sebelum jendela
    layar: Option<Layar>,
    gagal: Option<String>,
    gfx: Option<Gfx>,
    window: Option<Arc<Window>>,
    start: Instant,
    last: Instant,
    frames: u32,
    fps: u32,
}

impl App {
    fn info(&mut self) -> Result<(), String> {
        let (Some(layar), Some(window)) = (self.layar.as_mut(), self.window.as_ref()) else { return Ok(()) };
        let size = window.inner_size();
        let catatan = layar.catatan()?;
        let text = format!(
            "DIGAMBAR OLEH JAVASCRIPT\nGPU: {}\nUKURAN: {}x{}\nFPS: {}\nBENCH V8: {} ms/frame\n{catatan}",
            layar.gpu, size.width, size.height, self.fps, layar.bench
        );
        layar.teks(&teks::titik(&text, size.width.max(1), size.height.max(1)))
    }

    fn mulai(&mut self) -> Result<(), String> {
        let window = self.window.clone().ok_or("tidak ada jendela")?;
        aman(|| {
            if self.layar.is_none() {
                self.layar = Some(Layar::new()?);
            }
            self.layar.as_mut().ok_or("tidak ada renderer")?.sambung(&window)?;
            self.info()
        })
    }

    /// Ganti ke layar error
    fn tampil_gagal(&mut self, pesan: String) {
        log::error!("{pesan}");
        if let Some(mut layar) = self.layar.take() {
            // kalau renderer sudah rusak, melepasnya pun bisa panik
            let _ = aman(|| {
                layar.lepas();
                Ok(())
            });
        }
        self.gagal = Some(pesan);
        self.buat_layar_error();
    }

    fn buat_layar_error(&mut self) {
        let (Some(window), Some(pesan)) = (self.window.clone(), self.gagal.as_ref()) else { return };
        let mut gfx = Gfx::new(window.clone());
        let pesan: String = pesan.chars().take(600).collect();
        gfx.set_text(&format!("GPU: {}\nGAGAL:\n{pesan}", gfx.gpu));
        self.gfx = Some(gfx);
        window.request_redraw();
    }
}

impl ApplicationHandler for App {
    // Android membuat dan menghancurkan surface saat app masuk/keluar layar
    fn resumed(&mut self, el: &ActiveEventLoop) {
        let window = Arc::new(el.create_window(Window::default_attributes().with_title("Kilat3D")).expect("window"));
        self.window = Some(window.clone());
        if self.gagal.is_some() {
            return self.buat_layar_error();
        }
        match self.mulai() {
            Ok(()) => window.request_redraw(),
            Err(e) => self.tampil_gagal(e),
        }
    }

    fn suspended(&mut self, _: &ActiveEventLoop) {
        if let Some(layar) = self.layar.as_mut() {
            layar.lepas();
        }
        self.gfx = None;
        self.window = None;
    }

    fn window_event(&mut self, el: &ActiveEventLoop, _: WindowId, event: WindowEvent) {
        let Some(window) = self.window.clone() else { return };
        let hasil = match event {
            WindowEvent::CloseRequested => return el.exit(),
            WindowEvent::Resized(s) => {
                if let Some(gfx) = self.gfx.as_mut() {
                    gfx.resize(s.width, s.height);
                    return window.request_redraw();
                }
                aman(|| {
                    if let Some(layar) = self.layar.as_mut() {
                        layar.atur(s.width, s.height)?;
                    }
                    self.info()
                })
            }
            WindowEvent::RedrawRequested => {
                // layar error cukup digambar sekali, tidak perlu menguras baterai
                if let Some(gfx) = self.gfx.as_mut() {
                    return gfx.render(&[0.0, 0.25, 0.0, 0.0]);
                }
                let t = self.start.elapsed().as_secs_f64();
                aman(|| {
                    if let Some(layar) = self.layar.as_mut() {
                        layar.frame(t)?;
                    }
                    self.frames += 1;
                    if self.last.elapsed().as_secs() >= 1 {
                        self.fps = self.frames;
                        self.frames = 0;
                        self.last = Instant::now();
                        log::info!("FPS: {}", self.fps);
                        self.info()?;
                    }
                    window.request_redraw();
                    Ok(())
                })
            }
            _ => return,
        };
        if let Err(e) = hasil {
            self.tampil_gagal(e);
        }
    }
}

pub fn run(event_loop: EventLoop<()>) {
    // Simpan pesan dan lokasi panik supaya bisa dibaca di layar HP
    std::panic::set_hook(Box::new(|info| {
        log::error!("{info}");
        if let Ok(mut p) = PANIK.lock() {
            // hanya panik pertama, itu penyebab aslinya
            if p.is_empty() {
                *p = info.to_string();
            }
        }
    }));
    event_loop.set_control_flow(ControlFlow::Wait);
    let now = Instant::now();
    let mut app = App { layar: None, gagal: None, gfx: None, window: None, start: now, last: now, frames: 0, fps: 0 };
    event_loop.run_app(&mut app).expect("event loop");
}
