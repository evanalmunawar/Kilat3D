// Adegan uji: kubus berputar. Ditulis seperti three.js di browser.
import * as THREE from "./vendor/three.webgpu.js";

// Setelan hasil uji di Mali-G52 (1080x2400): bawaan three.js hanya 26 FPS, ini 60 FPS.
// Kalau mau lebih tajam: SKALA = 1 dan antialias: false (juga 60 FPS di uji kubus).
const SKALA = 0.67; // resolusi render dibanding layar
kilat.skala = SKALA;

const renderer = new THREE.WebGPURenderer({
  canvas: kilat.canvas, context: kilat.context, device: kilat.device,
  antialias: true,
  outputBufferType: THREE.UnsignedByteType, // bawaan 16 bit terlalu berat untuk GPU HP
});
await renderer.init();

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

let lebar = 0, tinggi = 0, lalu = 0;
renderer.setAnimationLoop((ms) => {
  if (kilat.lebar !== lebar || kilat.tinggi !== tinggi) {
    ({ lebar, tinggi } = kilat);
    renderer.setSize(lebar, tinggi, false);
    camera.aspect = lebar / tinggi;
    // di layar potret, mundurkan kamera supaya kubusnya tidak terpotong
    camera.position.setLength(Math.max(5, 3.4 / camera.aspect));
    camera.updateProjectionMatrix();
    kilat.catatan = `RENDER: ${lebar}x${tinggi}`;
  }
  // gerak mengikuti waktu, bukan jumlah frame, jadi sama cepat di 30 maupun 60 FPS
  const dt = Math.min((ms - lalu) / 1000, 0.1);
  lalu = ms;
  kubus.rotation.x += dt * 0.6;
  kubus.rotation.y += dt * 0.9;
  renderer.render(scene, camera);
});
