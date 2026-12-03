# Pemetaan sumber

PDF pengguna di `E:/Download/Aljabar Linier dan Matriks Week 1-15.pdf` diperiksa pada 2026-12-03. Berkas berisi 317 halaman, berukuran 18.650.057 byte, dengan SHA-256 `91089c9a3ba972cfabaee4d832424621ff1a04d97e830cb335739e679ea0849b`. Nomor di bawah adalah **urutan halaman PDF, dihitung mulai 1**; sebagian slide memiliki nomor cetak internal yang berbeda.

Teks diekstrak memakai pypdf 7.2.0. Halaman yang memuat persamaan/gambar utama juga dirender memakai PyMuPDF 1.26.7 dan diperiksa secara visual. File asli dan hasil ekstraksi tidak dimasukkan ke distribusi Lumen.

| Modul | Sumber yang diperiksa | Hubungan dengan implementasi |
|---|---|---|
| M01 | Hlm. 214: notasi dan perpindahan; 215: norma/normalisasi; 216: operasi vektor | Konsep mengikuti PDF. Preset PRD memakai P₁=(1,1,0), P₂=(4,5,0); PDF memakai A=(1,2), B=(4,6). Keduanya menghasilkan (3,4), tetapi preset merupakan adaptasi 3D, bukan salinan titik yang identik. |
| M02 | Hlm. 259–264: linier/tidak linier; 267–271: matriks dan komposisi; 276–288: jenis transformasi | Urutan komposisi mengikuti BA ketika A diterapkan dahulu. Matriks 3×3 preset berasal dari PRD §15. Contoh PDF 268 berukuran 3×2; dimensi contoh dibedakan dari editor ruang 3×3. |
| M03 | Hlm. 5: jadwal Week 10; formula cross product pada prototipe dan teori standar | Tidak diklaim sebagai kutipan bab cross product PDF. Formula, orientasi, degenerasi, dan ortogonalitas diuji eksak. |
| M04 | Hlm. 5: jadwal Week 9; formula dot product pada prototipe dan teori standar | Diffuse, ambient, dan orientasi permukaan merupakan penerapan grafika sesuai PRD §17, bukan rumus pencahayaan yang dikutip dari PDF. |
| M05 | Hlm. 239–249: basis/dimensi; konstruksi kamera pada prototipe | Konsep basis mengikuti PDF; F=G−E, R=F×b, U=R×F dan depth positif merupakan konvensi aplikasi yang dijelaskan secara eksplisit. |
| M06 | Hlm. 280: proyeksi linier ke sumbu; prototipe dan PRD §19: perspektif | Proyeksi bidang 3D→2D adalah adaptasi konsep linier. Pembagian perspektif dan pemetaan piksel merupakan penerapan tambahan; perspektif tidak disebut transformasi linier biasa. |

Hlm. 16–17 mendukung konteks penerapan grafika komputer. Jadwal pada hlm. 5 sesuai penamaan Week 9–12 pada aplikasi. Tidak ditemukan bab tersendiri berjudul Dot Product atau Cross Product pada rentang materi sesudah UTS yang dipetakan PRD; jadwal tidak diperlakukan sebagai bukti bahwa formula grafika tercetak di sana.

## Contoh PDF yang menjadi tes referensi

Delapan tes dalam `src/domain/course.test.ts` ditranskripsi dari halaman yang telah dibaca dan dilihat:

| Halaman | Contoh dan hasil |
|---|---|
| 214 | B−A=(4,6)−(1,2)=(3,4), diembed pada z=0 |
| 215 | ‖(3,4)‖=5; normalisasi=(3/5,4/5) |
| 216 | (2,1)+(1,3)=(3,4); selisih=(1,−2); 3(2,−1,3)=(6,−3,9) |
| 268 | A=[[2,1],[3,−4],[1,5]], x=(1,2), Ax=(4,−5,11) |
| 271 | BA=[[3,3],[1,−1]], AB=[[4,−1],[2,−2]]; BA(1,1)=(6,0) |
| 279 | R₃₀°(2,0)=(√3,1), R₃₀°(0,2)=(−1,√3), diembed pada z=0 |
| 280 | Proyeksi sumbu-x: (4,7)→(4,0), diembed pada z=0 |
| 285 | Translasi persegi dengan t=(2,4): (2,2)→(4,6), (4,2)→(6,6), (4,4)→(6,8), (2,4)→(4,8) |

Embedding z=0 mempertahankan operasi 2D tanpa mengklaim bahwa PDF menulis komponen ketiga. Tes matriks persegi panjang memakai operasi domain bersama; aplikasi tidak memperoleh modul dimensi tambahan.

## Klarifikasi matematika

Hlm. 284 memasukkan translasi di bawah judul jenis transformasi linier, tetapi menuliskan bentuk x′=Ix+t. Untuk t≠0, pemetaan ini **afin**, karena T(0)=t≠0. Lumen mempertahankan konteks contoh dan memberi klarifikasi ini sesuai hierarki ketepatan matematis PRD §1.3. Hlm. 262 juga menyediakan contoh konstanta penambah yang tidak linier.

Perspektif tidak diturunkan dari contoh ortografis hlm. 280 sebagai operasi linier. Definisi dan contoh perspektif berasal dari PRD dan konteks grafika prototipe.

## Prototipe dan reproduksi

`E:/Download/forma-3d.html` telah dibaca sebagai referensi migrasi; lihat [review prototipe](prototype-review.md). Prototipe awal `gemini-code-1796103847627.html` tidak disediakan dan tidak diklaim telah diperiksa langsung.

```powershell
.venv/Scripts/python.exe -m pip install pypdf==7.2.0
.venv/Scripts/python.exe scripts/inspect-course.py 'E:/Download/Aljabar Linier dan Matriks Week 1-15.pdf'
pnpm exec vitest run src/domain/course.test.ts
```

Ekstraksi ditempatkan di `test-results/course-source/`, yang diabaikan Git. Rendering visual dilakukan dengan `page.get_pixmap()` PyMuPDF 1.26.7; Python dan pustaka pembaca PDF hanya digunakan saat pengembangan/verifikasi.
