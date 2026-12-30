// Pipi kiri ditekan. Ganti `lepas` di game loop untuk melihat pantulannya.
const orang = manusiaNyata({ umur: 28, tinggi: 170, berat: 62, gender: "pria" });
const kulit = kulitKenyal(orang);
kulit.tekan(orang.titik.pipiKiri, [-0.007, 0, -0.01], 0.03);
export default orang;
export const kamera = orang.kamera.wajah;
