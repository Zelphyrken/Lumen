# State dan history

Zustand memisahkan Project, selection, playback, workspace, dan preferences. Project menyimpan string rasional sumber, transform specification, kamera, cahaya, dan modul aktif. Derived result dibangun ulang saat open.

Command memvalidasi schema dan komposisi sebelum mengganti Project. History menyimpan paling banyak 100 snapshot dengan structural sharing. Undo/redo membuat revisi baru, menghentikan playback, dan memulihkan input. Navigation camera, hover, layout, dan playback tidak masuk history dokumen.

Draft invalid tetap berada di input lokal dan mendaftarkan status terpisah. Hasil valid sebelumnya dipertahankan, playback/save dinonaktifkan sampai draft diterapkan atau dibatalkan. Reset/preset/open/undo memulihkan field sesuai dokumen.

`revision` mengidentifikasi hasil perhitungan dan membatalkan sesi lama. Worker pencahayaan dibatalkan berdasarkan referensi input geometri, transformasi, dan cahaya. Preferensi kamera dan overlay tidak memicu perhitungan domain.

Dirty state berbeda dari keberadaan file. Project baru belum pernah disimpan walaupun tidak berubah. Save menandai snapshot yang benar-benar ditulis; edit saat save tidak ikut ditandai tersimpan.
