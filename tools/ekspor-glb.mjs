// Ekspor karakter.js menjadi karakter.glb. Cara pakai: di folder kosong, npm i three@0.187.0 @napi-rs/canvas,
// salin file ini dan js/karakter.js ke sana, jalankan `node ekspor-glb.mjs`, pindahkan hasilnya ke aset/.
import { createCanvas, Canvas, ImageData } from "@napi-rs/canvas";
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { writeFileSync } from "fs";
import { buatKarakter } from "./karakter.js";
const document = { createElement: () => {
  const c = createCanvas(512, 512);
  Object.defineProperty(c, "data", { value: undefined });
  c.toBlob = (cb, type = "image/png") => cb(new Blob([c.toBuffer("image/png")], { type: "image/png" }));
  return c;
} };
Object.assign(globalThis, { document, ImageData, HTMLCanvasElement: Canvas, HTMLImageElement: class {}, ImageBitmap: class {},
  FileReader: class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } } });
const t = Date.now();
const { model, clip } = buatKarakter(document);
console.log("bangun ms", Date.now() - t);
const glb = await new GLTFExporter().parseAsync(model, { binary: true, animations: [clip] });
writeFileSync("karakter.glb", Buffer.from(glb));
