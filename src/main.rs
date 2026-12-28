fn main() {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("warn,kilat3d=info")).init();
    let argumen: Vec<String> = std::env::args().skip(1).collect();
    #[cfg(feature = "v8")]
    if argumen.first().is_some_and(|a| a == "render") {
        match kilat3d::render(&argumen[1..]) {
            Ok(laporan) => println!("{laporan}"),
            Err(e) => {
                eprintln!("GAGAL: {e}");
                std::process::exit(1);
            }
        }
        return;
    }
    kilat3d::run(winit::event_loop::EventLoop::new().expect("event loop"));
}
