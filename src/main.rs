fn main() {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("warn,kilat3d=info")).init();
    kilat3d::run(winit::event_loop::EventLoop::new().expect("event loop"));
}
