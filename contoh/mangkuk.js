// Potongan bentuk dan kamera sendiri. Jalankan: cargo run --release --features v8 -- render contoh/mangkuk.js
const mangkuk = potong(
  potong(bola([0, 0.3, 0], 0.3, { warna: "#e8a23c" }), bola([0, 0.3, 0], 0.27)),
  kotak([0, 0.6, 0], [1, 0.6, 1]),
);
export default [mangkuk, bola([0.05, 0.12, 0], 0.09, { warna: "#c0392b" })];

export const kamera = [
  { nama: "miring", dari: [0.7, 0.9, 0.9], lihat: [0, 0.15, 0] },
  { nama: "dalam", dari: [0, 1.1, 0.01], lihat: [0, 0, 0] },
];
