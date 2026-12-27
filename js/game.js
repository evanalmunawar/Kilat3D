// Uji banyak karakter. Modelnya ditulis dengan three.js (karakter.js), lalu diubah menjadi .glb
// saat build (tools/ekspor), jadi HP tinggal memuatnya.
// Tombol di bawah layar: detail model, jumlah karakter, dan gabung mesh.
import * as THREE from "three";
import { pass, renderOutput, rtt } from "three/tsl";
import { fxaa } from "three/addons/tsl/display/FXAANode.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gabung, salin } from "./gabung.js";

const SKALA = 0.67; // resolusi render dibanding layar
const renderer = new THREE.WebGPURenderer({
  canvas: kilat.canvas, context: kilat.context, device: kilat.device, antialias: false,
  outputBufferType: THREE.UnsignedByteType, // bawaan 16 bit terlalu berat untuk GPU HP
});
await renderer.init();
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

const pipa = new THREE.RenderPipeline(renderer);
pipa.outputColorTransform = false;
const adegan = pass(scene, camera, { type: THREE.UnsignedByteType });
pipa.outputNode = fxaa(rtt(renderOutput(adegan, THREE.NoToneMapping, THREE.SRGBColorSpace), null, null, { type: THREE.UnsignedByteType }));

// Waktu menunggu layar (getCurrentTexture) dipisahkan supaya tidak terhitung sebagai kerja CPU
const waktu = () => Deno.core.ops.op_kilat_waktu();
let menunggu = 0;
const ambil = kilat.context.getCurrentTexture;
kilat.context.getCurrentTexture = () => {
  const t = waktu();
  const tekstur = ambil();
  menunggu += waktu() - t;
  return tekstur;
};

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

async function muat(nama, digabung) {
  const file = await loader.parseAsync(Deno.core.ops.op_kilat_aset(nama).buffer, "");
  const mulai = Date.now();
  if (digabung) gabung(file.scene, file.animations);
  let segitiga = 0, mesh = 0;
  file.scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    mesh++;
    segitiga += (o.geometry.index ?? o.geometry.attributes.position).count / 3;
  });
  return { asli: file.scene, clip: file.animations[0], segitiga, mesh, lama: Date.now() - mulai };
}
const model = {};
for (const [nama, berkas] of [["RINGAN", "karakter-ringan.glb"], ["PENUH", "karakter.glb"]]) {
  model[nama] = { YA: await muat(berkas, true), TIDAK: await muat(berkas, false) };
}

// ---------- barisan karakter ----------
const JUMLAH = [1, 3, 5, 10];
const pilihan = { model: "RINGAN", jumlah: 1, gabung: "YA" };
let barisan = [], kolom = 1, baris = 1;
const terpilih = () => model[pilihan.model][pilihan.gabung];
function susun() {
  for (const k of barisan) scene.remove(k.badan);
  kolom = Math.min(pilihan.jumlah, pilihan.jumlah > 5 ? 4 : 3);
  baris = Math.ceil(pilihan.jumlah / kolom);
  const { asli, clip } = terpilih();
  barisan = Array.from({ length: pilihan.jumlah }, (_, i) => {
    const badan = salin(asli); // geometri dan material dipakai bersama, tulangnya disalin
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
let jumlahFrame = 0, totalAnimasi = 0, totalGambar = 0, cpu = "MENGUKUR...";
kilat.ketuk = (x, y) => {
  if (y < 0.8) return;
  if (x < 1 / 3) pilihan.model = pilihan.model === "RINGAN" ? "PENUH" : "RINGAN";
  else if (x < 2 / 3) pilihan.jumlah = JUMLAH[(JUMLAH.indexOf(pilihan.jumlah) + 1) % JUMLAH.length];
  else pilihan.gabung = pilihan.gabung === "YA" ? "TIDAK" : "YA";
  jumlahFrame = totalAnimasi = totalGambar = 0;
  cpu = "MENGUKUR...";
  susun();
};

let lalu = 0, lebar = 0, tinggi = 0;
function gambar(ms) {
  requestAnimationFrame(gambar);
  const dt = Math.min((ms - lalu) / 1000, 0.1);
  lalu = ms;
  kilat.skala = SKALA;
  kilat.tombol = [`MODEL\n${pilihan.model}`, `JUMLAH\n${pilihan.jumlah}`, `GABUNG\n${pilihan.gabung}`];

  if (kilat.lebar !== lebar || kilat.tinggi !== tinggi) {
    ({ lebar, tinggi } = kilat);
    renderer.setSize(lebar, tinggi, false);
    camera.aspect = lebar / tinggi;
    camera.fov = camera.aspect < 0.6 ? 36 : 28;
    camera.updateProjectionMatrix();
    aturKamera();
  }
  const t0 = waktu();
  barisan.forEach(({ badan, mixer }) => {
    mixer.update(dt);
    badan.rotation.y = Math.sin(ms / 4000) * 1.2;
  });
  const t1 = waktu();
  menunggu = 0;
  pipa.render();
  totalAnimasi += t1 - t0;
  totalGambar += waktu() - t1 - menunggu;
  if (++jumlahFrame === 30) {
    cpu = `CPU ANIMASI: ${(totalAnimasi / 30).toFixed(1)} ms\nCPU GAMBAR: ${(totalGambar / 30).toFixed(1)} ms`;
    jumlahFrame = totalAnimasi = totalGambar = 0;
  }

  const m = terpilih();
  kilat.catatan = `RENDER: ${lebar}x${tinggi}\nSEGITIGA: ${m.segitiga * pilihan.jumlah}\nMESH: ${m.mesh * pilihan.jumlah}\n${cpu}`;
}
susun();
requestAnimationFrame(gambar);
