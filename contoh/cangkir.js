// Cangkir bergagang dan sendok di dalamnya. Gagang menempel sendiri ke badan lewat tempel().
const warna = "#3f7fbf";
const badan = potong(
  silinder([0, 0, 0], [0, 0.1, 0], 0.045, { bulat: 0.004, warna }),
  silinder([0, 0.008, 0], [0, 0.2, 0], 0.038),
);
const gagang = tempel(torus([0, 0, 0], 0.028, 0.007, { sumbu: "z", warna }), "kanan", badan, { masuk: 0.006 });
const tatakan = tempel(silinder([0, 0, 0], [0, 0.008, 0], 0.08, { bulat: 0.003, warna: "#e8e4da" }), "bawah", badan);

export default [gabung(badan, gagang), tatakan];
export const kamera = [
  { nama: "depan", dari: [0, 0.1, 0.4], lihat: [0.01, 0.05, 0] },
  { nama: "miring", dari: [0.22, 0.22, 0.27], lihat: [0, 0.04, 0] },
  { nama: "atas", dari: [0, 0.45, 0.01], lihat: [0, 0, 0] },
  { nama: "sambungan gagang", dari: [0.1, 0.07, 0.14], lihat: [0.05, 0.05, 0], fov: 30 },
];
