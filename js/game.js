// Uji FPS: adegan yang sama digambar dengan beberapa setelan, hasilnya ditulis di layar.
import * as THREE from "./vendor/three.webgpu.js";

const SETELAN = [
  // nama,                 MSAA,  tipe buffer,            skala
  ["1 BAWAAN (MSAA)",      true,  THREE.HalfFloatType,    1],
  ["2 TANPA MSAA",         false, THREE.HalfFloatType,    1],
  ["3 MSAA 8BIT",          true,  THREE.UnsignedByteType, 1],
  ["4 TANPA MSAA 8BIT",    false, THREE.UnsignedByteType, 1],
  ["5 MSAA SKALA .67",     true,  THREE.HalfFloatType,    0.67],
  ["6 MSAA 8BIT SKALA .67", true, THREE.UnsignedByteType, 0.67],
];
const PEMANASAN = 3000, UKUR = 5000; // ms

const renderer = [];
for (const [, antialias, outputBufferType] of SETELAN) {
  const r = new THREE.WebGPURenderer({
    canvas: kilat.canvas, context: kilat.context, device: kilat.device, antialias, outputBufferType,
  });
  await r.init();
  renderer.push(r);
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0d24);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.position.set(0, 1.4, 5);
camera.lookAt(0, 0, 0);

const kubus = new THREE.Mesh(
  new THREE.BoxGeometry(1.5, 1.5, 1.5),
  new THREE.MeshStandardMaterial({ color: 0xff7a3d, roughness: 0.45 }),
);
scene.add(kubus);

const matahari = new THREE.DirectionalLight(0xffffff, 2.5);
matahari.position.set(3, 4, 5);
scene.add(matahari, new THREE.HemisphereLight(0x8899ff, 0x221a10, 1.2));

const hasil = [];
let nomor = 0, mulai = -1, awal = -1, jumlah = 0, lalu = 0;
const tulis = () => {
  const sedang = nomor < SETELAN.length ? `MENGUJI ${nomor + 1}/${SETELAN.length}, TUNGGU...` : "UJI SELESAI";
  kilat.catatan = [sedang, ...hasil].join("\n");
};

function gambar(ms) {
  requestAnimationFrame(gambar);
  const i = nomor < SETELAN.length ? nomor : 0; // selesai: kembali ke setelan bawaan
  const r = renderer[i];
  kilat.skala = SETELAN[i][3];

  const { lebar, tinggi } = kilat;
  r.setSize(lebar, tinggi, false);
  camera.aspect = lebar / tinggi;
  // di layar potret, mundurkan kamera supaya kubusnya tidak terpotong
  camera.position.setLength(Math.max(5, 3.4 / camera.aspect));
  camera.updateProjectionMatrix();

  const dt = Math.min((ms - lalu) / 1000, 0.1);
  lalu = ms;
  kubus.rotation.x += dt * 0.6;
  kubus.rotation.y += dt * 0.9;
  r.render(scene, camera);

  if (nomor >= SETELAN.length) return;
  if (mulai < 0) mulai = ms;
  if (ms - mulai < PEMANASAN) return;
  if (awal < 0) { awal = ms; jumlah = 0; return; }
  jumlah++;
  if (ms - awal >= UKUR) {
    hasil.push(`${SETELAN[i][0]}: ${(jumlah * 1000 / (ms - awal)).toFixed(0)}`);
    nomor++;
    mulai = awal = -1;
    tulis();
  }
}
tulis();
requestAnimationFrame(gambar);
