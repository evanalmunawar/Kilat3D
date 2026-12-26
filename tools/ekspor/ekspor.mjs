// Mengubah model yang ditulis dengan three.js (js/karakter.js) menjadi .glb di komputer build,
// supaya HP tinggal memuatnya. Jalan otomatis di workflow v8-cepat; manual: npm ci && npm run ekspor
import { copyFileSync, writeFileSync } from "node:fs";
import { createCanvas, Canvas, ImageData } from "@napi-rs/canvas";
import { MeshoptSimplifier } from "meshoptimizer";
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

const RINGAN = 30000; // target segitiga versi ringan

// Canvas 2D dan sedikit API browser yang dipakai karakter.js dan GLTFExporter
const document = { createElement: () => {
  const c = createCanvas(512, 512);
  Object.defineProperty(c, "data", { value: undefined }); // kalau ada, dikira DataTexture
  c.toBlob = (cb) => cb(new Blob([c.toBuffer("image/png")], { type: "image/png" }));
  return c;
} };
Object.assign(globalThis, {
  document, ImageData, HTMLCanvasElement: Canvas, HTMLImageElement: class {}, ImageBitmap: class {},
  FileReader: class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } },
});

// disalin ke sini supaya "three" ditemukan di node_modules folder ini
copyFileSync(new URL("../../js/karakter.js", import.meta.url), new URL("./karakter.js", import.meta.url));
const { buatKarakter } = await import("./karakter.js");
const { model, clip } = buatKarakter(document);

const geometri = new Set();
model.traverseVisible((o) => o.isMesh && geometri.add(o.geometry));
const segitiga = () => [...geometri].reduce((n, g) => n + g.index.count / 3, 0);

async function tulis(nama) {
  const glb = await new GLTFExporter().parseAsync(model, { binary: true, animations: [clip] });
  writeFileSync(new URL(`../../aset/${nama}`, import.meta.url), Buffer.from(glb));
  console.log(nama, Math.round(segitiga()), "segitiga,", (glb.byteLength / 1e6).toFixed(1), "MB");
}

// Buang titik yang tidak dipakai lagi (tiap titik tetap dihitung GPU untuk animasi tulang)
function padatkan(g) {
  const lama = g.index.array, baru = new Map();
  const indeks = Uint32Array.from(lama, (i) => baru.get(i) ?? baru.set(i, baru.size).get(i));
  const salin = (a) => {
    const hasil = new a.array.constructor(baru.size * a.itemSize);
    for (const [dari, ke] of baru) for (let k = 0; k < a.itemSize; k++) hasil[ke * a.itemSize + k] = a.array[dari * a.itemSize + k];
    return new THREE.BufferAttribute(hasil, a.itemSize, a.normalized);
  };
  for (const [n, a] of Object.entries(g.attributes)) g.setAttribute(n, salin(a));
  for (const daftar of Object.values(g.morphAttributes)) daftar.forEach((a, i) => (daftar[i] = salin(a)));
  g.setIndex(new THREE.BufferAttribute(indeks, 1));
}

await tulis("karakter.glb");

// Versi ringan: hanya mesh besar yang disederhanakan; mata, alis, dan mulut dibiarkan utuh
await MeshoptSimplifier.ready;
const besar = [...geometri].filter((g) => g.index.count / 3 > 2000);
const jumlahBesar = besar.reduce((n, g) => n + g.index.count / 3, 0);
const rasio = Math.max(0.02, (RINGAN - (segitiga() - jumlahBesar)) / jumlahBesar);
for (const g of besar) {
  const posisi = Float32Array.from(g.attributes.position.array);
  const warna = g.attributes.color; // batas warna kulit/baju ikut dijaga
  const atribut = warna ? Float32Array.from({ length: warna.count * 3 }, (_, i) => warna.getComponent(i / 3 | 0, i % 3))
    : new Float32Array(posisi.length);
  const target = Math.floor(g.index.count / 3 * rasio) * 3;
  const [indeks] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(g.index.array), posisi, 3, atribut, 3, [0.5, 0.5, 0.5], null, target, 0.05);
  g.setIndex(new THREE.BufferAttribute(indeks, 1));
  padatkan(g);
}
await tulis("karakter-ringan.glb");
