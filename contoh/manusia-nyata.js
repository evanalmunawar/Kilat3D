// Jalankan: cargo run --release --features v8 -- render contoh/manusia-nyata.js --ukuran 768
const orang = manusiaNyata({ umur: 28, tinggi: 170, berat: 62, gender: "pria" });
export default orang;
export const kamera = [...orang.kamera.badan, ...orang.kamera.wajah];
