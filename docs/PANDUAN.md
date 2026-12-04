# Panduan TenMon (untuk Anda)

Dokumen ini menjelaskan proyek dan cara kerjanya dengan bahasa awam. Dokumen teknisnya ada di `docs/BLUEPRINT.md`, dan itu bacaan untuk Claude dan tim bot.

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
| `CLAUDE.md` | Ingatan dan aturan untuk Claude (pemantik) | Claude |
| `AGENTS.md`, `GEMINI.md` | Aturan kerja untuk semua AI di tim | orchestrator, DeepSeek, Hydrogen, Luna |
| `docs/TEAM.md` | Struktur tim: peran, jalur kerja, branch, alur pemeriksaan, dan **teks instruksi bot OpenBot siap tempel** | Semua |
| `docs/STATUS.md` | Papan status tugas (diisi orchestrator) | Semua |
| `docs/discussions/` | Ruang diskusi tertulis Claude ↔ orchestrator | Claude, orchestrator |
| `README.md` | Penjelasan publik untuk juri (bahasa Inggris) | Juri, publik |
| `docs/BLUEPRINT.md` | Rancangan teknis lengkap (status: DRAFT) | Claude, tim bot, Anda |
| `docs/DECISIONS.md` | Catatan keputusan: apa yang dipilih, dibuang, dan dikoreksi | Semua |
| `docs/PANDUAN.md` | Dokumen ini | Anda |
| `docs/tasks/` | Kartu tugas (ditulis orchestrator dari rencana Claude) | orchestrator, Hydrogen, Luna |
| `docs/research/` | Laporan riset dan 5 catatan mentah, semua dengan sumber | Rujukan |
| `.env.example` | Daftar kunci yang dibutuhkan (kosong) | Anda |

---

## 3. Siapa mengerjakan apa

Bayangkan sebuah proyek konstruksi:

| Peran | Siapa | Analogi | Tugasnya |
|---|---|---|---|
| **Pemilik** | Anda | Pemilik rumah | Memutuskan, memegang semua akun, kunci, dan anggaran; menggabungkan hasil ke `main`; satu-satunya yang boleh deploy, posting, dan submit |
| **Otak** | Claude (Claude Code, di laptop Anda) | Arsitek kepala | Rancangan dan rumus, rencana kerja, menyetujui kartu tugas yang sensitif, **pemeriksa terakhir** semua pekerjaan |
| **Manajer** | Orchestrator OpenBot | Mandor | Berdiskusi dengan Claude, memecah rencana jadi kartu tugas, membagi tugas ke pekerja, **pemeriksa pertama**, mengisi papan status. **Tidak menulis kode**, supaya pemeriksaannya jujur |
| **Pekerja** | DeepSeek V4.1 Flash | Tukang hitung | Rumus inti (biaya manipulasi, putusan) dan program on-chain |
| **Pekerja** | Gemini Hydrogen | Tukang serba bisa | Kerangka repo, pembaca data blockchain, resolver pm-AMM, logika web, dan **hitungan pembanding** (rumus yang sama ditulis terpisah untuk mengecek DeepSeek) |
| **Pekerja** | GPT-6 Luna | Tukang cepat | Tugas sempit yang jelas: klien API CoinGecko dari dokumentasi, data uji, catatan verifikasi, teks README dan submission, teks tampilan, badge |

Alasan pembagian ini, menurut klaim pembuat tiap model (belum terbukti): **DeepSeek** melaporkan skor coding dan penalaran yang tinggi (angka dari DeepSeek sendiri), **Hydrogen** untuk coding sehari-hari yang cepat dan murah, dan **Luna** untuk tugas sempit bervolume tinggi. Setelah tiap pekerja menyelesaikan 2 tugas, orchestrator melaporkan hasil nyatanya, dan pembagian bisa digeser.

**Satu hal penting:** Claude tidak bisa berbicara langsung dengan bot di OpenBot. Jembatannya adalah **repo GitHub** (semua tulisan ada di file, di branch `ops`) dan **Anda** yang menyampaikan pesan singkat, misalnya "orchestrator sudah menjawab". Di dalam OpenBot, orchestrator menyerahkan tugas langsung ke ketiga pekerja.

---

## 4. Cara mulai di folder baru (langkah demi langkah)

**Langkah 1: buka Claude di folder ini**
1. Buka terminal, lalu jalankan: `cd C:\Users\User\Documents\ListGate` (nama foldernya tetap ListGate)
2. Jalankan `claude`.
3. Ketik: **`lanjutkan`**

Claude otomatis membaca `CLAUDE.md`, jadi ia ingat semua yang kita bahas. Ia akan merangkum posisi terakhir lalu memandu langkah 2–5 di bawah. Ujungnya adalah persetujuan **BLUEPRINT §0**: 7 keputusan, masing-masing sudah ada rekomendasinya.

**Langkah 2: siapkan GitHub (Claude memandu)**
1. Buat repo **privat** dulu untuk TenMon (dijadikan publik sebelum submission).
2. Lindungi branch `main`: wajib lewat pull request, dan hanya Anda yang boleh merge.
3. Buat branch `ops` (papan pengumuman: semua dokumen, kartu tugas, dan status ada di sini).
4. Buat token GitHub *fine-grained* yang hanya berlaku untuk repo ini (izin *contents* dan *pull requests*: baca-tulis). Token ini untuk bot, dan disimpan di vault OpenBot, **bukan di chat**.

**Langkah 3: siapkan OpenBot**
1. Masukkan API key DeepSeek, Gemini (Google AI Studio), dan OpenAI ke vault OpenBot. **Pasang batas biaya** di ketiga akun API, karena pemakaiannya dibayar per token.
2. Tempel teks instruksi dari `docs/TEAM.md` bagian 6: §6.1 ke orchestrator, §6.2 ke DeepSeek, §6.3 ke Hydrogen, §6.4 ke Luna.
3. Atur orchestrator supaya bisa menyerahkan tugas ke ketiga pekerja.
4. Nyalakan **Approvals** untuk deploy, mengirim pesan atau email, pembelian, posting, dan membuka issue/PR di repo orang lain.

**Langkah 4: diskusi pertama Claude ↔ orchestrator**
1. Ke orchestrator: *"Start now: pull ops and follow your instructions, section 4."* Ia akan menjawab kritik di `docs/discussions/01` dan membagi 4 kartu verifikasi (V-01..V-04) ke pekerja. Belum ada kode produk.
2. Setelah orchestrator selesai, ke Claude: *"orchestrator sudah menjawab di discussions/01"*.
3. Claude menanggapi, memperbaiki BLUEPRINT, lalu meminta persetujuan Anda untuk §0.

**Langkah 5: rencana kerja**
Setelah Anda menyetujui BLUEPRINT, Claude menulis `docs/PLAN.md`. Orchestrator memecahnya menjadi kartu tugas, dan kartu yang sensitif (hitungan, on-chain, kunci, uang) disetujui Claude dulu. **Tidak ada yang menulis kode sebelum BLUEPRINT berstatus `APPROVED`.**

---

## 5. Siklus kerja untuk setiap tugas

```
Claude: PLAN.md ─→ orchestrator: kartu tugas ─→ (kartu sensitif? Claude setujui dulu)
                                │
                                ▼
       DeepSeek / Hydrogen / Luna mengerjakan di branch sendiri (w/<nama>/T-xx), lalu melapor
                                │
                                ▼
            orchestrator: pemeriksaan pertama (PASS / perbaikan), buka PR ─→ Anda: "Claude, review T-xx"
                                                                  │
                                                                  ▼
            Claude: pemeriksaan terakhir (APPROVE / perbaikan) ─→ Anda klik merge PR ke main
```

Aturannya:
- Kode bot hanya di-push ke **branch tugasnya sendiri**; dokumen (kartu, laporan, status) ke branch `ops`. `main` hanya digabung oleh Anda setelah Claude APPROVE.
- Status setiap tugas terlihat di `docs/STATUS.md`.
- Kalau Claude meminta perbaikan, perbaikannya tertulis di kartu tugas. Cukup bilang ke orchestrator: *"Claude's review of T-xx is on the card. Dispatch the fixes."*
- Setelah 3 putaran tanpa APPROVE, Claude dan orchestrator menyusun ulang tugas itu di file diskusi.

---

## 6. Checklist akun dan kunci (Anda sendiri yang mengklaim)

- [ ] **OrbitFlare: SEGERA.** Gratisnya hanya seminggu sejak hackathon mulai. Daftar di orbitflare.com, gabung Discord mereka, buka tiket berisi email akun dan nama hackathon (*Perps and Prediction Markets*).
- [ ] **Helius**: daftar di dashboard.helius.dev, lalu kirim email akun lewat Telegram ke **@bradyowen** untuk minta Developer plan gratis 1 bulan.
- [ ] **Kunci Analyst CoinGecko**: isi form akses dari halaman track CoinGecko **sebelum 12 Des 23:59 UTC (13 Des 06:59 WIB)**.
- [ ] **Daftar di hackathon Solana**: hackathons.solana.com, halaman *Perps and Prediction Markets*.
- [ ] **GitHub**: buat repo publik untuk TenMon. Claude akan memandu, dan push hanya dilakukan dengan izin Anda.
- [ ] Salin `.env.example` menjadi `.env`, lalu isi kuncinya. **Jangan pernah** mengirim isi `.env` ke chat mana pun.
- [ ] **API key DeepSeek**, **API key Gemini** (Google AI Studio) dan **API key OpenAI**, masing-masing dengan **batas biaya**, disimpan di vault OpenBot.
- [ ] **OpenBot**: orchestrator + 3 pekerja (DeepSeek, Hydrogen, Luna) dengan instruksi dari `docs/TEAM.md` §6, plus Approvals menyala.
- [ ] **Token GitHub fine-grained** khusus repo TenMon, disimpan di vault OpenBot.
- [ ] (Opsional) CoinGecko MCP dan Agent Skill untuk bot, supaya mereka paham API CoinGecko.

---

## 7. Jadwal (WIB = UTC+7)

| Tanggal | Target |
|---|---|
| 3–4 Des | Rancangan disetujui; fondasi kode; data kolam dari CoinGecko; hitungan dasar plus tes (M0) |
| 5–6 Des | Profil oracle, 3 skenario, putusan, halaman laporan token (M1) |
| 7 Des | Papan putusan on-chain di devnet; pasar prediksi pm-AMM yang dibatasi gerbang (M2) |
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
6. Push, deploy, posting X, atau mengirim apa pun keluar **hanya dengan keputusan Anda**.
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

---

## 10. Kalau macet

- **Bingung soal apa saja:** tanya Claude dengan bahasa biasa, misalnya "jelaskan kenapa skenario C lebih mahal".
- **Pekerja terus gagal pada hal yang sama:** minta Claude dan orchestrator memecah tugasnya menjadi lebih kecil, atau memindahkannya ke pekerja lain.
- **Anda kewalahan menyampaikan pesan:** cukup kirim kalimat pendek dari bagian 11, karena isi lengkapnya sudah ada di file.
- **Waktu mepet:** minta Claude memangkas lingkup. Satu irisan yang sempurna lebih baik daripada banyak fitur setengah jadi.

## 11. Template kalimat siap pakai

- Ke Claude: `lanjutkan` · `review T-03` · `orchestrator sudah menjawab di discussions/01` · `cek kartu T-05 (gated)` · `merge T-03` · `jelaskan bagian X dengan bahasa awam` · `pangkas lingkup untuk 8 Des`
- Ke orchestrator: `Pull ops, read docs/STATUS.md and continue as manager.` · `Answer docs/discussions/0N as AGENTS.md says.` · `Claude's review of T-03 is on the card. Dispatch the fixes.`
- Ke DeepSeek/Hydrogen/Luna biasanya tidak perlu, karena orchestrator yang membagi tugas. Kalau perlu langsung: `Pull ops. Do docs/tasks/T-03-<nama>.md. Follow AGENTS.md. Report at the bottom of the card on ops.`
