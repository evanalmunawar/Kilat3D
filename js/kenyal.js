// Kulit kenyal: tiap titik kulit punya simpangan u dari posisi asli, ditarik pegas ke asalnya (kekakuan),
// ke rata-rata tetangganya (rambat), dan direm (redaman). Berlaku untuk mesh "kulit" (wajah, leher, tangan).
export function kulitKenyal(orang, { kekakuan = 220, rambat = 900, redaman = 9 } = {}) {
  const mesh = orang.find((m) => m.nama === "kulit");
  if (!mesh) throw new Error(`kulitKenyal: butuh bagian "kulit" dari manusiaNyata()`);
  const pos = mesh.geometry.attributes.position, asal = Float32Array.from(pos.array), n = pos.count;
  const indeks = mesh.geometry.index.array, tetangga = Array.from({ length: n }, () => new Set());
  const rusuk = new Map();
  for (let t = 0; t < indeks.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = indeks[t + e], b = indeks[t + ((e + 1) % 3)];
      tetangga[a].add(b); tetangga[b].add(a);
      const k = Math.min(a, b) * 1e6 + Math.max(a, b);
      rusuk.set(k, (rusuk.get(k) ?? 0) + 1);
    }
  // titik di tepi mesh (kerah, ujung lengan baju) dikunci supaya tidak lepas dari pakaian
  const kunci = new Uint8Array(n);
  for (const [k, kali] of rusuk) if (kali === 1) kunci[Math.floor(k / 1e6)] = kunci[k % 1e6] = 1;
  const daftar = tetangga.map((s) => Int32Array.from(s));
  const u = new Float32Array(n * 3), v = new Float32Array(n * 3);
  const tahan = new Map(); // titik yang sedang ditekan: indeks -> [bobot, dx, dy, dz]

  const pasang = () => {
    for (let i = 0; i < n * 3; i++) pos.array[i] = asal[i] + u[i];
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeBoundingSphere();
  };

  return {
    /** Tekan/tarik kulit di sekitar titik [x,y,z] sejauh geser [dx,dy,dz] meter, lalu ditahan sampai lepas() */
    tekan(titik, geser, radius = 0.025) {
      for (let i = 0; i < n; i++) {
        const j = Math.hypot(asal[i * 3] - titik[0], asal[i * 3 + 1] - titik[1], asal[i * 3 + 2] - titik[2]) / radius;
        if (j >= 1 || kunci[i]) continue;
        const w = (1 - j * j) ** 2;
        tahan.set(i, [w, ...geser]);
        for (let k = 0; k < 3; k++) { u[i * 3 + k] = geser[k] * w; v[i * 3 + k] = 0; }
      }
      pasang();
      return tahan.size;
    },
    lepas() { tahan.clear(); },
    /** Sentakan (kecepatan awal, m/s) untuk seluruh kulit, mis. saat karakter berhenti mendadak */
    sentak([x, y, z]) {
      for (let i = 0; i < n; i++) if (!kunci[i]) { v[i * 3] += x; v[i * 3 + 1] += y; v[i * 3 + 2] += z; }
    },
    /** Panggil tiap frame dengan selisih waktu (detik) */
    langkah(dt) {
      // dipecah kecil-kecil supaya pegas stabil pada frame rate berapa pun
      const bagi = Math.max(1, Math.ceil(Math.min(dt, 0.1) / 0.004)), h = Math.min(dt, 0.1) / bagi;
      for (let s = 0; s < bagi; s++) {
        for (let i = 0; i < n; i++) {
          if (kunci[i] || tahan.has(i)) continue;
          const t = daftar[i];
          for (let k = 0; k < 3; k++) {
            let rata = 0;
            for (let j = 0; j < t.length; j++) rata += u[t[j] * 3 + k];
            rata /= t.length || 1;
            const a = i * 3 + k;
            v[a] += (-kekakuan * u[a] + rambat * (rata - u[a]) - redaman * v[a]) * h;
          }
        }
        for (let i = 0; i < n * 3; i++) u[i] += v[i] * h;
      }
      pasang();
    },
    /** Simpangan terjauh sekarang (meter), untuk debug */
    simpangan() {
      let m = 0;
      for (let i = 0; i < n * 3; i += 3) m = Math.max(m, Math.hypot(u[i], u[i + 1], u[i + 2]));
      return m;
    },
  };
}
