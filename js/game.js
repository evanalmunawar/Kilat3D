// Adu karakter: rakitan three.js (karakter.js) vs file .glb dari karakter yang sama.
// Tombol di bawah layar: ganti model, anti-aliasing, dan resolusi.
import * as THREE from "three";
import { pass, renderOutput, rtt } from "three/tsl";
import { fxaa } from "three/addons/tsl/display/FXAANode.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buatKarakter } from "./karakter.js";

// ---------- renderer: tiap mode AA punya renderer sendiri (berbagi bikin warnanya salah) ----------
const [msaa, polos, untukFxaa] = await Promise.all([true, false, false].map(async (antialias) => {
  const r = new THREE.WebGPURenderer({
    canvas: kilat.canvas, context: kilat.context, device: kilat.device, antialias,
    outputBufferType: THREE.UnsignedByteType, // bawaan 16 bit terlalu berat untuk GPU HP
  });
  await r.init();
  return r;
}));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0d24);
const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 30);
camera.position.set(0.6, 1.05, 3.8);
camera.lookAt(0, 0.8, 0);
scene.add(new THREE.HemisphereLight("#ffffff", "#c3adb2", 2));
const matahari = new THREE.DirectionalLight("#fff2e6", 1.25);
matahari.position.set(0.8, 2.3, 2.6);
const tepi = new THREE.DirectionalLight("#aab8ff", 1.2);
tepi.position.set(-2, 1.8, -2);
const lantai = new THREE.Mesh(new THREE.CircleGeometry(0.55, 96), new THREE.MeshStandardMaterial({ color: "#b4bac8" }));
lantai.rotation.x = -Math.PI / 2;
lantai.position.y = -0.002;
scene.add(matahari, tepi, lantai);

const pipa = new THREE.RenderPipeline(untukFxaa);
pipa.outputColorTransform = false;
const adegan = pass(scene, camera, { type: THREE.UnsignedByteType });
pipa.outputNode = fxaa(rtt(renderOutput(adegan, THREE.NoToneMapping, THREE.SRGBColorSpace), null, null, { type: THREE.UnsignedByteType }));

// ---------- model ----------
function pasang({ model, clip }) {
  let segitiga = 0, mesh = 0;
  model.traverseVisible((o) => {
    if (!o.isMesh) return;
    mesh++;
    segitiga += (o.geometry.index ?? o.geometry.attributes.position).count / 3;
  });
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(clip).play();
  scene.add(model);
  return { model, mixer, segitiga, mesh };
}

// Tanpa browser tidak ada createImageBitmap, jadi tekstur GLB didekode oleh Rust
const loader = new GLTFLoader();
loader.register((parser) => ({
  name: "KILAT_gambar",
  async loadTexture(i) {
    const gambar = parser.json.images[parser.json.textures[i].source];
    const isi = await parser.getDependency("bufferView", gambar.bufferView);
    const data = Deno.core.ops.op_kilat_gambar(new Uint8Array(isi));
    const ukuran = new DataView(data.buffer, data.byteOffset);
    const t = new THREE.DataTexture(data.slice(8), ukuran.getUint32(0, true), ukuran.getUint32(4, true));
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  },
}));

let awalMuat = Date.now();
const file = await loader.parseAsync(Deno.core.ops.op_kilat_aset("karakter.glb").buffer, "");
const model = { GLB: pasang({ model: file.scene, clip: file.animations[0] }) };
const lama = { GLB: Date.now() - awalMuat };

// Versi rakitan baru dibangun saat pertama dipilih, karena butuh beberapa detik.
// Canvas 2D tidak ada di sini, jadi gambar wajahnya dipinjam dari tekstur GLB.
function rakit() {
  const kosong = new Proxy(function () {}, { get: () => kosong, apply: () => kosong, set: () => true });
  const mulai = Date.now();
  const hasil = buatKarakter({ createElement: () => ({ getContext: () => kosong }) });
  hasil.model.traverse((o) => {
    if (!o.material?.map) return;
    const peta = model.GLB.model.getObjectByName(o.name)?.material.map;
    o.material.map = peta;
    if (o.material.emissiveMap) o.material.emissiveMap = peta;
  });
  lama["THREE.JS"] = Date.now() - mulai;
  return pasang(hasil);
}

// ---------- tombol ----------
const pilihan = { model: "GLB", aa: "MSAA", res: 0.67 };
let bangun = 0; // hitung mundur, supaya tulisan "MEMBANGUN" sempat tampil dulu
kilat.ketuk = (x, y) => {
  if (y < 0.8 || bangun) return;
  if (x < 1 / 3) {
    pilihan.model = pilihan.model === "GLB" ? "THREE.JS" : "GLB";
    if (!model[pilihan.model]) bangun = 75;
  } else if (x < 2 / 3) {
    pilihan.aa = { MSAA: "FXAA", FXAA: "MATI", MATI: "MSAA" }[pilihan.aa];
  } else {
    pilihan.res = pilihan.res === 1 ? 0.67 : 1;
  }
};

let lalu = 0, lebar = 0, tinggi = 0;
function gambar(ms) {
  requestAnimationFrame(gambar);
  const dt = Math.min((ms - lalu) / 1000, 0.1);
  lalu = ms;
  kilat.skala = pilihan.res;
  kilat.tombol = [`MODEL\n${pilihan.model}`, `AA\n${pilihan.aa}`, `RES\n${Math.round(pilihan.res * 100)}%`];
  if (bangun && --bangun === 0) {
    model[pilihan.model] = rakit();
    kilat.pungut = true; // perakitan menyisakan banyak sampah memori
  }

  if (kilat.lebar !== lebar || kilat.tinggi !== tinggi) {
    ({ lebar, tinggi } = kilat);
    msaa.setSize(lebar, tinggi, false);
    polos.setSize(lebar, tinggi, false);
    untukFxaa.setSize(lebar, tinggi, false);
    camera.aspect = lebar / tinggi;
    camera.fov = camera.aspect < 0.6 ? 36 : 28;
    camera.updateProjectionMatrix();
  }
  for (const [nama, m] of Object.entries(model)) {
    m.model.visible = nama === pilihan.model && !bangun;
    if (!m.model.visible) continue;
    m.mixer.update(dt);
    m.model.rotation.y = Math.sin(ms / 4000) * 1.2;
  }

  if (pilihan.aa === "FXAA") pipa.render();
  else (pilihan.aa === "MSAA" ? msaa : polos).render(scene, camera);

  kilat.catatan = bangun
    ? "MEMBANGUN MODEL, TUNGGU..."
    : `RENDER: ${lebar}x${tinggi}\nSEGITIGA: ${model[pilihan.model].segitiga}\nMESH: ${model[pilihan.model].mesh}\nSIAP DALAM: ${lama[pilihan.model]} ms`;
}
requestAnimationFrame(gambar);
