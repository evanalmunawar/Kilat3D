// WebGPU dipanggil dari JavaScript: gambar segitiga ke tekstur 64x64, lalu baca piksel tengahnya
(async () => {
  const g = Deno.core.loadExtScript("ext:deno_webgpu/00_init.js").loadWebGPU();
  g.initGPU();
  const adapter = await g.gpu.requestAdapter();
  if (!adapter) throw new Error("adapter tidak ada");
  const device = await adapter.requestDevice();
  const module = device.createShaderModule({ code: `
    @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
      var p = array(vec2f(0.0, 0.8), vec2f(-0.8, -0.8), vec2f(0.8, -0.8));
      return vec4f(p[i], 0.0, 1.0);
    }
    @fragment fn fs() -> @location(0) vec4f { return vec4f(1.0, 0.0, 0.0, 1.0); }` });
  const pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: { module },
    fragment: { module, targets: [{ format: "rgba8unorm" }] },
  });
  const texture = device.createTexture({ size: [64, 64], format: "rgba8unorm",
    usage: g.GPUTextureUsage.RENDER_ATTACHMENT | g.GPUTextureUsage.COPY_SRC });
  const buffer = device.createBuffer({ size: 256 * 64,
    usage: g.GPUBufferUsage.COPY_DST | g.GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  const pass = enc.beginRenderPass({ colorAttachments: [{ view: texture.createView(),
    loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 1] }] });
  pass.setPipeline(pipeline);
  pass.draw(3);
  pass.end();
  enc.copyTextureToBuffer({ texture }, { buffer, bytesPerRow: 256 }, [64, 64]);
  device.queue.submit([enc.finish()]);
  await buffer.mapAsync(g.GPUMapMode.READ);
  const px = new Uint8Array(buffer.getMappedRange()).slice(32 * 256 + 32 * 4, 32 * 256 + 32 * 4 + 4);
  globalThis.result = `${adapter.info.description || adapter.info.device || "GPU"} | piksel ${px.join(",")}`;
})();
