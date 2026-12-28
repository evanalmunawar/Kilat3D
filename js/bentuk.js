// Bentuk dari matematika (SDF). Tiap bentuk tahu jarak sebuah titik ke permukaannya (negatif = di
// dalam), warnanya, dan kotak pembatasnya. 1 satuan = 1 meter, y ke atas, depan = +z.
import * as THREE from "three";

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
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kilap }));
}
