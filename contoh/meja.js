// Meja: satu kaki ditempel ke bawah daun meja, lalu dicerminkan jadi empat. Bola sengaja melayang
// untuk menunjukkan laporan pemeriksaan.
const kayu = "#9a6230";
const daun = kotak([0, 0.74, 0], [1.2, 0.04, 0.7], { bulat: 0.005, warna: kayu });
const kaki = tempel(silinder([0, 0, 0], [0, 0.72, 0], 0.03, { warna: kayu }), "bawah", daun, { geser: [0.53, 0, 0.28] });
const melayang = bola([0, 1.0, 0], 0.07, { warna: "#c0392b" });

export default [gabung(daun, cermin(cermin(kaki, "x"), "z")), melayang];
