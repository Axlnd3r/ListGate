# Panduan TenMon (untuk Anda)

Dokumen ini menjelaskan proyek dan cara kerjanya dengan bahasa awam. Dokumen teknisnya ada di `docs/BLUEPRINT.md` dan `docs/PLAN.md`; itu bacaan untuk Claude dan para pekerja.

---

## 1. Proyek ini apa, dalam 30 detik

Banyak aplikasi kripto (perps, pinjaman, pasar prediksi) bergantung pada **harga sebuah token**. Untuk token kecil, harga itu sering diambil dari **satu kolam kecil** di exchange terdesentralisasi. Kolam kecil mudah "diborong" untuk memalsukan harganya, dan yang rugi adalah aplikasi yang memercayai harga itu.

**TenMon adalah pemeriksa kelayakan sebelum sebuah pasar dibuka.** Satu-satunya pertanyaannya:

> *Berapa ongkos memalsukan harga token ini, dibanding berapa uang yang bisa dicuri dari pasarnya?*

Hasilnya:
- putusan **LULUS / WASPADA / GAGAL**;
- **ukuran pasar maksimum yang aman**;
- semua asumsinya ditulis terbuka;
- putusannya disimpan di blockchain Solana, sehingga program lain bisa otomatis menolak pasar yang tidak aman.

Contoh nyatanya kasus **Solend USDH (2022)**. Harga USDH hanya dibaca dari satu kolam. Penyerang memakai modal $113 ribu dan meninggalkan utang macet $1,26 juta. TenMon dirancang untuk menangkap pola seperti ini **sebelum** terjadi.

---

## 2. Isi folder ini

| File / folder | Isinya | Untuk siapa |
|---|---|---|
| `CLAUDE.md` | Ingatan dan aturan untuk Claude (hanya di laptop Anda, tidak ikut ke GitHub) | Claude |
| `AGENTS.md`, `GEMINI.md` | Aturan kerja untuk semua AI di tim | Semua pekerja |
| `docs/workers/` | Instruksi lengkap untuk tiap pekerja (DeepSeek, Hydrogen, Luna) | Pekerja |
| `docs/TEAM.md` | Struktur tim, jalur kerja, branch, cara kerja | Semua |
| `docs/BLUEPRINT.md` | Rancangan teknis (status: **APPROVED**) | Claude, pekerja, Anda |
| `docs/PLAN.md` | Rencana kerja: 17 tugas + kartu verifikasi, lengkap dengan angka uji | Pekerja, Claude |
| `docs/STATUS.md` | Papan status tugas (diisi Claude) | Semua |
| `docs/DECISIONS.md` | Catatan keputusan: apa yang dipilih, dibuang, dan dikoreksi | Semua |
| `docs/tasks/` | Daftar perbaikan dari Claude, kalau ada | Pekerja |
| `docs/research/` | Riset dengan sumber; `verify/` berisi catatan verifikasi pekerja | Rujukan |
| `private/` | Catatan rahasia (tidak pernah ikut ke GitHub) | Claude, Anda |
| `README.md` | Penjelasan publik untuk juri (bahasa Inggris) | Juri, publik |
| `.env.example` | Daftar kunci yang dibutuhkan (kosong) | Anda |

---

## 3. Siapa mengerjakan apa

| Peran | Siapa | Analogi | Tugasnya |
|---|---|---|---|
| **Pemilik** | Anda | Pemilik rumah | Memutuskan; memegang akun, kunci, dan anggaran; **menjalankan tiap tugas dengan satu perintah**; klik merge; satu-satunya yang boleh deploy, posting, dan submit |
| **Otak + manajer** | Claude (di laptop Anda) | Arsitek kepala sekaligus mandor | Rancangan, rumus, rencana; memilih tugas berikutnya untuk tiap pekerja; **memeriksa semua hasil**; mengisi papan status |
| **Pekerja** | DeepSeek V4.1 Flash (lewat OpenCode, di WSL) | Tukang hitung | Rumus inti dan program on-chain |
| **Pekerja** | Gemini 4 Hydrogen (lewat Antigravity CLI `agy`, di WSL) | Tukang serba bisa | Kerangka repo, pembaca data blockchain, resolver pm-AMM, web, dan **hitungan pembanding** untuk mengecek DeepSeek |
| **Pekerja** | GPT-6 Luna (lewat Codex CLI, di WSL) | Tukang rapi | Tugas sempit yang jelas: klien CoinGecko dari dokumentasi, catatan verifikasi, teks tampilan, papan putusan, README |

Pembagian ini berdasarkan klaim pembuat tiap model, belum terbukti. Setelah tiap pekerja menyelesaikan 2 tugas, Claude menilai hasil nyatanya, dan pembagian bisa digeser.

Ketiga pekerja bekerja di **folder salinan repo masing-masing** di WSL (`~/tenmon/deepseek`, `~/tenmon/hydrogen`, `~/tenmon/luna`), jadi mereka tidak saling mengganggu.

---

## 4. Persiapan sekali saja

**Langkah 1: kunci branch di GitHub (wajib sebelum tugas pertama)**
Pekerja memakai akun GitHub Anda untuk push, jadi pagar ini yang mencegah salah push ke `main`.
1. Buka github.com/Axlnd3r/TenMon → **Settings** → **Rules** → **Rulesets** → **New ruleset** → **New branch ruleset**.
2. Ruleset pertama:
   - nama `main`; *Enforcement status*: **Active**;
   - target: **Include default branch**;
   - centang **Restrict deletions**, **Require a pull request before merging** (*required approvals*: 0), dan **Block force pushes**;
   - **Bypass list: biarkan kosong.** Simpan.
3. Ruleset kedua:
   - nama `ops`; target: *Include by pattern* `ops`;
   - centang **Restrict deletions** dan **Block force pushes**. Simpan.
4. Bilang ke Claude: **"ruleset sudah"**. Claude akan mengeceknya dari luar.

**Langkah 2: login OpenCode (untuk DeepSeek)**
DeepSeek dijalankan lewat OpenCode dengan akun OpenCode Anda, jadi tidak perlu API key DeepSeek.
1. Buka terminal **Ubuntu (WSL)** dan ketik `opencode auth login`.
2. Pilih **OpenCode**, lalu login dengan akun OpenCode Anda (gratis; biasanya lewat browser). Cara lain: ketik `opencode`, lalu `/connect` → **OpenCode**.
3. Bilang ke Claude: **"opencode sudah login"**. Claude akan mencari nama model DeepSeek V4.1 Flash di akun Anda dan memasangnya.

**Langkah 3: pasang dan masuk ke Antigravity dan Codex (di terminal WSL)**
1. Pasang **bubblewrap** (alat "kurungan" yang dibutuhkan Codex): `sudo apt install -y bubblewrap`.
2. Pasang agy dengan **cara resmi Google**, bukan lewat snap. Versi snap dibuat pihak lain, dan ia mengurung agy sehingga Node 24 dan login git tidak terlihat.
   - `sudo snap remove --purge antigravity-cli` (kalau sebelumnya terpasang lewat snap; `--purge` ikut menghapus data login lamanya);
   - `curl -fsSL https://antigravity.google/cli/install.sh | bash`;
   - tutup lalu buka lagi terminalnya, lalu cek `command -v agy`. Hasilnya harus `/home/<nama>/.local/bin/agy`.
3. Ketik `agy`, pilih **Google OAuth**, dan login dengan akun Google Anda. Setelah selesai, keluar dengan `/exit` atau Ctrl+C.
4. Codex di WSL sudah login dengan ChatGPT. Kalau nanti diminta login lagi, ikuti petunjuknya.

**Penting:** pekerja selalu dijalankan dengan `tenmon <pekerja> <kartu>`. **Jangan** mengetik `codex`, `agy` atau `opencode` langsung di folder `/mnt/c/.../ListGate`. Folder itu milik Claude dan berisi catatan privat.

**Langkah 4: uji coba ketiga pekerja (kartu V-00)**
Buka **tiga** jendela terminal WSL dan ketik satu perintah di tiap jendela:
```
tenmon deepseek V-00
tenmon hydrogen V-00
tenmon luna V-00
```
Tiap pekerja akan membaca instruksinya sendiri, mengecek alat-alatnya, lalu push catatan kecil. Kalau pekerja meminta izin menjalankan perintah, baca singkat lalu setujui, asalkan tidak menyentuh `main`, kunci, atau deploy.

**Langkah 5:** bilang ke Claude **"V-00 selesai"**, sekalian dengan pesan error kalau ada.

---

## 5. Siklus kerja untuk setiap tugas

```
Claude: "tugas berikutnya: Luna → V-02"
          │
          ▼
Anda (terminal WSL): tenmon luna V-02
          │
          ▼
Luna mengerjakan di branch w/luna/V-02, push, lalu bilang "V-02 selesai"
          │
          ▼
Anda ke Claude: "V-02 selesai"
          │
          ▼
Claude memeriksa ─→ APPROVE: Claude memberi link PR, Anda klik "Create pull request" lalu "Merge"
                └→ Perbaikan: Claude menulis daftar perbaikan, Anda jalankan lagi: tenmon luna V-02
```

Aturannya:
- Pekerja hanya push ke **branch tugasnya sendiri**. `main` hanya berubah lewat PR yang Anda merge.
- Status setiap tugas ada di `docs/STATUS.md`.
- Satu pekerja mengerjakan satu tugas dalam satu waktu. Ketiganya boleh jalan bersamaan.
- Setelah 3 putaran perbaikan tanpa APPROVE, Claude memecah atau mengubah tugas itu.

---

## 6. Checklist akun dan kunci (Anda sendiri yang mengklaim)

- [x] **OrbitFlare**: akses sudah didapat (4 Des). Catat tanggal berakhirnya paket gratis dari dashboard OrbitFlare dan beri tahu Claude.
- [ ] **Helius**: daftar di dashboard.helius.dev, lalu kirim email akun lewat Telegram ke **@bradyowen** untuk minta Developer plan gratis 1 bulan. *(Sedang diproses, 4 Des. Kunci gratisnya sudah bisa dipakai sambil menunggu.)*
- [x] **Kunci Analyst CoinGecko**: sudah diterima (4 Des).

**Tempat semua kunci:** satu file di WSL, `~/.config/tenmon/.env`. File ini di luar folder repo, dan semua pekerja dilarang membukanya.
1. Di terminal Ubuntu: `mkdir -p ~/.config/tenmon && nano ~/.config/tenmon/.env`. Pakai `nano`, bukan `echo`, supaya kunci tidak tercatat di riwayat terminal.
2. Isi seperti ini, lalu simpan (Ctrl+O, Enter, Ctrl+X):
   ```
   COINGECKO_API_KEY=<kunci Analyst>
   COINGECKO_BASE_URL=https://pro-api.coingecko.com/api/v3
   ORBITFLARE_RPC_URL=<URL RPC dari dashboard OrbitFlare>
   ORBITFLARE_WS_URL=<URL WebSocket dari dashboard OrbitFlare>
   MAINNET_RPC_URL=<sama persis dengan ORBITFLARE_RPC_URL untuk sekarang>
   HELIUS_API_KEY=<menyusul>
   ```
3. Kunci file-nya: `chmod 600 ~/.config/tenmon/.env`.
4. **Jangan** taruh kunci di folder `~/tenmon/...` atau `/mnt/c/.../ListGate`, dan jangan pernah tempel kunci di chat mana pun.
- [ ] **Daftar di hackathon Solana**: hackathons.solana.com, halaman *Perps and Prediction Markets*.
- [x] **Ruleset GitHub** untuk `main` dan `ops` (bagian 4, langkah 1). Dicek Claude 4 Des.
- [ ] **Login OpenCode** di WSL (bagian 4, langkah 2).
- [ ] **Login `agy`** (bagian 4, langkah 3).
- [ ] Salin `.env.example` menjadi `.env` saat Claude memintanya, lalu isi kuncinya. **Jangan pernah** mengirim isi `.env` ke chat mana pun.

---

## 7. Jadwal (WIB = UTC+7)

| Tanggal | Target |
|---|---|
| 4–5 Des | Uji pekerja (V-00); cek fakta (V-01..V-05); fondasi kode; hitungan dasar plus tes (M0) |
| 5–6 Des | Profil oracle, 3 skenario, putusan, halaman laporan token (M1) |
| 6–7 Des | Papan putusan on-chain di devnet; pasar prediksi pm-AMM yang dibatasi gerbang (M2) |
| **8 Des, 19:00 WIB** | Target submit Solana: README, screenshot, video ≤ 3 menit, link live (M3) |
| **9 Des, 04:00 WIB** | **Batas akhir mutlak** hackathon Solana |
| 9–15 Des | Pendalaman data CoinGecko, replay Solend USDH, pembaca Kamino (M4) |
| **13 Des, 06:59 WIB** | Batas form kunci gratis CoinGecko |
| **16 Des, 06:59 WIB** | **Batas akhir** hackathon CoinGecko |

---

## 8. Aturan emas

1. **Mainnet hanya dibaca.** Semua transaksi hanya di devnet (uang tes). Tidak ada uang sungguhan dan tidak ada token.
2. **Jangan pernah mencoba serangan** ke kolam atau protokol milik orang lain. Demo serangan hanya di devnet, di kolam dan pasar buatan kita sendiri.
3. Hipotesis serangan ke oracle milik protokol lain **belum terbukti**. Detailnya hanya ada di folder `private/` di laptop Anda (tidak ikut ke GitHub). Kalau kelak terbukti, laporkan diam-diam ke bug bounty protokol itu. Jangan pamerkan.
4. **Kunci API tidak boleh bocor.** Kunci yang bocor atau hasil yang dikarang membuat Anda **didiskualifikasi** dari hackathon CoinGecko.
5. Setiap angka di layar harus punya **sumber, waktu, dan label** (tepat / perkiraan / asumsi).
6. Push ke `main`, deploy, posting X, atau mengirim apa pun keluar **hanya dengan keputusan Anda**.
7. Jangan klaim didukung atau di-endorse sponsor mana pun.

---

## 9. Kamus istilah singkat

| Istilah | Arti awam |
|---|---|
| **Kolam (pool) DEX** | "Lapak" berisi dua token. Harganya ditentukan oleh perbandingan isinya |
| **Oracle** | Pelapor harga untuk smart contract |
| **Perps** | Taruhan naik/turun dengan leverage, tanpa tanggal jatuh tempo |
| **Bad debt** | Utang yang tidak akan kembali, karena jaminannya ternyata kurang bernilai |
| **Listing gate** | Pemeriksa kelayakan sebelum sebuah pasar dibuka |
| **Arbitrase** | Bot yang menarik harga kolam kembali ke harga wajar sambil mengambil untung |
| **Jito bundle** | Paket beberapa transaksi yang dieksekusi berurutan dalam satu slot, dan siapa pun bisa membelinya |
| **Slot / leader** | Satu "giliran blok" Solana (±0,4 detik). Leader adalah validator yang sedang memegang giliran |
| **TWAP / median / EMA** | Cara oracle merata-ratakan harga, supaya lonjakan sesaat tidak langsung dipakai |
| **Devnet / mainnet** | Jaringan uji coba (uang tes) / jaringan asli (uang sungguhan) |
| **pm-AMM** | Mesin pasar prediksi di Solana (dari PREDICT), dipakai untuk modul pasar prediksi kita |
| **Keeper** | Server yang rutin membaca harga lalu mengirimkannya ke blockchain |
| **WSL** | Linux (Ubuntu) yang berjalan di dalam Windows Anda. Tempat para pekerja bekerja |
| **Branch / PR / merge** | Cabang kerja terpisah / usulan menggabungkan cabang / tombol menggabungkannya ke `main` |

---

## 10. Kalau macet

- **Bingung soal apa saja:** tanya Claude dengan bahasa biasa, misalnya "jelaskan kenapa skenario C lebih mahal".
- **Pekerja error atau berhenti di tengah:** salin pesan error terakhirnya ke Claude.
- **Pekerja terus gagal pada hal yang sama:** minta Claude memecah tugasnya, atau memindahkannya ke pekerja lain.
- **Waktu mepet:** minta Claude memangkas lingkup. Satu irisan yang sempurna lebih baik daripada banyak fitur setengah jadi.

## 11. Template kalimat siap pakai

- **Ke Claude:**
  - `lanjutkan`
  - `ruleset sudah`
  - `V-00 selesai`
  - `T-03 selesai`
  - `merge T-03 sudah`
  - `jelaskan bagian X dengan bahasa awam`
  - `pangkas lingkup untuk 8 Des`
- **Di terminal WSL:** `tenmon <pekerja> <kartu>`, misalnya `tenmon deepseek T-02`, `tenmon hydrogen T-01` atau `tenmon luna V-02`.
