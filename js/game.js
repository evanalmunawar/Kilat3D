// Uji banyak karakter. Modelnya ditulis dengan three.js (karakter.js), lalu diubah menjadi .glb
// saat build (tools/ekspor), jadi HP tinggal memuatnya.
// Tombol di bawah layar: detail model, jumlah karakter, dan anti-aliasing.
import * as THREE from "three";
import { pass, renderOutput, rtt } from "three/tsl";
import { fxaa } from "three/addons/tsl/display/FXAANode.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const SKALA = 0.67; // resolusi render dibanding layar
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

async function muat(nama) {
  const mulai = Date.now();
  const file = await loader.parseAsync(Deno.core.ops.op_kilat_aset(nama).buffer, "");
  let segitiga = 0;
  file.scene.traverseVisible((o) => {
    if (o.isMesh) segitiga += (o.geometry.index ?? o.geometry.attributes.position).count / 3;
  });
  return { asli: file.scene, clip: file.animations[0], segitiga, lama: Date.now() - mulai };
}
const model = { RINGAN: await muat("karakter-ringan.glb"), PENUH: await muat("karakter.glb") };

// ---------- barisan karakter ----------
const JUMLAH = [1, 3, 5, 10];
const pilihan = { model: "RINGAN", jumlah: 1, aa: "MSAA" };
let barisan = [], kolom = 1, baris = 1;

function susun() {
  for (const k of barisan) scene.remove(k.badan);
  kolom = Math.min(pilihan.jumlah, pilihan.jumlah > 5 ? 4 : 3);
  baris = Math.ceil(pilihan.jumlah / kolom);
  const { asli, clip } = model[pilihan.model];
  barisan = Array.from({ length: pilihan.jumlah }, (_, i) => {
    const badan = clone(asli); // geometri dan material dipakai bersama, tulangnya disalin
    const b = Math.floor(i / kolom);
    const diBaris = Math.min(kolom, pilihan.jumlah - b * kolom);
    badan.position.set((i % kolom - (diBaris - 1) / 2) * 0.55, 0, -b * 0.8);
    const mixer = new THREE.AnimationMixer(badan);
    mixer.clipAction(clip).play();
    mixer.update(i * 0.9); // supaya geraknya tidak serempak
    scene.add(badan);
    return { badan, mixer };
  });
  lantai.visible = pilihan.jumlah === 1;
  aturKamera();
}

function aturKamera() {
  // cukup jauh supaya barisan terlebar masih masuk layar potret
  const setengah = ((kolom - 1) * 0.55 + 0.7) / 2;
  const jarak = Math.max(3.8, setengah / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
  camera.position.set(0, 1.05 + (baris - 1) * 0.55, jarak);
  camera.lookAt(0, 0.8, -(baris - 1) * 0.4);
}

// ---------- tombol ----------
kilat.ketuk = (x, y) => {
  if (y < 0.8) return;
  if (x < 1 / 3) pilihan.model = pilihan.model === "RINGAN" ? "PENUH" : "RINGAN";
  else if (x < 2 / 3) pilihan.jumlah = JUMLAH[(JUMLAH.indexOf(pilihan.jumlah) + 1) % JUMLAH.length];
  else return void (pilihan.aa = { FXAA: "MSAA", MSAA: "MATI", MATI: "FXAA" }[pilihan.aa]);
  susun();
};

let lalu = 0, lebar = 0, tinggi = 0;
function gambar(ms) {
  requestAnimationFrame(gambar);
  const dt = Math.min((ms - lalu) / 1000, 0.1);
  lalu = ms;
  kilat.skala = SKALA;
  kilat.tombol = [`MODEL\n${pilihan.model}`, `JUMLAH\n${pilihan.jumlah}`, `AA\n${pilihan.aa}`];

  if (kilat.lebar !== lebar || kilat.tinggi !== tinggi) {
    ({ lebar, tinggi } = kilat);
    msaa.setSize(lebar, tinggi, false);
    polos.setSize(lebar, tinggi, false);
    untukFxaa.setSize(lebar, tinggi, false);
    camera.aspect = lebar / tinggi;
    camera.fov = camera.aspect < 0.6 ? 36 : 28;
    camera.updateProjectionMatrix();
    aturKamera();
  }
  barisan.forEach(({ badan, mixer }) => {
    mixer.update(dt);
    badan.rotation.y = Math.sin(ms / 4000) * 1.2;
  });

  if (pilihan.aa === "FXAA") pipa.render();
  else (pilihan.aa === "MSAA" ? msaa : polos).render(scene, camera);

  const m = model[pilihan.model];
  kilat.catatan = `RENDER: ${lebar}x${tinggi}\nSEGITIGA: ${m.segitiga * pilihan.jumlah}\nDIMUAT DALAM: ${m.lama} ms`;
}
susun();
requestAnimationFrame(gambar);
