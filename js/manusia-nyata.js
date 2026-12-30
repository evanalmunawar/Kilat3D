// manusiaNyata(): anatomi dari mesh dasar MakeHuman (aset CC0), bentuknya diatur dengan angka.
// titik = dasar + jumlah(bobot_i * morph_i). Wajib: umur, tinggi (cm), berat (kg), gender.
// Opsional sama artinya dengan manusia(): 1 = normal, 1.2 = lebih besar, 0.8 = lebih kecil.
import * as THREE from "three";

export const BAWAAN_NYATA = {
  kulit: "#c68e6e",
  etnis: { asia: 1, kaukasia: 0, afrika: 0 },
  otot: 0, // 0..1
  kepala: { lebar: 1, dalam: 1, tinggi: 1 },
  wajah: { bentuk: "oval", dagu: 1, rahang: 1, pipi: 1 },
  mata: { jarak: 1, naik: 0, lebar: 1, buka: 1, miring: 0, warna: "#3d2314" },
  alis: { tebal: 1, naik: 0, warna: null },
  hidung: { panjang: 1, lebar: 1, mancung: 1 },
  mulut: { lebar: 1, tebal: 1, senyum: 0.2, warna: "#9e554f" },
  telinga: { ukuran: 1 },
  leher: { panjang: 1, tebal: 1 },
  bahu: { lebar: 1 },
  dada: { ukuran: 1 }, // hanya wanita 18 tahun ke atas
  pinggang: { lebar: 1 },
  pinggul: { lebar: 1 },
  lengan: { angkat: 12 },
  rambut: { gaya: "pendek", warna: "#1d130d" },
  baju: { warna: "#3d5a80" },
  celana: { warna: "#2b2d38" },
  sepatu: { warna: "#3a241a" },
  morph: {}, // nama morph langsung, mis. { "nose-hump-incr": 0.6 }
  debug: false,
};
const WAJAH = { oval: "head-oval", bulat: "head-round", kotak: "head-square", hati: "head-invertedtriangular", segitiga: "head-triangular" };
const GAYA = ["botak", "pendek", "panjang", "sanggul"];

let data; // dibaca sekali
function baca() {
  if (data) return data;
  const b = Deno.core.ops.op_kilat_aset("manusia.bin");
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true);
  const j = JSON.parse(Array.from(b.subarray(4, 4 + n), (c) => String.fromCharCode(c)).join(""));
  const isi = b.slice(4 + n).buffer;
  const ambil = (T, [awal, panjang]) => new T(isi, awal, panjang);
  return (data = {
    ...j,
    titik: ambil(Float32Array, j.titik), muka: ambil(Uint16Array, j.muka), daerah: ambil(Uint8Array, j.daerah),
    lenganL: ambil(Uint8Array, j.lenganL), lenganR: ambil(Uint8Array, j.lenganR),
    target: Object.fromEntries(Object.entries(j.target).map(([k, [i, d]]) => [k, [ambil(Uint16Array, i), ambil(Int16Array, d)]])),
  });
}

function isian(p) {
  const wajib = ["umur", "tinggi", "berat", "gender"];
  for (const k of wajib) if (p[k] === undefined) throw new Error(`manusiaNyata: "${k}" wajib diisi`);
  if (!["pria", "wanita"].includes(p.gender)) throw new Error(`manusiaNyata: gender harus "pria" atau "wanita"`);
  const h = { ...p };
  for (const k of Object.keys(p))
    if (!wajib.includes(k) && !(k in BAWAAN_NYATA)) throw new Error(`manusiaNyata: "${k}" tidak dikenal; pilih ${Object.keys(BAWAAN_NYATA).join(", ")}`);
  for (const [k, v] of Object.entries(BAWAAN_NYATA)) {
    if (typeof v !== "object" || k === "morph") { h[k] = p[k] ?? v; continue; }
    for (const a of Object.keys(p[k] ?? {}))
      if (!(a in v)) throw new Error(`manusiaNyata: "${k}.${a}" tidak dikenal; pilih ${Object.keys(v).join(", ")}`);
    h[k] = { ...v, ...p[k] };
  }
  if (!WAJAH[h.wajah.bentuk]) throw new Error(`manusiaNyata: wajah.bentuk pilih ${Object.keys(WAJAH).join(", ")}`);
  if (!GAYA.includes(h.rambut.gaya)) throw new Error(`manusiaNyata: rambut.gaya pilih ${GAYA.join(", ")}`);
  return h;
}

const jepit = (v, a, b) => Math.min(Math.max(v, a), b);
// bobot campuran empat kelompok umur
function umurBobot(u) {
  const t = [["baby", 1], ["child", 11], ["young", 25], ["old", 90]];
  if (u <= 1) return { baby: 1 };
  for (let i = 1; i < t.length; i++) {
    const [a, x] = t[i - 1], [b, y] = t[i];
    if (u <= y) return { [a]: (y - u) / (y - x), [b]: (u - x) / (y - x) };
  }
  return { old: 1 };
}

// ---------- bentuk badan: dasar + morph ----------
function bentukTubuh(p, gemuk) {
  const d = baca(), v = Float32Array.from(d.titik);
  const tambah = (nama, w) => {
    if (!w) return;
    const t = d.target[nama];
    if (!t) throw new Error(`morph "${nama}" tidak ada; pilih ${Object.keys(d.target).filter((n) => !n.includes("male")).join(", ")}`);
    const [idx, delta] = t;
    for (let i = 0; i < idx.length; i++)
      for (let k = 0; k < 3; k++) v[idx[i] * 3 + k] += (delta[i * 3 + k] / 1000) * w;
  };
  const g = p.gender === "pria" ? "male" : "female";
  const total = p.etnis.asia + p.etnis.kaukasia + p.etnis.afrika || 1;
  const normal = 100 * (p.umur < 1 ? 0.6 : p.umur < 18 ? 0.75 + 0.053 * p.umur : p.gender === "pria" ? 1.7 : 1.6);
  const jangkung = jepit((p.tinggi - normal) / (normal * 0.12), -1, 1);
  for (const [u, w] of Object.entries(umurBobot(p.umur))) {
    const awal = `universal-${g}-${u}-`;
    tambah(`${awal}averagemuscle-averageweight`, w * Math.max(0, 1 - Math.abs(gemuk) - p.otot));
    tambah(`${awal}averagemuscle-${gemuk > 0 ? "max" : "min"}weight`, w * Math.abs(gemuk));
    tambah(`${awal}maxmuscle-averageweight`, w * p.otot);
    for (const [e, id] of [["asian", "asia"], ["caucasian", "kaukasia"], ["african", "afrika"]])
      tambah(`${e}-${g}-${u}`, (w * p.etnis[id]) / total);
    tambah(`${g}-${u}-averagemuscle-averageweight-${jangkung > 0 ? "max" : "min"}height`, w * Math.abs(jangkung));
  }
  // angka opsional (1 = normal) menjadi pasangan morph -decr / -incr
  const atur = (nama, nilai, skala = 5) => {
    const a = jepit((nilai - 1) * skala, -1.5, 1.5);
    tambah(`${nama}-${a > 0 ? "incr" : "decr"}`, Math.abs(a));
  };
  atur("head-scale-horiz", p.kepala.lebar); atur("head-scale-depth", p.kepala.dalam); atur("head-scale-vert", p.kepala.tinggi);
  tambah(WAJAH[p.wajah.bentuk], 0.8);
  atur("chin-height", p.wajah.dagu); atur("chin-width", p.wajah.rahang, 3); atur("chin-bones", p.wajah.rahang, 3);
  atur("nose-scale-vert", p.hidung.panjang); atur("nose-scale-horiz", p.hidung.lebar); atur("nose-scale-depth", p.hidung.mancung);
  atur("mouth-scale-horiz", p.mulut.lebar); atur("mouth-upperlip-volume", p.mulut.tebal, 3); atur("mouth-lowerlip-volume", p.mulut.tebal, 3);
  tambah(p.mulut.senyum > 0 ? "mouth-angles-up" : "mouth-angles-down", Math.min(Math.abs(p.mulut.senyum), 1));
  atur("measure-neck-circ", p.leher.tebal); atur("measure-neck-height", p.leher.panjang);
  atur("measure-shoulder-dist", p.bahu.lebar); atur("measure-waist-circ", p.pinggang.lebar); atur("measure-hips-circ", p.pinggul.lebar);
  if (p.gender === "wanita" && p.umur >= 18) atur("measure-bust-circ", p.dada.ukuran);
  for (const s of ["l", "r"]) {
    atur(`${s}-eye-scale`, p.mata.lebar); atur(`${s}-eye-height2`, p.mata.buka, 3); atur(`${s}-cheek-volume`, p.wajah.pipi);
    atur(`${s}-ear-scale`, p.telinga.ukuran);
    tambah(`${s}-eye-trans-${p.mata.jarak > 1 ? "out" : "in"}`, Math.min(Math.abs(p.mata.jarak - 1) * 5, 1.5));
    tambah(`${s}-eye-trans-${p.mata.naik > 0 ? "up" : "down"}`, Math.min(Math.abs(p.mata.naik), 1));
    tambah(`${s}-eye-corner2-${p.mata.miring > 0 ? "up" : "down"}`, Math.min(Math.abs(p.mata.miring) / 10, 1.5));
  }
  if (p.gender === "pria" && p.umur >= 17) { tambah("chin-width-incr", 0.4); tambah("chin-bones-incr", 0.4); }
  for (const [n, w] of Object.entries(p.morph)) tambah(n, w);
  return v;
}

// skala ke tinggi yang diminta (meter), telapak di y = 0
function skalakan(v, muka, tinggi) {
  let bawah = Infinity, atas = -Infinity;
  for (const i of muka) { bawah = Math.min(bawah, v[i * 3 + 1]); atas = Math.max(atas, v[i * 3 + 1]); }
  const s = tinggi / 100 / (atas - bawah);
  for (let i = 0; i < v.length; i += 3) { v[i] *= s; v[i + 1] = (v[i + 1] - bawah) * s; v[i + 2] *= s; }
  }
// volume mesh tertutup (m3), dipakai mencocokkan berat (massa jenis tubuh ±1010 kg/m3)
function volume(v, muka) {
  let jumlah = 0;
  for (let q = 0; q < muka.length; q += 4)
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
      const i = muka[q + a] * 3, j = muka[q + b] * 3, k = muka[q + c] * 3;
      jumlah += v[i] * (v[j + 1] * v[k + 2] - v[j + 2] * v[k + 1]) - v[i + 1] * (v[j] * v[k + 2] - v[j + 2] * v[k]) +
        v[i + 2] * (v[j] * v[k + 1] - v[j + 1] * v[k]);
    }
  return Math.abs(jumlah) / 6;
}

const tengah = (v, idx) => [0, 1, 2].map((k) => idx.reduce((a, i) => a + v[i * 3 + k], 0) / idx.length);

// turunkan lengan dari pose dasar ke sudut yang diminta
function pose(v, d, angkat) {
  for (const [s, w] of [["l", d.lenganL], ["r", d.lenganR]]) {
    const bahu = tengah(v, d.sendi[`${s}-shoulder`]), tangan = tengah(v, d.sendi[`${s}-hand`]);
    const dx = tangan[0] - bahu[0], kini = Math.atan2(dx, bahu[1] - tangan[1]);
    const putar = Math.sign(dx) * (angkat * Math.PI) / 180 - kini;
    for (let i = 0; i < w.length; i++) {
      if (!w[i]) continue;
      const t = (putar * w[i]) / 255, c = Math.cos(t), n = Math.sin(t);
      const x = v[i * 3] - bahu[0], y = v[i * 3 + 1] - bahu[1];
      v[i * 3] = bahu[0] + x * c - y * n;
      v[i * 3 + 1] = bahu[1] + x * n + y * c;
    }
  }
}

const normalTitik = (v, muka) => {
  const N = new Float32Array(v.length), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let q = 0; q < muka.length; q += 4) {
    const [i, j, k, l] = muka.subarray(q, q + 4);
    a.fromArray(v, k * 3).sub(c.fromArray(v, i * 3)); b.fromArray(v, l * 3).sub(c.fromArray(v, j * 3));
    a.cross(b);
    for (const t of [i, j, k, l]) { N[t * 3] += a.x; N[t * 3 + 1] += a.y; N[t * 3 + 2] += a.z; }
  }
  for (let i = 0; i < N.length; i += 3) c.fromArray(N, i).normalize().toArray(N, i);
  return N;
};

// pakaian: daerah badan dihaluskan (tanpa detail anatomi) lalu digembungkan
// daerah tiap muka = yang dimiliki paling banyak sudutnya
function daerahMuka(muka, daerah) {
  const hasil = new Uint8Array(muka.length / 4);
  for (let q = 0; q < muka.length; q += 4) {
    const hitung = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) hitung[daerah[muka[q + k]]]++;
    hasil[q / 4] = hitung.indexOf(Math.max(...hitung));
  }
  return hasil;
}

// luruskan garis batas antar daerah (kerah, ujung lengan, pinggang) supaya tidak bergerigi
function rapikanTepi(v, muka, wilayah) {
  const rusuk = new Map();
  for (let q = 0; q < muka.length; q += 4)
    for (let k = 0; k < 4; k++) {
      const a = muka[q + k], b = muka[q + ((k + 1) % 4)], n = Math.min(a, b) * 65536 + Math.max(a, b);
      const lama = rusuk.get(n);
      rusuk.set(n, lama === undefined ? wilayah[q / 4] : lama === wilayah[q / 4] ? -1 : -2);
    }
  const garis = new Map();
  for (const [n, jenis] of rusuk) {
    if (jenis !== -2) continue;
    const a = Math.floor(n / 65536), b = n % 65536;
    for (const [x, y] of [[a, b], [b, a]]) (garis.get(x) ?? garis.set(x, []).get(x)).push(y);
  }
  for (let ulang = 0; ulang < 12; ulang++) {
    const baru = [...garis].filter(([, t]) => t.length === 2)
      .map(([i, [a, b]]) => [i, [0, 1, 2].map((k) => v[i * 3 + k] * 0.4 + (v[a * 3 + k] + v[b * 3 + k]) * 0.3)]);
    for (const [i, r] of baru) v.set(r, i * 3);
  }
}

// Kain tidak mengikuti detail tubuh: jari-jari badan (sudut, tinggi) dirata-ratakan pada kisi kasar,
// lalu tiap titik ditaruh di permukaan halus itu. Puting dan pusar tidak mungkin tercetak.
function kainBadan(v, titik, ketiak, skala, halus) {
  const NS = 36, h = 0.045 * skala;
  let y0 = Infinity, y1 = -Infinity, z0 = 0;
  for (const i of titik) { y0 = Math.min(y0, v[i * 3 + 1]); y1 = Math.max(y1, v[i * 3 + 1]); z0 += v[i * 3 + 2] / titik.length; }
  const NY = Math.ceil((y1 - y0) / h) + 2;
  let kisi = new Float32Array(NS * NY);
  const banyak = new Float32Array(NS * NY);
  const letak = (i) => {
    const x = v[i * 3], z = v[i * 3 + 2] - z0;
    return [(Math.atan2(x, z) / (2 * Math.PI) + 0.5) * NS, (v[i * 3 + 1] - y0) / h, Math.hypot(x, z)];
  };
  for (const i of titik) {
    const [a, b, r] = letak(i), n = (Math.round(a) % NS) + Math.round(b) * NS;
    kisi[n] += r; banyak[n]++;
  }
  kisi = kisi.map((r, n) => (banyak[n] ? r / banyak[n] : 0));
  for (let ulang = 0; ulang < halus; ulang++)
    kisi = kisi.map((r, n) => {
      const a = n % NS, b = Math.floor(n / NS);
      let jumlah = 0, bobot = 0;
      for (let da = -1; da <= 1; da++)
        for (let db = -1; db <= 1; db++) {
          const nilai = kisi[((a + da + NS) % NS) + jepit(b + db, 0, NY - 1) * NS];
          if (nilai) { const w = (2 - Math.abs(da)) * (2 - Math.abs(db)); jumlah += nilai * w; bobot += w; }
        }
      return bobot ? jumlah / bobot : 0;
    });
  const baru = titik.map((i) => {
    const [a, b, r] = letak(i), a0 = Math.floor(a), b0 = Math.floor(b), ta = a - a0, tb = b - b0;
    let jumlah = 0, bobot = 0;
    for (const [da, db, w] of [[0, 0, (1 - ta) * (1 - tb)], [1, 0, ta * (1 - tb)], [0, 1, (1 - ta) * tb], [1, 1, ta * tb]]) {
      const nilai = kisi[((a0 + da) % NS) + jepit(b0 + db, 0, NY - 1) * NS];
      if (nilai) { jumlah += nilai * w; bobot += w; }
    }
    // di bahu permukaannya mendatar, jadi efeknya dipudarkan
    const t = jepit((ketiak - v[i * 3 + 1]) / (0.05 * skala) + 0.5, 0, 1);
    return [i, bobot && r ? 1 + (jumlah / bobot / r - 1) * t : 1];
  });
  for (const [i, k] of baru) { v[i * 3] *= k; v[i * 3 + 2] = z0 + (v[i * 3 + 2] - z0) * k; }
}

// halus = banyaknya perataan kain; lebih kecil = bentuk tubuh lebih terasa
function pakaikan(v, muka, daerah, tinggi, lengan, atas, halus) {
  const tetangga = Array.from({ length: daerah.length }, () => new Set());
  for (let q = 0; q < muka.length; q += 4)
    for (let k = 0; k < 4; k++) {
      const a = muka[q + k], b = muka[q + ((k + 1) % 4)];
      tetangga[a].add(b); tetangga[b].add(a);
    }
  const dalam = [];
  tetangga.forEach((t, i) => daerah[i] && t.size && [...t].every((j) => daerah[j]) && dalam.push(i));
  for (let ulang = 0; ulang < 40; ulang++) {
    const baru = [];
    for (const i of dalam) {
      if (ulang >= 8 && daerah[i] !== 3) continue; // sepatu dihaluskan lebih lama supaya jari kaki hilang
      const r = [0, 0, 0];
      for (const j of tetangga[i]) for (let k = 0; k < 3; k++) r[k] += v[j * 3 + k] / tetangga[i].size;
      baru.push([i, r]);
    }
    for (const [i, r] of baru) v.set(r, i * 3);
  }
  const ketiak = tengah(v, atas)[1] - 0.035 * (tinggi / 170);
  kainBadan(v, dalam.filter((i) => daerah[i] === 1 && !lengan[i]), ketiak, tinggi / 170, halus);
  const N = normalTitik(v, muka), tebal = [0, 0.006, 0.005, 0.011], tepi = new Set(dalam);
  for (let i = 0; i < daerah.length; i++) {
    if (!daerah[i]) continue;
    const t = tebal[daerah[i]] * (tinggi / 170) * (tepi.has(i) ? 1 : 0.5);
    for (let k = 0; k < 3; k++) v[i * 3 + k] += N[i * 3 + k] * t;
  }
  // bersihkan sisa titik tajam yang muncul setelah digembungkan
  const badanSaja = dalam.filter((i) => daerah[i] === 1 && !lengan[i]);
  for (let ulang = 0; ulang < 14; ulang++)
    for (const i of badanSaja) {
      const r = [0, 0, 0];
      for (const j of tetangga[i]) for (let k = 0; k < 3; k++) r[k] += v[j * 3 + k] / tetangga[i].size;
      v.set(r, i * 3);
    }
  kainBadan(v, badanSaja, ketiak, tinggi / 170, halus);
}

// angka acak yang selalu sama, supaya hasil render bisa dibandingkan
const acakan = (benih = 7) => () => ((benih = (benih * 48271) % 2147483647) / 2147483647);

const jadiMesh = (nama, posisi, warna, indeks, opsi = {}, normal) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(posisi, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(warna, 3));
  g.setIndex(indeks);
  if (normal) g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  else g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, ...opsi }));
  m.name = m.nama = nama;
  m.userData.tanpaPeriksa = true; // mata dan helai rambut memang permukaan terpisah
  return m;
};

// ---------- mata, rambut, alis ----------
function bolaMata(pusat, r, warnaIris) {
  const g = new THREE.SphereGeometry(r, 96, 64);
  g.rotateX(Math.PI / 2); // kutub menghadap depan
  const p = g.attributes.position, c = [], iris = new THREE.Color(warnaIris), putih = new THREE.Color("#d8cfc8");
  const hitam = new THREE.Color("#050302"), w = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const sudut = Math.acos(jepit(p.getZ(i) / r, -1, 1));
    if (sudut < 0.17) w.copy(hitam);
    else if (sudut < 0.47) w.copy(iris).multiplyScalar(sudut > 0.42 ? 0.45 : 0.8 + 1.4 * (sudut - 0.17));
    else w.copy(putih);
    c.push(w.r, w.g, w.b);
  }
  g.translate(...pusat);
  return jadiMesh("mata", [...p.array], c, [...g.index.array], { roughness: 0.08, clearcoat: 1 });
}

// helai = pita tipis mengikuti daftar titik
function pita(out, jalur, lebar, warna) {
  const awal = out.p.length / 3, a = new THREE.Vector3(), samping = new THREE.Vector3(), radial = new THREE.Vector3();
  jalur.forEach(([titik, n], i) => {
    a.subVectors(jalur[Math.min(i + 1, jalur.length - 1)][0], jalur[Math.max(i - 1, 0)][0]);
    samping.crossVectors(a, radial.copy(n)).normalize().multiplyScalar((lebar / 2) * (1 - (0.85 * i) / (jalur.length - 1)));
    for (const s of [-1, 1]) {
      out.p.push(titik.x + samping.x * s, titik.y + samping.y * s, titik.z + samping.z * s);
      out.c.push(warna.r, warna.g, warna.b);
      out.n.push(n.x, n.y, n.z); // normal mengikuti kulit di bawahnya supaya cahayanya rata
    }
    if (i) {
      const k = awal + (i - 1) * 2;
      out.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  });
}

// titik kulit terdekat, untuk rambut yang tidak boleh menembus badan
function petaKulit(v, N, muka) {
  const peta = new Map(), s = 0.02;
  for (const i of new Set(muka)) {
    const k = `${Math.floor(v[i * 3] / s)},${Math.floor(v[i * 3 + 1] / s)},${Math.floor(v[i * 3 + 2] / s)}`;
    (peta.get(k) ?? peta.set(k, []).get(k)).push(i);
  }
  return (p) => {
    let hasil = -1, dekat = Infinity;
    const [a, b, c] = [p.x, p.y, p.z].map((x) => Math.floor(x / s));
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++)
          for (const i of peta.get(`${a + x},${b + y},${c + z}`) ?? []) {
            const j = (v[i * 3] - p.x) ** 2 + (v[i * 3 + 1] - p.y) ** 2 + (v[i * 3 + 2] - p.z) ** 2;
            if (j < dekat) { dekat = j; hasil = i; }
          }
    return hasil;
  };
}

function rambutDanAlis(p, v, N, muka, mata, puncak) {
  const acak = acakan(), [kiri, kanan] = mata;
  const E = kiri.pusat.map((x, k) => (x + kanan.pusat[k]) / 2), tk = puncak - E[1]; // mata ke ubun-ubun
  const tengahZ = E[2] - tk * 0.75;
  // tinggi garis rambut: tinggi di dahi, turun di belakang
  const garis = (x, z) => {
    const f = jepit((z - tengahZ) / (tk * 0.75), -1, 1);
    return E[1] + tk * (f > 0 ? 0.12 + 0.46 * f ** 0.6 : 0.12 + 0.65 * f) - (f > 0 ? Math.abs(x) * 0.1 : 0);
  };
  const diKepala = (i) => v[i * 3 + 1] > garis(v[i * 3], v[i * 3 + 2]);
  const rambut = { p: [], c: [], n: [], i: [] }, alis = { p: [], c: [], n: [], i: [] };
  const dasar = new THREE.Color(p.rambut.warna), warnaHelai = () => dasar.clone().multiplyScalar(0.7 + acak() * 0.8);
  const terdekat = petaKulit(v, N, muka);
  const vek = (arr, i) => new THREE.Vector3().fromArray(arr, i * 3);

  if (p.rambut.gaya !== "botak") {
    const segitiga = [], luas = [];
    let total = 0;
    for (let q = 0; q < muka.length; q += 4)
      for (const t of [[0, 1, 2], [0, 2, 3]]) {
        const idx = t.map((k) => muka[q + k]);
        if (!idx.every(diKepala)) continue;
        const [a, b, c] = idx.map((i) => vek(v, i));
        total += b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
        segitiga.push(idx); luas.push(total);
      }
    const panjang = p.rambut.gaya === "panjang", sanggul = p.rambut.gaya === "sanggul";
    const jumlah = panjang ? 12000 : 14000, ruas = panjang ? 22 : 8;
    const simpul = new THREE.Vector3(0, E[1] + tk * 0.2, E[2] - tk * 1.75);
    for (let h = 0; h < jumlah; h++) {
      const r = acak() * total;
      let lo = 0, hi = luas.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (luas[m] < r) lo = m + 1; else hi = m; }
      let a = acak(), b = acak();
      if (a + b > 1) { a = 1 - a; b = 1 - b; }
      const campur = (arr) => {
        const [x, y, z] = segitiga[lo].map((i) => vek(arr, i));
        return x.multiplyScalar(1 - a - b).add(y.multiplyScalar(a)).add(z.multiplyScalar(b));
      };
      const titik = campur(v), n = campur(N).normalize(), tinggiHelai = 0.002 + acak() * (panjang ? 0.012 : 0.011);
      titik.addScaledVector(n, 0.001);
      const sisi = Math.sign(titik.x - 0.012) || 1; // belahan sedikit ke samping
      const jalur = [[titik.clone(), n.clone()]];
      const L = panjang ? 0.3 + acak() * 0.12 : sanggul ? titik.distanceTo(simpul) : 0.03 + acak() * 0.035;
      let arah = new THREE.Vector3(sisi * 0.8, -0.3, -0.6);
      for (let s = 1; s <= ruas; s++) {
        if (sanggul) arah.subVectors(simpul, titik).normalize();
        else if (panjang) arah.add(new THREE.Vector3(0, -0.35, -0.05)).normalize();
        else arah = new THREE.Vector3(sisi * 0.7, -0.45, titik.z > E[2] - tk * 0.5 ? -0.15 : -0.1).normalize();
        const langkah = arah.clone();
        if (!panjang) {
          const n0 = jalur[s - 1][1];
          langkah.addScaledVector(n0, -langkah.dot(n0)).normalize();
        }
        titik.addScaledVector(langkah, L / ruas);
        const k = terdekat(titik);
        let nk = jalur[s - 1][1];
        if (k >= 0) {
          nk = vek(N, k);
          const tembus = tinggiHelai - titik.clone().sub(vek(v, k)).dot(nk);
          // rambut pendek selalu ditarik ke jarak helainya; rambut panjang hanya didorong keluar
          if (tembus > 0 || !panjang) titik.addScaledVector(nk, tembus);
        }
        // jangan menutupi wajah
        if (titik.z > E[2] - tk * 0.35 && titik.y < garis(titik.x, titik.z) && Math.abs(titik.x) < tk * 0.72) {
          if (!panjang) break; // helai pendek berhenti di garis rambut, tidak dipindah (supaya tidak mencuat)
          titik.x = sisi * tk * 0.72;
        }
        jalur.push([titik.clone(), nk]);
      }
      if (jalur.length > 1) pita(rambut, jalur, panjang ? 0.0016 : 0.0017, warnaHelai());
    }
    if (sanggul) for (let h = 0; h < 2500; h++) {
      const n = new THREE.Vector3(acak() - 0.5, acak() - 0.5, acak() - 0.5).normalize(), jalur = [];
      const putar = new THREE.Vector3(acak() - 0.5, acak() - 0.5, acak() - 0.5).normalize();
      for (let s = 0; s < 7; s++) {
        const m = n.clone().applyAxisAngle(putar, s * 0.22);
        jalur.push([simpul.clone().addScaledVector(m, tk * 0.36), m]);
      }
      pita(rambut, jalur, 0.0016, warnaHelai());
    }
  }

  // alis: helai pendek di sepanjang lengkung di atas tiap mata
  const cahaya = new THREE.Raycaster(), kulit = new THREE.BufferGeometry();
  const idx = [];
  for (let q = 0; q < muka.length; q += 4) idx.push(muka[q], muka[q + 1], muka[q + 2], muka[q], muka[q + 2], muka[q + 3]);
  kulit.setAttribute("position", new THREE.BufferAttribute(v, 3));
  // hanya segitiga di sekitar dahi yang diuji sinar
  kulit.setIndex(idx.filter((_, i) => Math.abs(v[idx[i - (i % 3)] * 3 + 1] - E[1]) < 0.06 && v[idx[i - (i % 3)] * 3 + 2] > tengahZ));
  const bidang = new THREE.Mesh(kulit, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const warnaAlis = new THREE.Color(p.alis.warna ?? p.rambut.warna).multiplyScalar(0.9);
  for (const m of mata) {
    const s = Math.sign(m.pusat[0]), r = m.r;
    for (let h = 0; h < 260; h++) {
      const t = acak(), x = m.pusat[0] + s * r * (-1.15 + 2.6 * t);
      const tebal = r * (p.gender === "pria" ? 0.5 : 0.34) * p.alis.tebal * (1 - 0.7 * t);
      const y = m.pusat[1] + r * (1.08 + p.alis.naik * 0.3 + 0.28 * Math.sin(Math.PI * Math.min(t * 1.1, 1))) + (acak() - 0.5) * tebal;
      const jalur = [];
      for (let k = 0; k < 4; k++) {
        const px = x + s * k * 0.0016, py = y + k * 0.0011 * (1 - 1.8 * t);
        cahaya.set(new THREE.Vector3(px, py, E[2] + 0.2), new THREE.Vector3(0, 0, -1));
        const kena = cahaya.intersectObject(bidang)[0];
        if (kena) {
          const n = kena.face.normal.clone();
          if (n.z < 0) n.negate();
          jalur.push([kena.point.clone().addScaledVector(n, 0.0006), n]);
        }
      }
      if (jalur.length > 1) pita(alis, jalur, 0.00045, warnaAlis);
    }
  }
  return { rambut, alis, diKepala };
}

const WARNA_DEBUG = { kulit: "#e6b34a", baju: "#2f80ed", celana: "#35b37e", sepatu: "#f2711c" };

export function manusiaNyata(spec) {
  const p = isian(spec), d = baca(), muka = d.muka, tinggi = p.tinggi / 100;
  // cari campuran gemuk/kurus yang volumenya cocok dengan berat
  const coba = (g) => {
    const v = bentukTubuh(p, g);
    skalakan(v, muka, p.tinggi);
    return { v };
  };
  let lo = -1, hi = 1.4, hasil;
  for (let i = 0; i < 9; i++) {
    const g = (lo + hi) / 2;
    hasil = coba(g);
    if (volume(hasil.v, muka) * 1010 > p.berat) hi = g; else lo = g;
  }
  const { v } = hasil, beratJadi = volume(v, muka) * 1010;
  pose(v, d, p.lengan.angkat);
  const bola = [d.mataL, d.mataR].map((idx) => {
    const pusat = tengah(v, idx);
    const r = idx.reduce((a, i) => a + Math.hypot(v[i * 3] - pusat[0], v[i * 3 + 1] - pusat[1], v[i * 3 + 2] - pusat[2]), 0) / idx.length;
    return { pusat, r };
  });
  // bibir = titik yang digerakkan morph tebal bibir
  const bibir = new Float32Array(d.daerah.length);
  for (const n of ["mouth-upperlip-volume-incr", "mouth-lowerlip-volume-incr"]) {
    const [idx, delta] = d.target[n];
    const besar = idx.reduce((m, _, i) => Math.max(m, Math.hypot(delta[i * 3], delta[i * 3 + 1], delta[i * 3 + 2])), 0);
    idx.forEach((t, i) => (bibir[t] = Math.max(bibir[t], Math.hypot(delta[i * 3], delta[i * 3 + 1], delta[i * 3 + 2]) / besar)));
  }
  pakaikan(v, muka, d.daerah, p.tinggi, d.daerah.map((_, i) => (d.lenganL[i] + d.lenganR[i] > 60 ? 1 : 0)), d.sendi["l-shoulder"], p.gender === "wanita" && p.umur >= 18 ? 2 : 6);
  const wilayah = daerahMuka(muka, d.daerah);
  rapikanTepi(v, muka, wilayah);
  const N = normalTitik(v, muka);
  const { rambut, alis, diKepala } = rambutDanAlis(p, v, N, muka, bola, tinggi);

  // warna per titik
  const acak = acakan(3), c = (w) => new THREE.Color(w);
  const kulit = c(p.kulit), merah = c("#b4584a"), warnaBibir = c(p.mulut.warna), kulitRambut = c(p.rambut.warna);
  const [mk, mn] = bola, E = mk.pusat.map((x, k) => (x + mn.pusat[k]) / 2), r = mk.r;
  const rona = [[-2.3 * r, E[1] - 2.6 * r], [2.3 * r, E[1] - 2.6 * r], [0, E[1] - 2.3 * r]];
  const warnaKulit = [], warnaRambutKulit = p.rambut.gaya !== "botak";
  for (let i = 0; i < d.daerah.length; i++) {
    const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2], w = kulit.clone();
    if (z > E[2] - 0.04) for (const [a, b] of rona) w.lerp(merah, 0.22 * Math.max(0, 1 - Math.hypot(x - a, y - b) / (1.8 * r)));
    w.lerp(warnaBibir, jepit((bibir[i] - 0.25) * 2.5, 0, 0.9) * (z > E[2] - 0.03 ? 1 : 0));
    if (warnaRambutKulit && diKepala(i)) w.lerp(kulitRambut, 0.9);
    w.multiplyScalar(0.96 + acak() * 0.08);
    warnaKulit.push(w.r, w.g, w.b);
  }
  const bagianBadan = ["kulit", "baju", "celana", "sepatu"].map((nama, n) => {
    const peta = new Map(), pos = [], nor = [], war = [], indeks = [];
    const tetap = n && c(p[nama].warna);
    const titik = (i) => {
      if (!peta.has(i)) {
        peta.set(i, peta.size);
        pos.push(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
        if (p.debug) war.push(...c(WARNA_DEBUG[nama]).toArray());
        else war.push(...(tetap ? tetap.toArray() : warnaKulit.slice(i * 3, i * 3 + 3)));
      }
      return peta.get(i);
    };
    for (let q = 0; q < muka.length; q += 4) {
      const idx = muka.subarray(q, q + 4);
      if (wilayah[q / 4] !== n) continue;
      const [a, b, e, f] = [...idx].map(titik);
      indeks.push(a, b, e, a, e, f);
    }
    const bahan = n ? { roughness: n === 3 ? 0.4 : 0.9 } : { roughness: 0.55, sheen: 0.3, sheenColor: c("#ff9d80") };
    return jadiMesh(nama, pos, war, indeks, bahan, nor);
  });
  const helai = [["rambut", rambut], ["alis", alis]].filter(([, x]) => x.i.length)
    .map(([nama, x]) => jadiMesh(nama, x.p, x.c, x.i, { roughness: 0.45, side: THREE.DoubleSide }, x.n));
  const daftar = [...bagianBadan, ...bola.map((m) => bolaMata(m.pusat, m.r, p.mata.warna)), ...helai];

  daftar.laporan = [
    `manusiaNyata: ${p.gender}, ${p.umur} th, ${p.tinggi} cm, diminta ${p.berat} kg, volume badan setara ${beratJadi.toFixed(1)} kg`,
    ...(Math.abs(beratJadi - p.berat) > p.berat * 0.05 ? ["  PERHATIKAN: berat itu di luar jangkauan morph untuk umur dan tinggi ini"] : []),
    `bagian: ${[...new Set(daftar.map((m) => m.nama))].join(", ")}`,
  ].join("\n");
  // titik siap pakai di permukaan kulit (untuk kulitKenyal)
  const permukaan = (x, y) => {
    let z = -Infinity, hampir = Infinity, hasil;
    for (let i = 0; i < d.daerah.length; i++) {
      if (d.daerah[i]) continue;
      const j = Math.hypot(v[i * 3] - x, v[i * 3 + 1] - y);
      if (v[i * 3 + 2] > E[2] - 0.04 && (j < 0.008 ? v[i * 3 + 2] > z : z === -Infinity && j < hampir)) {
        hampir = j; hasil = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
        if (j < 0.008) z = v[i * 3 + 2];
      }
    }
    return hasil;
  };
  daftar.titik = {
    pipiKiri: permukaan(2.3 * r, E[1] - 2.6 * r), pipiKanan: permukaan(-2.3 * r, E[1] - 2.6 * r),
    hidung: permukaan(0, E[1] - 2.3 * r), dahi: permukaan(0, E[1] + 2.5 * r), dagu: permukaan(0, E[1] - 6 * r),
  };
  const dekat = (nama, y, jarak, x = 0) => ({ nama, dari: [x * jarak, y, E[2] + jarak], lihat: [0, y, E[2] - 0.02], fov: 30 });
  daftar.kamera = {
    badan: [dekat("depan", tinggi / 2, tinggi * 2.2), dekat("miring", tinggi / 2, tinggi * 1.9, 0.8)],
    wajah: [dekat("wajah", E[1] - r, r * 46), dekat("wajah miring", E[1] - r, r * 40, 0.9)],
    mata: [dekat("mata", E[1], r * 16)],
  };
  return daftar;
}
