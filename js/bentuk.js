// Bentuk dari matematika (SDF). Tiap bentuk tahu jarak sebuah titik ke permukaannya (negatif = di
// dalam), warnanya, dan kotak pembatasnya. 1 satuan = 1 meter, y ke atas, depan = +z.
import * as THREE from "three";
export { THREE };

const bentuk = (jarak, warna, min, max) => ({ jarak, warna, min, max });
const rgb = (w) => new THREE.Color(w).toArray();
const dasar = (jarak, w, min, max) => {
  const c = rgb(w ?? "#c8c8c8");
  return bentuk(jarak, () => c, min, max);
};
const jepit = (v, a, b) => Math.min(Math.max(v, a), b);

export function bola(pusat, r, { warna } = {}) {
  const [cx, cy, cz] = pusat;
  return dasar((x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r, warna,
    pusat.map((v) => v - r), pusat.map((v) => v + r));
}

/** Batang berujung bulat dari titik a ke b; r2 = jari-jari di ujung b */
export function kapsul(a, b, r, { r2 = r, warna } = {}) {
  const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az;
  const panjang2 = dx * dx + dy * dy + dz * dz || 1, besar = Math.max(r, r2);
  return dasar((x, y, z) => {
    const t = jepit(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / panjang2, 0, 1);
    return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - (r + (r2 - r) * t);
  }, warna, a.map((v, i) => Math.min(v, b[i]) - besar), a.map((v, i) => Math.max(v, b[i]) + besar));
}

export function kotak(pusat, ukuran, { bulat = 0, warna } = {}) {
  const [cx, cy, cz] = pusat, [hx, hy, hz] = ukuran.map((v) => v / 2);
  return dasar((x, y, z) => {
    const qx = Math.abs(x - cx) - hx + bulat, qy = Math.abs(y - cy) - hy + bulat, qz = Math.abs(z - cz) - hz + bulat;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - bulat;
  }, warna, pusat.map((v, i) => v - ukuran[i] / 2), pusat.map((v, i) => v + ukuran[i] / 2));
}

/** Tabung berujung rata dari titik a ke b; bulat = tumpulkan tepinya */
export function silinder(a, b, r, { bulat = 0, warna } = {}) {
  const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az;
  const panjang = Math.hypot(dx, dy, dz) || 1e-9, ux = dx / panjang, uy = dy / panjang, uz = dz / panjang;
  return dasar((x, y, z) => {
    const t = (x - ax) * ux + (y - ay) * uy + (z - az) * uz;
    const samping = Math.hypot(x - ax - ux * t, y - ay - uy * t, z - az - uz * t) - r + bulat;
    const ujung = Math.abs(t - panjang / 2) - panjang / 2 + bulat;
    return Math.hypot(Math.max(samping, 0), Math.max(ujung, 0)) + Math.min(Math.max(samping, ujung), 0) - bulat;
  }, warna,
  // kotak pembatas pas: lebar lingkaran ujung tergantung arah sumbu
  a.map((v, i) => Math.min(v, b[i]) - r * Math.sqrt(Math.max(0, 1 - [ux, uy, uz][i] ** 2))),
  a.map((v, i) => Math.max(v, b[i]) + r * Math.sqrt(Math.max(0, 1 - [ux, uy, uz][i] ** 2))));
}

/** Cincin: r = jari-jari lingkaran, tebal = jari-jari batangnya, sumbu = arah lubang */
export function torus(pusat, r, tebal, { sumbu = "y", warna } = {}) {
  const s = "xyz".indexOf(sumbu);
  if (s < 0) throw new Error(`torus: sumbu harus "x", "y", atau "z"`);
  const [u, v] = [(s + 1) % 3, (s + 2) % 3];
  return dasar((x, y, z) => {
    const p = [x - pusat[0], y - pusat[1], z - pusat[2]];
    return Math.hypot(Math.hypot(p[u], p[v]) - r, p[s]) - tebal;
  }, warna,
  pusat.map((c, i) => c - (i === s ? tebal : r + tebal)), pusat.map((c, i) => c + (i === s ? tebal : r + tebal)));
}

// ---------- memindahkan, memutar, menggandakan ----------
export function geser(s, [dx, dy, dz]) {
  const d = [dx, dy, dz];
  return bentuk((x, y, z) => s.jarak(x - dx, y - dy, z - dz), (x, y, z) => s.warna(x - dx, y - dy, z - dz),
    s.min.map((v, i) => v + d[i]), s.max.map((v, i) => v + d[i]));
}

/** Putar dalam derajat terhadap sumbu x, y, z. Porosnya titik tengah bentuk kalau tidak disebut. */
export function putar(s, derajat, poros = s.min.map((v, i) => (v + s.max[i]) / 2)) {
  const euler = new THREE.Euler(...derajat.map(THREE.MathUtils.degToRad));
  const m = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(euler)).elements;
  const [px, py, pz] = poros;
  // balikan rotasi = transposnya
  const asal = (x, y, z) => {
    const a = x - px, b = y - py, c = z - pz;
    return [px + m[0] * a + m[1] * b + m[2] * c, py + m[3] * a + m[4] * b + m[5] * c, pz + m[6] * a + m[7] * b + m[8] * c];
  };
  const kotakBaru = new THREE.Box3();
  for (let i = 0; i < 8; i++) {
    const v = new THREE.Vector3(...[0, 1, 2].map((k) => ((i >> k) & 1 ? s.max[k] : s.min[k]) - poros[k]));
    kotakBaru.expandByPoint(v.applyEuler(euler).add(new THREE.Vector3(...poros)));
  }
  return bentuk((x, y, z) => s.jarak(...asal(x, y, z)), (x, y, z) => s.warna(...asal(x, y, z)),
    kotakBaru.min.toArray(), kotakBaru.max.toArray());
}

/** Bentuk plus bayangannya di seberang bidang (sumbu "x" = kiri-kanan) */
export function cermin(s, sumbu = "x") {
  const n = "xyz".indexOf(sumbu);
  if (n < 0) throw new Error(`cermin: sumbu harus "x", "y", atau "z"`);
  const balik = (p) => p.map((v, i) => (i === n ? -v : v));
  const lawan = bentuk((x, y, z) => s.jarak(...balik([x, y, z])), (x, y, z) => s.warna(...balik([x, y, z])),
    s.min.map((v, i) => (i === n ? -s.max[i] : v)), s.max.map((v, i) => (i === n ? -s.min[i] : v)));
  return gabung(s, lawan);
}

/** `jumlah` salinan, masing-masing bergeser `langkah` dari sebelumnya */
export const ulang = (s, jumlah, langkah) =>
  gabung(...Array.from({ length: jumlah }, (_, i) => geser(s, langkah.map((v) => v * i))));

// ---------- menyambung tanpa menghitung posisi ----------
const SISI = { kanan: [0, 1], kiri: [0, -1], atas: [1, 1], bawah: [1, -1], depan: [2, 1], belakang: [2, -1] };
const sisiDari = (nama) => {
  if (!SISI[nama]) throw new Error(`sisi "${nama}" tidak ada; pilih ${Object.keys(SISI).join(", ")}`);
  return SISI[nama];
};

/** Koordinat titik tengah salah satu sisi kotak pembatas sebuah bentuk */
export function titik(s, sisi, geserkan = [0, 0, 0]) {
  const [n, arah] = sisiDari(sisi);
  return s.min.map((v, i) => (i === n ? (arah > 0 ? s.max[i] : v) : (v + s.max[i]) / 2) + geserkan[i]);
}

// titik-titik di permukaan sebuah bentuk, untuk mencari tempat ia mulai bersentuhan
function permukaan(s, n = 28) {
  const h = s.max.map((v, i) => (v - s.min[i]) / n), titikTitik = [], e = 1e-4;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++)
      for (let k = 0; k <= n; k++) {
        const p = [i, j, k].map((v, a) => s.min[a] + v * h[a]);
        const d = s.jarak(...p);
        if (Math.abs(d) > Math.max(...h)) continue;
        const g = [0, 1, 2].map((a) => s.jarak(...p.map((v, b) => (a === b ? v + e : v))) - d);
        const panjang = Math.hypot(...g) || 1;
        titikTitik.push(p.map((v, a) => v - (g[a] / panjang) * d));
      }
  return titikTitik;
}

/**
 * Pindahkan `benda` sampai menempel pada `sisi` milik `ke`, mengikuti permukaannya (lengkung juga bisa).
 * Di dua sumbu lain benda diletakkan di tengah `ke`, lalu digeser `geser`. masuk = seberapa dalam tertanam.
 */
export function tempel(benda, sisi, ke, { geser: tambah = [0, 0, 0], masuk = 0.004 } = {}) {
  const [n, arah] = sisiDari(sisi);
  // mulai tepat di luar kotak pembatas `ke`, lalu maju sampai bersentuhan
  const awal = [0, 1, 2].map((i) => {
    if (i !== n) return (ke.min[i] + ke.max[i] - benda.min[i] - benda.max[i]) / 2 + tambah[i];
    return arah > 0 ? ke.max[i] - benda.min[i] + 0.01 : ke.min[i] - benda.max[i] - 0.01;
  });
  const titikTitik = permukaan(benda).map((p) => p.map((v, i) => v + awal[i]));
  const batas = ke.max[n] - ke.min[n] + benda.max[n] - benda.min[n] + 0.1;
  let maju = 0;
  for (let ulangan = 0; ulangan < 100; ulangan++) {
    let celah = Infinity;
    for (const p of titikTitik) {
      const q = [p[0], p[1], p[2]];
      q[n] -= arah * maju;
      celah = Math.min(celah, ke.jarak(q[0], q[1], q[2]));
    }
    if (celah < 1e-4) break;
    maju += celah;
    if (maju > batas) throw new Error(`tempel: benda tidak mengenai apa pun di sisi ${sisi}; periksa geser`);
  }
  // baru ditanam setelah bersentuhan, supaya dinding tipis tidak ditembus
  const d = awal.slice();
  d[n] -= arah * (maju + masuk);
  return geser(benda, d);
}

/** Gabungkan dengan sambungan melebur selebar k meter (0 = tajam) */
export function lebur(k, ...isi) {
  const min = [0, 1, 2].map((i) => Math.min(...isi.map((s) => s.min[i])) - k / 4);
  const max = [0, 1, 2].map((i) => Math.max(...isi.map((s) => s.max[i])) + k / 4);
  const jarak = (x, y, z) => {
    let d = isi[0].jarak(x, y, z);
    for (let i = 1; i < isi.length; i++) {
      const e = isi[i].jarak(x, y, z);
      const h = k > 0 ? Math.max(k - Math.abs(d - e), 0) / k : 0;
      d = Math.min(d, e) - (h * h * k) / 4;
    }
    return d;
  };
  // warna mengikuti bagian terdekat, bercampur di daerah leburan
  const warna = (x, y, z) => {
    const d = isi.map((s) => s.jarak(x, y, z)), dekat = Math.min(...d);
    const bobot = d.map((v) => Math.max(0, 1 - (v - dekat) / (k / 2 || 1e-4)) ** 2);
    const total = bobot.reduce((a, b) => a + b, 0), c = [0, 0, 0];
    isi.forEach((s, i) => {
      if (!bobot[i]) return;
      s.warna(x, y, z).forEach((v, j) => (c[j] += (v * bobot[i]) / total));
    });
    return c;
  };
  return bentuk(jarak, warna, min, max);
}

export const gabung = (...isi) => lebur(0, ...isi);

/** Lubangi atau potong a dengan b */
export const potong = (a, b) =>
  bentuk((x, y, z) => Math.max(a.jarak(x, y, z), -b.jarak(x, y, z)), a.warna, a.min, a.max);

/** Ubah bentuk menjadi mesh three.js (surface nets). detail = ukuran voxel dalam meter. */
export function jadikanMesh(s, { detail, kilap = 0.6 } = {}) {
  const h = detail ?? Math.max(...s.max.map((v, i) => v - s.min[i])) / 150;
  const awal = s.min.map((v) => v - 2 * h);
  const [nx, ny, nz] = s.max.map((v, i) => Math.ceil((v + 2 * h - awal[i]) / h) + 1);
  if (nx * ny * nz > 12e6) throw new Error(`detail ${h} terlalu halus (${nx}x${ny}x${nz} voxel), perbesar detail`);

  const nilai = new Float32Array(nx * ny * nz);
  for (let k = 0, n = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) nilai[n++] = s.jarak(awal[0] + i * h, awal[1] + j * h, awal[2] + k * h);

  // satu titik di tiap sel yang dilewati permukaan
  const langkah = [1, nx, nx * ny], sel = new Int32Array(nx * ny * nz).fill(-1);
  const posisi = [], normal = [], warna = [], indeks = [];
  const sudut = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => (c & 1) + ((c >> 1) & 1) * nx + ((c >> 2) & 1) * nx * ny);
  const rusuk = [];
  for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) if (!(c & b)) rusuk.push([c, c | b]);
  const e = h / 2;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const n = i + j * nx + k * nx * ny;
        let dalam = 0;
        for (let c = 0; c < 8; c++) if (nilai[n + sudut[c]] < 0) dalam++;
        if (dalam === 0 || dalam === 8) continue;
        let x = 0, y = 0, z = 0, m = 0;
        for (const [a, b] of rusuk) {
          const va = nilai[n + sudut[a]], vb = nilai[n + sudut[b]];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          x += (a & 1) + ((b & 1) - (a & 1)) * t;
          y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          z += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
          m++;
        }
        x = awal[0] + (i + x / m) * h;
        y = awal[1] + (j + y / m) * h;
        z = awal[2] + (k + z / m) * h;
        sel[n] = posisi.length / 3;
        posisi.push(x, y, z);
        const gx = s.jarak(x + e, y, z) - s.jarak(x - e, y, z);
        const gy = s.jarak(x, y + e, z) - s.jarak(x, y - e, z);
        const gz = s.jarak(x, y, z + e) - s.jarak(x, y, z - e);
        const p = Math.hypot(gx, gy, gz) || 1;
        normal.push(gx / p, gy / p, gz / p);
        warna.push(...s.warna(x, y, z));
      }
  // satu persegi untuk tiap rusuk kisi yang menembus permukaan
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const n = i + j * nx + k * nx * ny;
        for (let sumbu = 0; sumbu < 3; sumbu++) {
          const a = nilai[n], b = nilai[n + langkah[sumbu]];
          if (a < 0 === b < 0) continue;
          const u = langkah[(sumbu + 1) % 3], v = langkah[(sumbu + 2) % 3];
          const q = [sel[n - u - v], sel[n - v], sel[n], sel[n - u]];
          if (a >= 0) q.reverse();
          indeks.push(q[0], q[1], q[2], q[0], q[2], q[3]);
        }
      }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(posisi, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(warna, 3));
  g.setIndex(indeks);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true,
    roughness: s.bahan?.kasar ?? kilap, metalness: s.bahan?.logam ?? 0 }));
}

// Kelompokkan permukaan yang saling menempel; lebih dari satu kelompok berarti ada yang melayang
export function periksa(meshes, toleransi) {
  const titikTitik = [], induk = [];
  const cari = (i) => { while (induk[i] !== i) i = induk[i] = induk[induk[i]]; return i; };
  const satukan = (a, b) => { induk[cari(a)] = cari(b); };
  for (const m of meshes) {
    const p = m.geometry.attributes.position, awal = induk.length, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      induk.push(induk.length);
      titikTitik.push(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray());
    }
    const idx = m.geometry.index?.array ?? Array.from({ length: p.count }, (_, i) => i);
    for (let i = 0; i < idx.length; i += 3) {
      satukan(awal + idx[i], awal + idx[i + 1]);
      satukan(awal + idx[i], awal + idx[i + 2]);
    }
  }
  // titik yang berdekatan (walau beda permukaan) dianggap bersentuhan
  const sel = new Map(), kunci = (a, b, c) => `${a},${b},${c}`;
  titikTitik.forEach((p, i) => {
    const [a, b, c] = p.map((v) => Math.floor(v / toleransi));
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++) {
          const j = sel.get(kunci(a + x, b + y, c + z));
          if (j !== undefined) satukan(i, j);
        }
    sel.set(kunci(a, b, c), i);
  });
  const kelompok = new Map();
  titikTitik.forEach((p, i) => {
    const k = cari(i);
    if (!kelompok.has(k)) kelompok.set(k, new THREE.Box3());
    kelompok.get(k).expandByPoint(new THREE.Vector3(...p));
  });
  return [...kelompok.values()];
}

// ---------- bentuk organik dan benda bubut ----------
/** Elips pejal: jari-jari berbeda tiap sumbu (kepala, pipi, buah, batu) */
export function elips(pusat, jari, { warna } = {}) {
  const [cx, cy, cz] = pusat, [rx, ry, rz] = jari;
  return dasar((x, y, z) => {
    const a = x - cx, b = y - cy, c = z - cz;
    const k0 = Math.hypot(a / rx, b / ry, c / rz), k1 = Math.hypot(a / rx ** 2, b / ry ** 2, c / rz ** 2);
    return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
  }, warna, pusat.map((v, i) => v - jari[i]), pusat.map((v, i) => v + jari[i]));
}

// lengkung Catmull-Rom: lewat semua titik kendali
const halus = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t +
  (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
const lengkung = (titikTitik, bagi) => {
  const hasil = [], n = titikTitik.length;
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((j) => titikTitik[jepit(j, 0, n - 1)]);
    for (let s = 0; s < bagi; s++) hasil.push(b.map((_, k) => halus(a[k], b[k], c[k], d[k], s / bagi)));
  }
  hasil.push(titikTitik[n - 1]);
  return hasil;
};

/** Pipa lengkung lewat titik-titik; tiap titik [x,y,z,jari]. Lengan, jari, rambut, gagang, ranting. */
export function pipa(titikTitik, { warna } = {}) {
  if (titikTitik.length < 2) throw new Error("pipa: minimal 2 titik [x,y,z,jari]");
  const p = lengkung(titikTitik, 8);
  const ruas = p.slice(1).map((b, i) => kapsul(p[i].slice(0, 3), b.slice(0, 3), Math.max(p[i][3], 1e-4), { r2: Math.max(b[3], 1e-4) }));
  return dasar((x, y, z) => {
    let d = Infinity;
    for (const r of ruas) d = Math.min(d, r.jarak(x, y, z));
    return d;
  }, warna, [0, 1, 2].map((i) => Math.min(...ruas.map((r) => r.min[i]))), [0, 1, 2].map((i) => Math.max(...ruas.map((r) => r.max[i]))));
}

/** Penampang elips bertumpuk dari bawah ke atas; tiap irisan [y, lebarSetengah, dalamSetengah, z?]. Badan, betis, sepatu. */
export function loft(irisan, { warna, x: cx = 0, z: cz = 0 } = {}) {
  if (irisan.length < 2) throw new Error("loft: minimal 2 irisan [y, rx, rz, z?]");
  if (irisan.some((s, i) => i && s[0] <= irisan[i - 1][0])) throw new Error("loft: y harus naik");
  const data = lengkung(irisan.map(([y, rx, rz, z = 0]) => [y, rx, rz, z]), 12);
  const bawah = irisan[0][0], atas = irisan.at(-1)[0];
  const lebar = Math.max(...data.map((s) => s[1])), dalam = Math.max(...data.map((s) => s[2]));
  const zs = data.map((s) => s[3]);
  return dasar((x, y, z) => {
    const yy = jepit(y, bawah, atas);
    let i = 1;
    while (i < data.length - 1 && data[i][0] < yy) i++;
    const a = data[i - 1], b = data[i], t = jepit((yy - a[0]) / (b[0] - a[0] || 1), 0, 1);
    const rx = Math.max(a[1] + (b[1] - a[1]) * t, 1e-4), rz = Math.max(a[2] + (b[2] - a[2]) * t, 1e-4);
    const u = x - cx, w = z - cz - (a[3] + (b[3] - a[3]) * t);
    const k0 = Math.hypot(u / rx, w / rz), k1 = Math.hypot(u / rx ** 2, w / rz ** 2);
    const sisi = k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, rz), ujung = Math.max(bawah - y, y - atas);
    return (Math.hypot(Math.max(sisi, 0), Math.max(ujung, 0)) + Math.min(Math.max(sisi, ujung), 0)) * 0.8;
  }, warna, [cx - lebar, bawah, cz + Math.min(...zs) - dalam], [cx + lebar, atas, cz + Math.max(...zs) + dalam]);
}

/** Benda bubut: profil [[jari, y], ...] diputar mengelilingi sumbu y, dilengkungkan halus (tajam = garis lurus). Vas, botol, gelas, kaki meja. */
export function bubut(profil, { warna, pusat = [0, 0, 0], tajam = false } = {}) {
  if (profil.length < 2) throw new Error("bubut: minimal 2 titik [jari, y]");
  const garis = tajam ? profil : lengkung(profil, 8).map(([r, y]) => [Math.max(r, 0), y]);
  const p = [[0, garis[0][1]], ...garis, [0, garis.at(-1)[1]]];
  const [cx, cy, cz] = pusat, R = Math.max(...p.map((v) => v[0]));
  const ys = p.map((v) => v[1]);
  return dasar((x, y, z) => {
    const r = Math.hypot(x - cx, z - cz), h = y - cy;
    let d = Infinity, dalam = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [ax, ay] = p[j], ex = p[i][0] - ax, ey = p[i][1] - ay;
      // rusuk di sumbu putar bukan permukaan
      if (ax || p[i][0]) {
        const t = jepit(((r - ax) * ex + (h - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
        d = Math.min(d, Math.hypot(r - ax - ex * t, h - ay - ey * t));
      }
      if (ay > h !== p[i][1] > h && r < ax + (ex * (h - ay)) / ey) dalam = !dalam;
    }
    return dalam ? -d : d;
  }, warna, [cx - R, cy + Math.min(...ys), cz - R], [cx + R, cy + Math.max(...ys), cz + R]);
}

// ---------- permukaan dan bahan ----------
const acak = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
// derau halus 0..1
function derau(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const [u, v, w] = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t));
  const campur = (a, b, t) => a + (b - a) * t;
  const baris = (b, c) => campur(acak(i, b, c), acak(i + 1, b, c), u);
  return campur(campur(baris(j, k), baris(j + 1, k), v), campur(baris(j, k + 1), baris(j + 1, k + 1), v), w);
}

/** Kerutan/serat di permukaan. dalam = tinggi benjolan (m), ukuran = lebar benjolan (m, angka atau [x,y,z]) */
export function kerut(s, { dalam = 0.002, ukuran = 0.02 } = {}) {
  const [a, b, c] = [ukuran].flat().length === 3 ? ukuran : [ukuran, ukuran, ukuran];
  return { ...s,
    jarak: (x, y, z) => s.jarak(x, y, z) + (derau(x / a, y / b, z / c) - 0.5) * dalam,
    min: s.min.map((v) => v - dalam / 2), max: s.max.map((v) => v + dalam / 2) };
}

/** Campur warna kedua berupa bercak; ukuran [x,y,z] yang lonjong jadi serat kayu */
export function corak(s, warna, { ukuran = 0.02, kuat = 1 } = {}) {
  const [a, b, c] = [ukuran].flat().length === 3 ? ukuran : [ukuran, ukuran, ukuran];
  const lain = rgb(warna);
  return { ...s, warna: (x, y, z) => {
    const t = jepit((derau(x / a, y / b, z / c) - 0.5) * 3 + 0.5, 0, 1) * kuat;
    return s.warna(x, y, z).map((v, i) => v + (lain[i] - v) * t);
  } };
}

/** Bahan seluruh mesh: kasar 0..1, logam 0..1. Pakai paling luar, per anggota `export default`. */
export const bahan = (s, { kasar = 0.6, logam = 0 } = {}) => ({ ...s, bahan: { kasar, logam } });
