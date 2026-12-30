// `kilat3d-desktop render model.js`: foto model dari beberapa sudut ke satu PNG, plus laporan teks.
// model.js cukup menulis bentuk; semua fungsi di bentuk.js tersedia tanpa import.
import * as THREE from "three";
import * as bentuk from "./bentuk.js";
import * as orang from "./manusia.js";
import * as nyata from "./manusia-nyata.js";
import * as kenyal from "./kenyal.js";

Object.assign(globalThis, bentuk, orang, nyata, kenyal, { THREE });
const P = kilat.argumen; // { dari, lihat, fov, ukuran, keluar, detail }

const mulai = Date.now();
const file = await import("./model.js");
if (!file.default) throw new Error("model.js harus punya `export default` berisi bentuk");
const model = new THREE.Group();
let halus = 0;
const daftar = [file.default].flat(Infinity);
const besar = (s) => Math.max(...s.max.map((v, i) => v - s.min[i]));
const terbesar = Math.max(...daftar.filter((s) => !s.isObject3D).map(besar), 0);
for (const isi of daftar) {
  // tiap bentuk dapat voxel sesuai ukurannya, tapi yang kecil tidak dibuat berlebihan
  const detail = P.detail ?? isi.detail ?? (isi.isObject3D ? 0 : Math.max(besar(isi) / 110, terbesar / 220));
  halus = Math.max(halus, detail);
  model.add(isi.isObject3D ? isi : bentuk.jadikanMesh(isi, { detail }));
}
const lama = Date.now() - mulai;

const kotak = new THREE.Box3().setFromObject(model);
if (kotak.isEmpty()) throw new Error("model kosong: tidak ada permukaan yang terbentuk");
const pusat = kotak.getCenter(new THREE.Vector3()), ukuran = kotak.getSize(new THREE.Vector3());
const radius = ukuran.length() / 2;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#2a2d3a");
const lampu = new THREE.DirectionalLight("#fff4e8", 2);
lampu.position.set(1.5, 3, 2.5);
const isian = new THREE.DirectionalLight("#b8c4ff", 0.8);
isian.position.set(-2, 1, -2);
// kisi seukuran model (satu petak = 0,5 m); kisi yang jauh lebih besar menimbulkan bercak di gambar
const sisi = Math.max(1, Math.ceil(radius * 2)) * 2;
const lantai = new THREE.GridHelper(sisi, sisi * 2, "#555a6e", "#3d4152");
lantai.position.y = kotak.min.y - 0.001;
// bayangan jatuh: tanpa ini benda terlihat melayang dan datar
model.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
lampu.position.normalize().multiplyScalar(radius * 4).add(pusat);
lampu.target.position.copy(pusat);
lampu.castShadow = true;
lampu.shadow.mapSize.set(2048, 2048);
lampu.shadow.normalBias = radius / 200;
Object.assign(lampu.shadow.camera, { left: -radius * 1.5, right: radius * 1.5, top: radius * 1.5, bottom: -radius * 1.5,
  near: radius, far: radius * 7 });
const alas = new THREE.Mesh(new THREE.PlaneGeometry(sisi, sisi), new THREE.ShadowMaterial({ opacity: 0.35 }));
alas.rotation.x = -Math.PI / 2;
alas.position.y = kotak.min.y - 0.002;
alas.receiveShadow = true;
scene.add(alas, lampu.target, model, lampu, isian, new THREE.HemisphereLight("#ffffff", "#66605c", 1.4), lantai);

const bulatkan = (v) => Math.round(v * 100) / 100;
const otomatis = (nama, arah) => {
  const jarak = (radius / Math.sin(THREE.MathUtils.degToRad(35 / 2))) * 1.2;
  const dari = new THREE.Vector3(...arah).normalize().multiplyScalar(jarak).add(pusat);
  return { nama, dari: dari.toArray().map(bulatkan), lihat: pusat.toArray().map(bulatkan), fov: 35 };
};
const sudut = P.dari ? [{ dari: P.dari, lihat: P.lihat ?? pusat.toArray().map(bulatkan), fov: P.fov }]
  : file.kamera ?? [otomatis("depan", [0, 0.15, 1]), otomatis("samping", [1, 0.15, 0]),
    otomatis("belakang", [0, 0.15, -1]), otomatis("atas", [0, 1, 0.001])];

const S = P.ukuran;
const canvas = { width: S, height: S, style: {}, getContext: () => kilat.context, setAttribute() {}, addEventListener() {} };
const renderer = new THREE.WebGPURenderer({ canvas, context: kilat.context, device: kilat.device, antialias: true,
  outputBufferType: THREE.UnsignedByteType });
await renderer.init();
renderer.shadowMap.enabled = true;
const target = new THREE.RenderTarget(S, S, { colorSpace: THREE.SRGBColorSpace, samples: 4 });
renderer.setRenderTarget(target);

const kolom = Math.ceil(Math.sqrt(sudut.length)), baris = Math.ceil(sudut.length / kolom);
const lembar = new Uint8Array(kolom * S * baris * S * 4);
const label = [];
for (const [n, k] of sudut.entries()) {
  const camera = new THREE.PerspectiveCamera(k.fov ?? 35, 1, 0.005, 500);
  camera.position.set(...k.dari);
  camera.lookAt(...(k.lihat ?? pusat.toArray()));
  renderer.render(scene, camera);
  const piksel = await renderer.readRenderTargetPixelsAsync(target, 0, 0, S, S);
  const x = (n % kolom) * S, y = Math.floor(n / kolom) * S;
  for (let r = 0; r < S; r++) lembar.set(piksel.subarray(r * S * 4, (r + 1) * S * 4), ((y + r) * kolom * S + x) * 4);
  label.push([x + 8, y + 8, `${k.nama ?? "sudut " + (n + 1)}\ndari ${k.dari.join(",")}\nlihat ${(k.lihat ?? []).join(",")}`]);
}
Deno.core.ops.op_kilat_png(P.keluar, lembar, kolom * S, baris * S, JSON.stringify(label));

let segitiga = 0, mesh = 0;
model.traverse((o) => {
  if (!o.isMesh) return;
  mesh++;
  segitiga += (o.geometry.index ?? o.geometry.attributes.position).count / 3;
});
const tiga = (v) => v.toArray().map(bulatkan).join(", ");

// pemeriksaan yang pasti, supaya tidak hanya mengandalkan penglihatan
model.updateMatrixWorld(true);
const meshes = [];
model.traverse((o) => o.isMesh && !o.userData.tanpaPeriksa && meshes.push(o));
const kelompok = bentuk.periksa(meshes, Math.max(halus * 2, radius / 200))
  .sort((a, b) => b.getSize(new THREE.Vector3()).lengthSq() - a.getSize(new THREE.Vector3()).lengthSq());
const temuan = kelompok.slice(1, 9).map((k) =>
  `  TERPISAH: bagian berukuran ${tiga(k.getSize(new THREE.Vector3()))} di ${tiga(k.getCenter(new THREE.Vector3()))} tidak menempel ke bagian terbesar`);
kilat.laporan = [
  ...[file.default.laporan ?? []].flat(),
  `ukuran (m): ${tiga(ukuran)}`,
  `batas bawah: ${tiga(kotak.min)}`,
  `batas atas: ${tiga(kotak.max)}`,
  `mesh: ${mesh}, segitiga: ${segitiga}`,
  `dirakit: ${lama} ms`,
  temuan.length ? `periksa: ${kelompok.length} kelompok yang tidak saling menempel` : "periksa: semua bagian menempel",
  ...temuan,
  `gambar: ${P.keluar} (${sudut.length} sudut)`,
].join("\n");
