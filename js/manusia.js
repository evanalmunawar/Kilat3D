// manusia(): orang dari angka. Wajib: umur (tahun), tinggi (cm), berat (kg), gender.
// Semua isian opsional ada di satu tabel BAWAAN; angka 1 = ukuran normal, 1.2 = 20% lebih besar.
// Susunan file: BAWAAN -> periksa isian -> ukuran tubuh -> kepala & wajah -> badan -> hasil.
import * as b from "./bentuk.js";

export const BAWAAN = {
  kulit: "#c98f6b",
  kepala: { ukuran: 1, lebar: 1, dalam: 1 },
  wajah: { bentuk: "oval", dahi: null, pipi: null, rahang: null, dagu: null },
  mata: { jarak: 1, naik: 0, lebar: 1, buka: 1, miring: 0, iris: 1, warna: "#4a2c17", kelopak: 1 },
  alis: { tebal: 1, naik: 0, lengkung: 1, miring: 0, warna: null },
  hidung: { panjang: 1, lebar: 1, mancung: 1 },
  mulut: { lebar: 1, tebal: 1, senyum: 0.2, warna: "#9c5248" },
  telinga: { ukuran: 1 },
  leher: { panjang: 1, tebal: 1 },
  bahu: { lebar: 1 },
  dada: { ukuran: 1 }, // hanya dipakai untuk umur 18 ke atas
  pinggang: { lebar: 1 },
  pinggul: { lebar: 1 },
  lengan: { panjang: 1, tebal: 1, angkat: 8 }, // angkat = derajat menjauhi badan
  tangan: { ukuran: 1 },
  kaki: { tebal: 1, renggang: 1 },
  rambut: { gaya: "pendek", warna: "#24170f" },
  baju: { warna: "#3d5a80" },
  celana: { warna: "#2b2d38" },
  sepatu: { warna: "#4a2c20" },
  ganti: {}, // { bagian: (u, asli) => bentuk }  ganti bentuk satu bagian dengan geometri sendiri
  debug: false, // true = tiap bagian diberi warna berbeda
};

const WAJAH = { // [dahi, pipi, rahang, dagu]
  oval: [1, 1, 1, 1], bulat: [1.04, 1.18, 1.24, 1.55], kotak: [1.02, 1.02, 1.2, 1.6], hati: [1.07, 1.02, 0.86, 0.65],
  panjang: [0.93, 0.9, 0.93, 1],
};
const GAYA = ["botak", "pendek", "panjang", "sanggul"];
export const BAGIAN = ["kepala", "mata", "kelopak", "alis", "mulut", "rambut", "lengan", "baju", "celana", "sepatu"];

// ---------- periksa isian: salah ketik harus langsung ketahuan ----------
function isian(p) {
  const wajib = ["umur", "tinggi", "berat", "gender"];
  for (const k of wajib) if (p[k] === undefined) throw new Error(`manusia: "${k}" wajib diisi`);
  for (const k of ["umur", "tinggi", "berat"])
    if (!Number.isFinite(p[k]) || p[k] < 0 || (k !== "umur" && p[k] === 0)) throw new Error(`manusia: "${k}" harus angka positif`);
  if (!["pria", "wanita"].includes(p.gender)) throw new Error(`manusia: gender harus "pria" atau "wanita"`);
  const hasil = { ...p };
  for (const k of Object.keys(p))
    if (!wajib.includes(k) && !(k in BAWAAN)) throw new Error(`manusia: "${k}" tidak dikenal; pilih ${Object.keys(BAWAAN).join(", ")}`);
  for (const [k, v] of Object.entries(BAWAAN)) {
    if (typeof v !== "object" || k === "ganti") { hasil[k] = p[k] ?? v; continue; }
    for (const a of Object.keys(p[k] ?? {}))
      if (!(a in v)) throw new Error(`manusia: "${k}.${a}" tidak dikenal; pilih ${Object.keys(v).join(", ")}`);
    hasil[k] = { ...v, ...p[k] };
  }
  if (!WAJAH[hasil.wajah.bentuk]) throw new Error(`manusia: wajah.bentuk pilih ${Object.keys(WAJAH).join(", ")}`);
  if (!GAYA.includes(hasil.rambut.gaya)) throw new Error(`manusia: rambut.gaya pilih ${GAYA.join(", ")}`);
  for (const k of Object.keys(hasil.ganti))
    if (!BAGIAN.includes(k)) throw new Error(`manusia: ganti.${k} tidak ada; bagian: ${BAGIAN.join(", ")}`);
  return hasil;
}

// nilai antara titik-titik [umur, nilai]
const kurva = (tabel, u) => {
  if (u <= tabel[0][0]) return tabel[0][1];
  for (let i = 1; i < tabel.length; i++) {
    const [a, va] = tabel[i - 1], [c, vc] = tabel[i];
    if (u <= c) return va + ((vc - va) * (u - a)) / (c - a);
  }
  return tabel.at(-1)[1];
};

// ---------- ukuran tubuh (meter) ----------
function ukur(p) {
  const H = p.tinggi / 100, imt = p.berat / H ** 2;
  const imtNormal = kurva([[0, 13], [1, 17], [5, 15.5], [10, 17], [15, 20], [18, 22]], p.umur);
  const gemuk = Math.min(Math.max(Math.sqrt(imt / imtNormal), 0.7), 1.8);
  const puber = Math.min(Math.max((p.umur - 10) / 8, 0), 1), pria = p.gender === "pria";
  const tk = (H / kurva([[0, 4], [1, 4.3], [5, 5.4], [10, 6.4], [15, 7.1], [18, 7.5]], p.umur)) * p.kepala.ukuran;
  const selangkang = H * kurva([[0, 0.36], [5, 0.42], [12, 0.47]], p.umur);
  const leher = H * 0.026 * p.leher.panjang * kurva([[0, 0.4], [10, 1]], p.umur);
  const dagu = H - tk, bahuY = dagu - leher;
  return {
    H, imt, gemuk, puber, pria, tk, selangkang, leher, dagu, bahuY,
    badan: bahuY - selangkang,
    bahu: H * (0.112 + (pria ? 0.012 * puber : 0)) * p.bahu.lebar * gemuk ** 0.3, // setengah lebar
    pinggul: H * (0.088 + (pria ? 0 : 0.012 * puber)) * p.pinggul.lebar * gemuk,
    pinggang: H * (0.078 - (pria ? 0 : 0.008 * puber)) * p.pinggang.lebar * gemuk ** 1.4,
  };
}

// titik permukaan paling depan pada (x, y): fitur wajah otomatis menempel pada bentuk kepala apa pun
function depan(s, x, y) {
  let z = s.max[2] + 0.01;
  for (let i = 0; i < 120 && z > s.min[2]; i++) {
    const d = s.jarak(x, y, z);
    if (d < 1e-4) return z;
    z -= d;
  }
  return 0;
}

// ---------- kepala & wajah ----------
function bagianKepala(p, u) {
  const { tk, dagu, H } = u;
  const [dahi, pipi, rahang, ujung] = WAJAH[p.wajah.bentuk].map((v, i) => p.wajah[["dahi", "pipi", "rahang", "dagu"][i]] ?? v);
  // wajah anak: pipi penuh, dagu kecil, mata besar, hidung pendek (0 = dewasa, 1 = balita)
  const m = Math.min(Math.max((15 - p.umur) / 12, 0), 1);
  const W = tk * 0.34 * (1 + 0.1 * m) * p.kepala.lebar, D = tk * 0.41 * p.kepala.dalam;
  const Y = (t) => dagu + t * tk;
  const tengkorak = b.loft([
    [0, 0.22 * ujung * (1 + 0.3 * m), 0.2, 0.6 - 0.2 * m], [0.08, 0.5 * rahang * (1 + 0.15 * m), 0.55, 0.32], [0.22, 0.76 * rahang * (1 + 0.08 * m), 0.8, 0.13],
    [0.42, 0.93 * pipi, 0.92, 0.02], [0.6, 0.98 * dahi, 0.98, -0.02], [0.76, 0.95 * dahi, 0.97, -0.05],
    [0.9, 0.72, 0.76, -0.06], [1, 0.22, 0.24, -0.06],
  ].map(([t, rx, rz, z]) => [Y(t), rx * W, rz * D, z * D]), { warna: p.kulit });

  const tMata = kurva([[0, 0.38], [15, 0.5]], p.umur) + p.mata.naik * 0.05, yMata = Y(tMata);
  const lm = W * 0.19 * (1 + 0.12 * m) * p.mata.lebar, tm = W * 0.095 * (1 + 0.3 * m) * p.mata.buka; // setengah lebar & tinggi mata
  const xMata = W * 0.42 * p.mata.jarak, miring = (p.mata.miring * Math.PI) / 180;
  const mata = [], kelopak = [], alis = [];
  for (const s of [-1, 1]) {
    const x = s * xMata, z = depan(tengkorak, x, yMata), muka = z + lm * 0.12;
    const ri = Math.min(tm * 0.95, lm * 0.55) * p.mata.iris;
    mata.push(
      b.elips([x, yMata, z - lm * 0.35], [lm, tm, lm * 0.5], { warna: "#e9e2da" }),
      b.elips([x, yMata, muka], [ri, ri, ri * 0.35], { warna: p.mata.warna }),
      b.elips([x, yMata, muka + ri * 0.28], [ri * 0.45, ri * 0.45, ri * 0.15], { warna: "#0d0806" }),
    );
    // titik sepanjang lebar mata; k: -1 = sisi hidung, 1 = sisi luar
    const pada = (k, dy, maju, r) => {
      const px = x + s * k * lm * 1.05, py = yMata + k * lm * Math.sin(miring) + dy;
      return [px, py, depan(tengkorak, px, py) + maju, r];
    };
    const rk = lm * 0.1 * p.mata.kelopak;
    if (rk > 0) kelopak.push(
      b.pipa([pada(-1, 0, 0, rk * 0.6), pada(0, tm, lm * 0.14, rk), pada(1, 0, 0, rk * 0.6)], { warna: p.kulit }),
      b.pipa([pada(-1, 0, 0, rk * 0.4), pada(0, -tm, lm * 0.1, rk * 0.6), pada(1, 0, 0, rk * 0.4)], { warna: p.kulit }),
    );
    const ya = tm + W * (0.13 + p.alis.naik * 0.08), ra = W * 0.032 * p.alis.tebal;
    const sudut = (p.alis.miring * Math.PI) / 180;
    alis.push(b.pipa([
      pada(-1.05, ya - lm * Math.sin(sudut), 0, ra),
      pada(0.15, ya + W * 0.05 * p.alis.lengkung, 0, ra * 1.15),
      pada(1.15, ya + lm * Math.sin(sudut) - W * 0.02, 0, ra * 0.5),
    ], { warna: p.alis.warna ?? p.rambut.warna }));
  }

  const yHidung = yMata - tk * 0.19 * (1 - 0.2 * m) * p.hidung.panjang, rh = W * 0.12 * (1 - 0.15 * m) * p.hidung.lebar;
  const hidung = b.lebur(W * 0.08,
    b.pipa([[0, yMata - tm, depan(tengkorak, 0, yMata - tm) - rh * 0.4, rh * 0.55],
      [0, yHidung, depan(tengkorak, 0, yHidung) + W * 0.12 * (1 - 0.8 * m) * p.hidung.mancung, rh]], { warna: p.kulit }),
    ...[-1, 1].map((s) => b.bola([s * rh * 0.85, yHidung - rh * 0.15, depan(tengkorak, s * rh * 0.85, yHidung)], rh * 0.62, { warna: p.kulit })),
  );
  const yMulut = Y(tMata * 0.46), lb = W * 0.34 * (1 - 0.18 * m) * p.mulut.lebar, tb = W * 0.045 * p.mulut.tebal;
  const bibir = (x, dy, r) => [x, yMulut + dy, depan(tengkorak, x, yMulut + dy) + r * 0.3, r];
  const sudutMulut = lb * 0.22 * p.mulut.senyum;
  const mulut = b.gabung(...[1, -1].map((a) => b.pipa([bibir(-lb, sudutMulut, tb * 0.35),
    bibir(0, a * tb * 0.8, tb * (a > 0 ? 0.9 : 1.15)), bibir(lb, sudutMulut, tb * 0.35)], { warna: p.mulut.warna })));

  const rt = tk * 0.12 * p.telinga.ukuran;
  const telinga = [-1, 1].map((s) => b.elips([s * W * 0.96 * pipi, yMata - rt * 0.3, -D * 0.06], [rt * 0.4, rt, rt * 0.65], { warna: p.kulit }));
  const rl = H * 0.028 * p.leher.tebal * u.gemuk ** 0.7;
  const leher = b.kapsul([0, u.bahuY - H * 0.02, -D * 0.1], [0, dagu + tk * 0.25, -D * 0.08], rl, { warna: p.kulit });

  let rambut = null;
  if (p.rambut.gaya !== "botak") {
    const warna = p.rambut.warna;
    let dasar = b.potong(
      b.elips([0, Y(0.62), -D * 0.1], [W * 1.12, tk * 0.44, D * 1.1], { warna }),
      b.elips([0, Y(0.38), D * 0.85], [W * 0.98, tk * 0.43, D * 0.9]), // bukaan wajah
    );
    if (p.rambut.gaya === "panjang") dasar = b.gabung(dasar, b.loft([
      [u.bahuY - tk * 0.5, W * 0.8, D * 0.18, -D], [u.bahuY + tk * 0.2, W * 1.15, D * 0.3, -D * 0.85],
      [Y(0.62), W * 1.08, D * 0.5, -D * 0.6]], { warna }));
    if (p.rambut.gaya === "sanggul") dasar = b.lebur(tk * 0.04, dasar, b.bola([0, Y(0.66), -D * 1.2], tk * 0.17, { warna }));
    rambut = b.kerut(dasar, { dalam: tk * 0.025, ukuran: [tk * 0.03, tk * 0.18, tk * 0.03] });
  }

  return {
    kepala: b.lebur(W * 0.1, tengkorak, hidung, leher, ...telinga),
    mata: b.gabung(...mata), kelopak: kelopak.length ? b.gabung(...kelopak) : null,
    alis: b.gabung(...alis), mulut, rambut,
    titik: { mata: yMata, muka: depan(tengkorak, 0, yMata), W },
  };
}

// ---------- badan ----------
function bagianBadan(p, u) {
  const { H, selangkang: S, badan: T, bahu, pinggul, pinggang, gemuk, bahuY } = u;
  const warna = p.baju.warna, perut = H * 0.055 * gemuk ** 1.5;
  const batang = b.loft([
    [S + T * 0.16, pinggul * 0.94, H * 0.057 * gemuk],
    [S + T * 0.38, pinggang, perut],
    [S + T * 0.66, (pinggang + bahu) * 0.5, H * 0.064 * gemuk],
    [S + T * 0.86, bahu * 0.93, H * 0.054 * gemuk],
    [S + T * 0.95, bahu * 0.72, H * 0.044 * gemuk],
    [bahuY + H * 0.008, H * 0.035, H * 0.03],
  ], { warna });
  const dada = !u.pria && p.umur >= 18 ? [-1, 1].map((s) => {
    const r = H * 0.03 * p.dada.ukuran * gemuk;
    return b.elips([s * bahu * 0.45, S + T * 0.67, H * 0.064 * gemuk - r * 0.45], [r * 1.15, r * 0.9, r * 0.65], { warna });
  }) : [];

  const rl = H * 0.026 * p.lengan.tebal * gemuk, P = H * p.lengan.panjang;
  const sudut = (p.lengan.angkat * Math.PI) / 180, lengan = [], lenganBaju = [];
  for (const s of [-1, 1]) {
    const awal = [s * (bahu - rl * 0.95), bahuY - rl * 1.7, 0];
    const maju = (jarak, z = 0) => [awal[0] + s * Math.sin(sudut) * jarak, awal[1] - Math.cos(sudut) * jarak, z];
    const siku = maju(P * 0.17), pergelangan = maju(P * 0.315, H * 0.006);
    lenganBaju.push(b.pipa([[...awal, rl * 1.2], [...maju(P * 0.085), rl], [...siku, rl * 0.86]], { warna }));
    const t = H * 0.011 * p.tangan.ukuran;
    const telapak = maju(P * 0.315 + t * 2, H * 0.008);
    const jari = [-1.5, -0.5, 0.5, 1.5].map((n, i) => {
      const panjang = t * [2.9, 3.4, 3.6, 3.1][i];
      const a = [telapak[0], telapak[1] - t * 1.6, telapak[2] - n * t * 0.62];
      return b.pipa([[...a, t * 0.34], [a[0] - s * t * 0.35, a[1] - panjang, a[2], t * 0.24]], { warna: p.kulit });
    });
    lengan.push(b.lebur(t * 0.35,
      b.pipa([[...siku, rl * 0.78], [...maju(P * 0.23, H * 0.003), rl * 0.76], [...pergelangan, rl * 0.48]], { warna: p.kulit }),
      b.elips(telapak, [t * 0.75, t * 2.1, t * 1.55], { warna: p.kulit }),
      b.pipa([[telapak[0], telapak[1] + t, telapak[2] + t, t * 0.55],
        [telapak[0] - s * t * 0.4, telapak[1] - t * 1.4, telapak[2] + t * 2.2, t * 0.3]], { warna: p.kulit }),
      ...jari,
    ));
  }

  const rp = H * 0.047 * p.kaki.tebal * gemuk, xk = Math.max(pinggul * 0.5, rp * 0.9);
  const paha = [-1, 1].map((s) => {
    const x = (v) => s * (xk + (v * p.kaki.renggang - xk) * 0.6);
    return b.pipa([[s * xk, S + H * 0.02, 0, rp], [x(H * 0.05), S * 0.57, 0, rp * 0.62], [x(H * 0.055), S * 0.45, -H * 0.004, rp * 0.66],
      [x(H * 0.062), H * 0.045, 0, rp * 0.38]], { warna: p.celana.warna });
  });
  const panggul = b.loft([[S - H * 0.01, pinggul * 0.7, H * 0.042 * gemuk], [S + T * 0.05, pinggul, H * 0.06 * gemuk],
    [S + T * 0.22, pinggul * 0.92, H * 0.056 * gemuk]], { warna: p.celana.warna });
  const xs = xk + (H * 0.062 * p.kaki.renggang - xk) * 0.6;
  return {
    baju: b.lebur(H * 0.022, b.lebur(H * 0.035, batang, ...dada), ...lenganBaju),
    lengan: b.gabung(...lengan),
    celana: b.lebur(H * 0.018, panggul, ...paha),
    sepatu: b.gabung(...[-1, 1].map((s) => b.elips([s * xs, H * 0.028, H * 0.028], [H * 0.033, H * 0.028, H * 0.076], { warna: p.sepatu.warna }))),
  };
}

// ---------- hasil ----------
const WARNA_DEBUG = ["#e6b34a", "#ffffff", "#e0529c", "#222222", "#e03c31", "#7a4fd0", "#35b37e", "#2f80ed", "#8a8f98", "#f2711c"];
// ukuran voxel (bagian dari tinggi kepala): bagian kecil dibuat lebih halus
const DETAIL = { kepala: 1 / 85, mata: 1 / 260, kelopak: 1 / 260, alis: 1 / 260, mulut: 1 / 260, rambut: 1 / 75,
  lengan: 1 / 75, baju: 1 / 45, celana: 1 / 45, sepatu: 1 / 50 };
const KASAR = { kepala: 0.55, mata: 0.15, kelopak: 0.55, alis: 0.6, mulut: 0.35, rambut: 0.45, lengan: 0.55, baju: 0.85, celana: 0.8, sepatu: 0.5 };

export function manusia(spec) {
  const p = isian(spec), u = ukur(p);
  const { titik, ...kepala } = bagianKepala(p, u);
  const semua = { ...kepala, ...bagianBadan(p, u) };
  const hasil = [];
  BAGIAN.forEach((nama, i) => {
    let s = semua[nama];
    if (p.ganti[nama]) s = p.ganti[nama]({ ...u, ...titik, isian: p }, s);
    if (!s) return;
    if (p.debug) s = { ...s, warna: () => new b.THREE.Color(WARNA_DEBUG[i]).toArray() };
    hasil.push({ ...b.bahan(s, { kasar: KASAR[nama] }), nama, detail: u.tk * DETAIL[nama] });
  });
  const cm = (v) => Math.round(v * 1000) / 10;
  hasil.laporan = [
    `manusia: ${p.gender}, ${p.umur} th, ${p.tinggi} cm, ${p.berat} kg (IMT ${u.imt.toFixed(1)}, faktor gemuk ${u.gemuk.toFixed(2)})`,
    `tinggi kepala ${cm(u.tk)}, lebar bahu ${cm(u.bahu * 2)}, pinggang ${cm(u.pinggang * 2)}, pinggul ${cm(u.pinggul * 2)} (cm)`,
    `bagian: ${hasil.map((s) => s.nama).join(", ")}`,
  ].join("\n");
  const dekat = (nama, y, jarak, lihatZ) => ({ nama, dari: [0, y, lihatZ + jarak], lihat: [0, y, lihatZ], fov: 30 });
  const miring = (nama, y, jarak) => ({ nama, dari: [jarak * 0.65, y, jarak * 0.76], lihat: [0, y, 0], fov: 30 });
  hasil.kamera = {
    badan: [dekat("depan", u.H / 2, u.H * 2.2, 0), miring("miring", u.H / 2, u.H * 2.2)],
    wajah: [dekat("wajah", titik.mata - u.tk * 0.1, u.tk * 2.6, titik.muka), miring("wajah miring", titik.mata - u.tk * 0.1, u.tk * 3)],
    mata: [dekat("mata", titik.mata, titik.W * 3.2, titik.muka)],
  };
  return hasil;
}

/** Ambil bagian tertentu saja untuk debug: bagian(orang, "mata", "alis") */
export function bagian(orang, ...nama) {
  for (const n of nama)
    if (!orang.some((s) => s.nama === n)) throw new Error(`bagian "${n}" tidak ada; pilih ${orang.map((s) => s.nama).join(", ")}`);
  return Object.assign(orang.filter((s) => nama.includes(s.nama)), { laporan: orang.laporan, kamera: orang.kamera });
}
