use font8x8::{UnicodeFonts, BASIC_FONTS};

/// Ubah teks jadi titik segitiga (x, y dalam koordinat layar -1..1) dengan font bitmap 8x8
pub fn titik(text: &str, width: u32, height: u32) -> Vec<f32> {
    // Baris pertama diberi jarak dari status bar / notch
    di(text, width, height, 0.0, 0.08)
}

/// Sama, mulai dari posisi (x, y) sebagai bagian dari lebar dan tinggi layar
pub fn di(text: &str, width: u32, height: u32, x0: f32, y0: f32) -> Vec<f32> {
    let (w, h) = (width as f32, height as f32);
    let px = (w.min(h) / 260.0).floor().max(1.0);
    let cols = ((w / (8.0 * px)) as usize).saturating_sub(2).max(1);
    let chars: Vec<Vec<char>> = text.lines().map(|l| l.chars().collect()).collect();
    let mut verts = Vec::new();
    for (row, line) in chars.iter().flat_map(|l| l.chunks(cols)).enumerate() {
        for (col, c) in line.iter().enumerate() {
            let glyph = BASIC_FONTS.get(*c).unwrap_or([0; 8]);
            for (gy, bits) in glyph.iter().enumerate() {
                for gx in 0..8 {
                    if bits & (1 << gx) == 0 {
                        continue;
                    }
                    let x = w * x0 + (8.0 + (col * 8 + gx) as f32) * px;
                    let y = h * y0 + (row * 12 + gy) as f32 * px;
                    for (dx, dy) in [(0., 0.), (1., 0.), (0., 1.), (0., 1.), (1., 0.), (1., 1.)] {
                        verts.push((x + dx * px) / w * 2.0 - 1.0);
                        verts.push(1.0 - (y + dy * px) / h * 2.0);
                    }
                }
            }
        }
    }
    verts
}
