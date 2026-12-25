mod gfx;
mod script;
#[cfg(feature = "v8")]
mod webgpu;

use std::{sync::Arc, time::Instant};
use winit::{
    application::ApplicationHandler,
    event::WindowEvent,
    event_loop::{ActiveEventLoop, ControlFlow, EventLoop},
    window::{Window, WindowId},
};

struct App {
    script: script::Script,
    window: Option<Arc<Window>>,
    gfx: Option<gfx::Gfx>,
    start: Instant,
    last: Instant,
    frames: u32,
    fps: u32,
    bench: String,
}

impl App {
    fn show_info(&mut self) {
        if let Some(gfx) = self.gfx.as_mut() {
            let text = format!("GPU: {}\nFPS: {}\nBENCH JS: {}", gfx.gpu, self.fps, self.bench);
            gfx.set_text(&text);
        }
    }
}

impl ApplicationHandler for App {
    // Android membuat dan menghancurkan surface saat app masuk/keluar layar
    fn resumed(&mut self, el: &ActiveEventLoop) {
        let window = Arc::new(el.create_window(Window::default_attributes().with_title("Kilat3D")).expect("window"));
        self.gfx = Some(gfx::Gfx::new(window.clone()));
        window.request_redraw();
        self.window = Some(window);
        self.show_info();
    }

    fn suspended(&mut self, _: &ActiveEventLoop) {
        self.gfx = None;
        self.window = None;
    }

    fn window_event(&mut self, el: &ActiveEventLoop, _: WindowId, event: WindowEvent) {
        let (Some(gfx), Some(window)) = (self.gfx.as_mut(), self.window.as_ref()) else { return };
        match event {
            WindowEvent::CloseRequested => el.exit(),
            WindowEvent::Resized(s) => {
                gfx.resize(s.width, s.height);
                self.show_info();
            }
            WindowEvent::RedrawRequested => {
                match self.script.frame(self.start.elapsed().as_secs_f64()) {
                    Ok(state) if state.len() == 4 => gfx.render(&state),
                    other => {
                        log::error!("frame() gagal: {other:?}");
                        return el.exit();
                    }
                }
                self.frames += 1;
                if self.last.elapsed().as_secs() >= 1 {
                    log::info!("FPS: {}", self.frames);
                    self.fps = self.frames;
                    self.frames = 0;
                    self.last = Instant::now();
                    window.request_redraw();
                    return self.show_info();
                }
                window.request_redraw();
            }
            _ => {}
        }
    }
}

pub fn run(event_loop: EventLoop<()>) {
    let script = script::Script::new(include_str!("../js/main.js")).expect("main.js error");
    let bench = match script.bench() {
        Ok(ms) => format!("{ms:.2} ms/frame"),
        Err(e) => format!("gagal: {e}"),
    };
    // catch_unwind: kalau WebGPU panik di HP tertentu, pesannya tampil di layar, bukan force close
    // Simpan pesan dan lokasi panik supaya bisa dibaca di layar HP
    #[cfg(feature = "v8")]
    static PANIK: std::sync::Mutex<String> = std::sync::Mutex::new(String::new());
    #[cfg(feature = "v8")]
    std::panic::set_hook(Box::new(|info| {
        log::error!("{info}");
        if let Ok(mut p) = PANIK.lock() {
            // hanya panik pertama, itu penyebab aslinya
            if p.is_empty() {
                *p = info.to_string();
            }
        }
    }));
    #[cfg(feature = "v8")]
    let bench = match std::panic::catch_unwind(|| webgpu::report(include_str!("../js/main.js"))) {
        Ok(Ok(text)) => format!("{bench}\n{text}"),
        Ok(Err(e)) => format!("{bench}\nV8/WebGPU gagal: {e}"),
        Err(_) => {
            let pesan = PANIK.lock().map(|p| p.clone()).unwrap_or_default();
            // buang awalan folder cargo yang panjang
            let pesan = match pesan.find("index.crates.io-") {
                Some(i) => format!("di {}", pesan[i..].split_once('/').map_or("", |x| x.1)),
                None => pesan,
            };
            format!("{bench}\nV8/WebGPU panik:\n{}", pesan.chars().take(600).collect::<String>())
        }
    };
    log::info!("bench JS: {bench}");
    event_loop.set_control_flow(ControlFlow::Poll);
    let now = Instant::now();
    let mut app = App { script, window: None, gfx: None, start: now, last: now, frames: 0, fps: 0, bench };
    event_loop.run_app(&mut app).expect("event loop");
}

#[cfg(target_os = "android")]
#[no_mangle]
fn android_main(app: winit::platform::android::activity::AndroidApp) {
    use winit::platform::android::EventLoopBuilderExtAndroid;
    android_logger::init_once(android_logger::Config::default().with_max_level(log::LevelFilter::Info).with_tag("kilat3d"));
    run(EventLoop::builder().with_android_app(app).build().expect("event loop"));
}
