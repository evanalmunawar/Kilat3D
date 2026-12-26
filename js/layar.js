// Renderer di layar, seluruhnya lewat WebGPU dari JavaScript. SHADER dan SHADER_TEKS diisi dari Rust.
globalThis.kilat = { error: "", gpu: "" };
(async () => {
  const g = Deno.core.loadExtScript("ext:deno_webgpu/00_init.js").loadWebGPU();
  g.initGPU();
  const adapter = await g.gpu.requestAdapter();
  if (!adapter) throw new Error("adapter tidak ada");
  const device = await adapter.requestDevice();
  device.addEventListener("uncapturederror", (e) => { kilat.error ||= e.error.message; });
  const format = g.gpu.getPreferredCanvasFormat();
  kilat.gpu = adapter.info.description || adapter.info.device || "GPU";

  const buat = (code, buffers) => {
    const module = device.createShaderModule({ code });
    return device.createRenderPipeline({
      layout: "auto",
      vertex: { module, buffers },
      fragment: { module, targets: [{ format }] },
    });
  };
  const segitiga = buat(SHADER, []);
  const huruf = buat(SHADER_TEKS, [{
    arrayStride: 8,
    attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }],
  }]);
  const uniform = device.createBuffer({ size: 16,
    usage: g.GPUBufferUsage.UNIFORM | g.GPUBufferUsage.COPY_DST });
  const bind = device.createBindGroup({ layout: segitiga.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: uniform } }] });
  const u = new Float32Array(4);
  let context = null, teks = null, jumlah = 0;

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

  kilat.frame = (t, aspek) => {
    const [sudut, r, gr, b] = frame(t);
    u[0] = sudut;
    u[1] = aspek;
    device.queue.writeBuffer(uniform, 0, u);
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({ colorAttachments: [{
      view: context.getCurrentTexture().createView(),
      loadOp: "clear", storeOp: "store", clearValue: [r, gr, b, 1],
    }] });
    pass.setPipeline(segitiga);
    pass.setBindGroup(0, bind);
    pass.draw(3);
    if (teks) {
      pass.setPipeline(huruf);
      pass.setVertexBuffer(0, teks);
      pass.draw(jumlah);
    }
    pass.end();
    device.queue.submit([enc.finish()]);
  };
})().catch((e) => { kilat.error = String(e?.stack ?? e); });
