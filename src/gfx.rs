use font8x8::{UnicodeFonts, BASIC_FONTS};
use std::sync::Arc;
use winit::window::Window;

pub struct Gfx {
    surface: wgpu::Surface<'static>,
    device: wgpu::Device,
    queue: wgpu::Queue,
    config: wgpu::SurfaceConfiguration,
    pipeline: wgpu::RenderPipeline,
    uniform: wgpu::Buffer,
    bind: wgpu::BindGroup,
    text_pipeline: wgpu::RenderPipeline,
    text: Option<(wgpu::Buffer, u32)>,
    pub gpu: String,
}

impl Gfx {
    pub fn new(window: Arc<Window>) -> Self {
        let size = window.inner_size();
        let instance = wgpu::Instance::new(&wgpu::InstanceDescriptor::default());
        let surface = instance.create_surface(window).expect("surface");
        let adapter = pollster::block_on(instance.request_adapter(&wgpu::RequestAdapterOptions {
            compatible_surface: Some(&surface),
            ..Default::default()
        }))
        .expect("adapter GPU tidak ditemukan");
        log::info!("GPU: {:?}", adapter.get_info());
        let info = adapter.get_info();
        let gpu = format!("{} ({:?})", info.name, info.backend);
        let (device, queue) = pollster::block_on(adapter.request_device(&wgpu::DeviceDescriptor {
            required_limits: wgpu::Limits::downlevel_defaults().using_resolution(adapter.limits()),
            ..Default::default()
        }))
        .expect("device");
        let config = surface
            .get_default_config(&adapter, size.width.max(1), size.height.max(1))
            .expect("konfigurasi surface");
        surface.configure(&device, &config);

        let shader = device.create_shader_module(wgpu::include_wgsl!("shader.wgsl"));
        let pipeline = device.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
            label: None,
            layout: None,
            vertex: wgpu::VertexState {
                module: &shader,
                entry_point: Some("vs"),
                buffers: &[],
                compilation_options: Default::default(),
            },
            fragment: Some(wgpu::FragmentState {
                module: &shader,
                entry_point: Some("fs"),
                targets: &[Some(config.format.into())],
                compilation_options: Default::default(),
            }),
            primitive: Default::default(),
            depth_stencil: None,
            multisample: Default::default(),
            multiview: None,
            cache: None,
        });
        let uniform = device.create_buffer(&wgpu::BufferDescriptor {
            label: None,
            size: 16,
            usage: wgpu::BufferUsages::UNIFORM | wgpu::BufferUsages::COPY_DST,
            mapped_at_creation: false,
        });
        let bind = device.create_bind_group(&wgpu::BindGroupDescriptor {
            label: None,
            layout: &pipeline.get_bind_group_layout(0),
            entries: &[wgpu::BindGroupEntry { binding: 0, resource: uniform.as_entire_binding() }],
        });
        let shader = device.create_shader_module(wgpu::include_wgsl!("text.wgsl"));
        let text_pipeline = device.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
            label: None,
            layout: None,
            vertex: wgpu::VertexState {
                module: &shader,
                entry_point: Some("vs"),
                buffers: &[wgpu::VertexBufferLayout {
                    array_stride: 8,
                    step_mode: wgpu::VertexStepMode::Vertex,
                    attributes: &wgpu::vertex_attr_array![0 => Float32x2],
                }],
                compilation_options: Default::default(),
            },
            fragment: Some(wgpu::FragmentState {
                module: &shader,
                entry_point: Some("fs"),
                targets: &[Some(config.format.into())],
                compilation_options: Default::default(),
            }),
            primitive: Default::default(),
            depth_stencil: None,
            multisample: Default::default(),
            multiview: None,
            cache: None,
        });
        Self { surface, device, queue, config, pipeline, uniform, bind, text_pipeline, text: None, gpu }
    }

    pub fn resize(&mut self, width: u32, height: u32) {
        if width > 0 && height > 0 {
            self.config.width = width;
            self.config.height = height;
            self.surface.configure(&self.device, &self.config);
        }
    }

    /// Teks di layar dengan font bitmap 8x8, supaya hasil tes terbaca tanpa logcat
    pub fn set_text(&mut self, text: &str) {
        let (w, h) = (self.config.width as f32, self.config.height as f32);
        let px = (w.min(h) / 260.0).floor().max(1.0);
        let cols = ((w / (8.0 * px)) as usize).saturating_sub(2).max(1);
        let chars: Vec<Vec<char>> = text.lines().map(|l| l.chars().collect()).collect();
        let mut verts: Vec<u8> = Vec::new();
        let mut count = 0;
        // Baris pertama diberi jarak dari status bar / notch
        for (row, line) in chars.iter().flat_map(|l| l.chunks(cols)).enumerate() {
            for (col, c) in line.iter().enumerate() {
                let glyph = BASIC_FONTS.get(*c).unwrap_or([0; 8]);
                for (gy, bits) in glyph.iter().enumerate() {
                    for gx in 0..8 {
                        if bits & (1 << gx) == 0 {
                            continue;
                        }
                        let x = (8.0 + (col * 8 + gx) as f32) * px;
                        let y = h * 0.08 + (row * 12 + gy) as f32 * px;
                        for (dx, dy) in [(0., 0.), (1., 0.), (0., 1.), (0., 1.), (1., 0.), (1., 1.)] {
                            verts.extend(((x + dx * px) / w * 2.0 - 1.0).to_le_bytes());
                            verts.extend((1.0 - (y + dy * px) / h * 2.0).to_le_bytes());
                            count += 1;
                        }
                    }
                }
            }
        }
        if count == 0 {
            self.text = None;
            return;
        }
        let buffer = self.device.create_buffer(&wgpu::BufferDescriptor {
            label: None,
            size: verts.len() as u64,
            usage: wgpu::BufferUsages::VERTEX | wgpu::BufferUsages::COPY_DST,
            mapped_at_creation: false,
        });
        self.queue.write_buffer(&buffer, 0, &verts);
        self.text = Some((buffer, count));
    }

    /// state = [sudut, merah, hijau, biru]
    pub fn render(&mut self, state: &[f32]) {
        let frame = match self.surface.get_current_texture() {
            Ok(f) => f,
            Err(_) => return self.surface.configure(&self.device, &self.config),
        };
        let aspect = self.config.width as f32 / self.config.height as f32;
        let bytes: Vec<u8> = [state[0], aspect, 0.0, 0.0].iter().flat_map(|v| v.to_le_bytes()).collect();
        self.queue.write_buffer(&self.uniform, 0, &bytes);

        let view = frame.texture.create_view(&Default::default());
        let mut enc = self.device.create_command_encoder(&Default::default());
        {
            let mut pass = enc.begin_render_pass(&wgpu::RenderPassDescriptor {
                color_attachments: &[Some(wgpu::RenderPassColorAttachment {
                    view: &view,
                    depth_slice: None,
                    resolve_target: None,
                    ops: wgpu::Operations {
                        load: wgpu::LoadOp::Clear(wgpu::Color {
                            r: state[1] as f64,
                            g: state[2] as f64,
                            b: state[3] as f64,
                            a: 1.0,
                        }),
                        store: wgpu::StoreOp::Store,
                    },
                })],
                ..Default::default()
            });
            pass.set_pipeline(&self.pipeline);
            pass.set_bind_group(0, &self.bind, &[]);
            pass.draw(0..3, 0..1);
            if let Some((buffer, count)) = &self.text {
                pass.set_pipeline(&self.text_pipeline);
                pass.set_vertex_buffer(0, buffer.slice(..));
                pass.draw(0..*count, 0..1);
            }
        }
        self.queue.submit([enc.finish()]);
        frame.present();
    }
}
