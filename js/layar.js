// Lingkungan "mirip browser" untuk three.js: canvas, requestAnimationFrame, dan teks info.
// SHADER_TEKS diisi dari Rust. Adegannya ada di game.js.
// skala: resolusi render dibanding layar (diperbesar lagi oleh Android). catatan: teks tambahan di layar.
globalThis.kilat = { error: "", gpu: "", ms: 0, skala: 1, catatan: "", tombol: [], ketuk() {}, pungut: false, toast: "" };
globalThis.self = globalThis.window = globalThis;
globalThis.performance = { now: () => kilat.ms };
// Layar HP hanya bisa dibaca lewat gambar, jadi error three.js ikut ditampilkan
console.error = (...a) => { kilat.error ||= a.map(String).join(" "); };

let antrean = [], nomor = 0;
globalThis.requestAnimationFrame = (f) => { antrean.push([++nomor, f]); return nomor; };
globalThis.cancelAnimationFrame = (id) => { antrean = antrean.filter((x) => x[0] !== id); };
(async () => {
  const g = Deno.core.loadExtScript("ext:deno_webgpu/00_init.js").loadWebGPU();
  g.initGPU();
  // yang dibutuhkan GLTFLoader
  for (const nama of ["00_url", "03_abort_signal", "05_base64", "08_text_encoding"]) {
    Object.assign(globalThis, Deno.core.loadExtScript(`ext:deno_web/${nama}.js`));
  }
  Object.assign(globalThis, g); // GPUBufferUsage, GPUTextureUsage, dst.
  globalThis.navigator = { gpu: g.gpu, userAgent: "Kilat3D" };
  const adapter = await g.gpu.requestAdapter();
  if (!adapter) throw new Error("adapter tidak ada");
  const device = await adapter.requestDevice();
  // deno_webgpu selalu memberi device tingkat "core" tapi tidak mencantumkannya di features.
  // Tanpa ini three.js masuk mode kompatibilitas dan anti-aliasing mati.
  Object.defineProperty(device, "features", {
    value: new Set([...device.features, "core-features-and-limits"]),
  });
  device.addEventListener("uncapturederror", (e) => { kilat.error ||= e.error.message; });
  const format = g.gpu.getPreferredCanvasFormat();
  kilat.gpu = adapter.info.description || adapter.info.device || "GPU";

  const module = device.createShaderModule({ code: SHADER_TEKS });
  const huruf = device.createRenderPipeline({
    layout: "auto",
    vertex: { module, buffers: [{
      arrayStride: 8,
      attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }],
    }] },
    fragment: { module, targets: [{ format }] },
  });
  let context = null, teks = null, jumlah = 0;

  // Yang dilihat three.js tetap sama, walau context asli di bawahnya diganti saat app
  // keluar-masuk layar. configure() sengaja kosong: surface diatur oleh Rust.
  kilat.context = {
    configure() {},
    unconfigure() {},
    getCurrentTexture: () => context.getCurrentTexture(),
  };
  kilat.canvas = {
    width: 1, height: 1, style: {},
    getContext: () => kilat.context,
    setAttribute() {}, addEventListener() {}, removeEventListener() {},
  };
  kilat.device = device;
  // Dipanggil Rust tiap kali surface baru ada (termasuk setelah app kembali ke layar)
  kilat.sambung = (c) => {
    context = c;
    // Banyak HP tidak mendukung alphaMode "opaque". Errornya ditangkap di sini,
    // lalu Rust mengonfigurasi ulang surface dengan mode otomatis.
    device.pushErrorScope("validation");
    context.configure({ device, format });
    device.popErrorScope();
  };
  kilat.lepas = () => { context = null; };

  kilat.teks = (titik) => {
    teks?.destroy();
    teks = null;
    jumlah = titik.length / 2;
    if (!jumlah) return;
    teks = device.createBuffer({ size: titik.length * 4,
      usage: g.GPUBufferUsage.VERTEX | g.GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(teks, 0, new Float32Array(titik));
  };

  kilat.frame = (ms, lebar, tinggi) => {
    kilat.ms = ms;
    kilat.lebar = lebar;
    kilat.tinggi = tinggi;
    const sekarang = antrean;
    antrean = [];
    // Tiap callback dijalankan walau yang lain gagal. Kalau tidak, satu error sesaat (surface
    // kedaluwarsa) memutus rantai requestAnimationFrame milik three.js untuk selamanya.
    let gagal = null;
    for (const [, f] of sekarang) {
      try { f(ms); } catch (e) { gagal ??= e; }
    }
    if (gagal) throw gagal;

    if (!teks) return kilat.skala;
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({ colorAttachments: [{
      view: context.getCurrentTexture().createView(), loadOp: "load", storeOp: "store",
    }] });
    pass.setPipeline(huruf);
    pass.setVertexBuffer(0, teks);
    pass.draw(jumlah);
    pass.end();
    device.queue.submit([enc.finish()]);
    return kilat.skala;
  };
})().catch((e) => { kilat.error = String(e?.stack ?? e); });
