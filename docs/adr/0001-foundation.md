# ADR 0001 — Implementasi awal sesuai PRD

Tanggal: 2026-12-03. Status: implementasi konservatif dalam scope PRD §46, tanpa perubahan stack/lingkup.

1. Mempertahankan seluruh stack wajib dan memasang font lokal. Versi hasil resolusi dikunci oleh pnpm-lock.yaml dan Cargo.lock; versi konkret tercatat di laporan dependency.
2. Field Q(√2,√3) dan expression tree dipilih untuk memenuhi sudut istimewa serta akar normalisasi. Ekspresi di luar kemampuan predicate eksak ditolak dengan status terstruktur.
3. Source geometry/project memakai token rasional string. Tidak ada konversi float→pecahan ketika save/open.
4. Native file access dipusatkan di Rust: dialog memberi akses pada path yang dipilih, overwrite hanya untuk path yang pernah diberikan. Tempfile dalam direktori tujuan dan atomic persist menjaga file lama saat gagal.
5. Windows installer memakai NSIS dengan embedded offline WebView2 installer (TBD-03/04). Ukuran distribusi meningkat; verifikasi mesin bersih tanpa WebView2 tetap wajib.
6. OBJ memakai ear clipping dengan predicate eksak untuk polygon planar sederhana; maksimal 256 vertex per polygon sebagai complexity budget. Batas global 20 MiB, 100.000 vertex/segitiga tetap mengikuti PRD.
7. OBJ dan lighting mesh besar memakai worker. Rendering tetap WebGL 2; tidak ada WebGPU atau renderer kedua.
8. Ikon awal berupa kubus geometris milik proyek. Tema, font, dan palet langsung mengikuti PRD.

Pada tahap fondasi PDF/prototipe belum tersedia. Pengguna kemudian menyediakan berkas asli di `E:/Download`; verifikasi halaman, klarifikasi translasi afin, delapan fixture contoh, dan review Forma dicatat pada 2026-12-03 di `docs/academic/`. Tidak dibuat benchmark atau data usability fiktif. Sign-off perangkat dan sesi panjang dicatat terpisah dari build/test otomatis.
