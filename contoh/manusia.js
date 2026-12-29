// Jalankan: cargo run --release --features v8 -- render contoh/manusia.js
const orang = manusia({ umur: 28, tinggi: 170, berat: 62, gender: "pria" });
export default orang;
export const kamera = [...orang.kamera.badan, ...orang.kamera.wajah];
