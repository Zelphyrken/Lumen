# Review prototipe Forma

Sumber pengguna: `E:/Download/forma-3d.html`, dibaca pada 2026-12-03. Hash dan ukuran berkas dicatat dalam `source-verification.json`. Prototipe menjadi referensi perilaku; PRD tetap menentukan stack, ruang lingkup, dan design system Lumen.

| Bagian sumber | Temuan | Penerapan pada Lumen |
|---|---|---|
| `steps`, baris 51 | Enam bagian: representasi, transformasi, cross, dot, basis, proyeksi | Tepat enam modul, masing-masing mempunyai builder dan trace sendiri |
| `V`, `frac`, `primitive`, `dotText` | Operasi Number; pecahan direkonstruksi memakai epsilon dan pencarian denominator | String rasional, BigInt dan bentuk akar menjadi otoritas; floating-point hanya pada boundary visual |
| `basis`, `orbitSet` | Basis memakai F=−E untuk target O; orbit membulatkan E dan mengubah input kamera | Learning camera mempunyai target eksplisit dan terpisah dari navigation camera |
| `raster`, `drawScene` | Rasterisasi segitiga dan Z-buffer pada CPU/Canvas 2D | Rendering geometri memakai Three.js/WebGL 2 |
| `normals`, `lighting` | Normal, diffuse dan specular opsional | Normal/diffuse dihitung domain eksak; raw dot dipisahkan dari diffuse; specular tetap P2 |
| `project`, `clipPoly` | Pembagian depth dan clipping near plane; piksel memakai zoom dan pusat kanvas | Proyeksi eksak dipisahkan dari koordinat piksel dan clipping renderer |
| `transforms`, `lesson` | Scaling/rotation/shear/reflection/translation dan komposisi | Ordered transform stack, matrix editor, trace per elemen dan snapshot sebelum/sesudah |
| `parseOBJ` | Koordinat eksternal berupa Number dan triangulasi sederhana | Konversi token desimal eksak, validasi polygon dan ear clipping dalam worker |

Pola yang dipertahankan: objek bawaan, pemilihan face, vektor/normal/cahaya, basis kamera, transformasi, proyeksi, impor OBJ dan ekspor PNG. Prototipe tidak disalin menjadi renderer kedua. Tidak ada JavaScript prototipe atau dependency AI yang dijalankan oleh aplikasi Lumen.
