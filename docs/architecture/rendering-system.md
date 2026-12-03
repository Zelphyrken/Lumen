# Rendering dan navigasi

FR-SCN-01–11; FR-VPT-01–18; PRD §22–26.

Three.js WebGL 2 menerima geometri sumber dan matriks hasil engine melalui boundary numerik. Primitive GPU dapat menggandakan vertex untuk flat shading; index face dan source vertex tetap merujuk geometri logis. Normal matematis mengikuti urutan vertex, termasuk sesudah refleksi.

Renderer menjadwalkan frame saat kamera, scene, overlay, selection, ukuran, atau animasi berubah. Damping berhenti saat stabil. Geometry, material, control, observer, worker, dan animation controller dibersihkan saat diganti atau dilepas. Context loss menampilkan status tanpa menghapus dokumen.

Navigation Camera memakai OrbitControls, zoom eksponensial yang menormalisasi wheel deltaMode, frame selection, tujuh preset, dan projection toggle. Learning Camera dihitung eksak dan diadaptasi dari depth positif ke kamera Three.js yang melihat −Z. Orbit mengembalikan view-through ke navigation view.

Label menggunakan prioritas, collision check, viewport clipping, dan raycast occlusion, dengan budget 32 label. Koordinat tetap tersedia di inspector ketika label disembunyikan. Grid XZ adaptif dapat dilengkapi bidang XY/YZ. Overlay tidak mengubah input matematika.

Mathematical Lighting memakai intensity domain per face. Mesh di atas 2000 face dihitung dalam worker yang dapat dibatalkan; hasil lama tidak diterapkan setelah input berubah. Face yang belum selesai atau tidak terdefinisi ditampilkan netral. Solid memakai pencahayaan visual Three.js.

Timeline geometri bersifat visual. Rotasi tunggal menginterpolasi sudut pada sumbunya; arbitrary matrix memakai transisi posisi. Nilai antara tidak ditulis kembali ke state eksak. Seek merekonstruksi snapshot tanpa membutuhkan playback sebelumnya.

Orbit native dan sesi 30 menit pada RTX 4050 sudah diukur; metode, ukuran canvas, resource, dan budget memori dijelaskan di `docs/testing/performance.md`. Hasil browser software rendering tidak dipakai sebagai sign-off GPU. Pengujian iGPU dan toleransi driver lintas perangkat tetap terpisah.
