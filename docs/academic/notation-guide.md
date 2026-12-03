# Notasi

Mengikuti PRD §12. Dunia right-handed, Y-up. Indeks matematis mulai 1; array mulai 0. Transformasi memakai vektor kolom dan urutan stack dari atas ke bawah.

| Simbol | Arti |
|---|---|
| O | Asal dunia |
| Pᵢ / Pᵢ′ | Vertex sumber / hasil, identitas stabil |
| u, v | Operand vektor |
| A, t | Matriks linier dan translasi afin |
| n, n̂ | Normal sesuai winding dan normal satuan |
| C, L, l | Centroid, posisi cahaya, arah menuju cahaya |
| E, G, b | Posisi learning camera, target, reference up |
| F, R, U | Forward, right, true up sebelum normalisasi |
| f, r, u_c | Basis satuan kamera |
| M_cam | Matriks dengan baris r, u_c, f |
| d | Jarak bidang proyeksi, positif |

Facing, occlusion, clipping, dan rendered adalah konsep berbeda. Hasil aljabar perspektif untuk depth negatif dapat ditampilkan, tetapi titik tidak dipaksa berada di depan kamera. Koordinat proyeksi berbeda dari piksel.

Simbol `=` untuk nilai eksak; aproksimasi tambahan harus memakai `≈`. Identitas vertex asli tidak ditukar untuk memperbaiki winding visual.
