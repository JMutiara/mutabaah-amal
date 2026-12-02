# Mutabaah Amal — Frontend (GitHub Pages)

Sistem checklist amalan harian & analitik konsistensi untuk kumpulan (±100 ahli).
Frontend statik (HTML/CSS/JavaScript tulen) yang berkomunikasi dengan **Google Apps Script REST API** melalui `fetch()`.

```
index.html              ← halaman tunggal (SPA)
css/style.css           ← sistem reka bentuk (ungu, mod gelap, mobile-first)
js/config.js            ← ⚠️ ISI GAS_URL di sini sebelum deploy
js/core.js              ← utiliti, ikon, analitik, carta SVG, modal/toast
js/api.js               ← fetch ke Apps Script + sync optimistic
js/admin.js             ← halaman admin
js/app.js               ← log masuk, navigasi, halaman ahli, permulaan
favicon.svg · manifest.webmanifest · .nojekyll
```

**Backend** (`Kode.gs`) tidak disimpan dalam repository ini — ia ditampal terus ke editor Apps Script.

Panduan penuh: lihat `PANDUAN-INSTALASI.md`.

## Kemas kini selepas mengubah fail

```bash
git add .
git commit -m "Penerangan perubahan"
git push
```

Jika mengubah `css/` atau `js/`, naikkan nombor `?v=2.0.0` dalam `index.html` supaya pelayar memuat versi baharu.
