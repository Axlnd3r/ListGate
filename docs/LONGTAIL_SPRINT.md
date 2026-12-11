# ListGate × Long Tail: sprint 11–15 Desember 2026

> Taruh file ini di repo sebagai `docs/LONGTAIL_SPRINT.md`.
> Agent membaca file ini sebagai sumber kebenaran untuk sprint terakhir. Pesan siap-copas ada di bagian 5.

---

## 0. Konteks (wajib dibaca agent sampai habis)

### 0.1 Produk

ListGate adalah listing gate untuk perps dan prediction market di Solana. ListGate membaca pool PumpSwap dari mainnet pada satu slot, menghitung biaya memanipulasi harga yang dilihat oracle (empat jalur serangan), lalu membandingkannya dengan hadiah yang bisa dimenangkan trader. Hasilnya **PASS / WARN / FAIL** plus **ukuran pasar terbesar yang masih aman**. ListGate Markets membuka market pm-AMM di devnet yang ukurannya dibatasi gate, lalu me-resolve dari median 30 sampel harga.

Struktur repo (pnpm monorepo, Node 24, pnpm 12):
- `packages/core`: matematika murni (decimal.js, presisi 50, tanpa I/O). Fungsi utama `runGate`, `canonicalJson`, `sha256Hex`, resolver.
- `packages/data`: reader PumpSwap (RPC) dan client CoinGecko (`/onchain…`).
- `apps/web`: Next.js (halaman, API `/api/gate`, `/api/publish`, `/api/markets`, `/api/keeper`, dst.).

Hal yang tidak boleh diubah:
- Prefix memo lama: `tenmon:v1` (verdict), `tenmon:market:v1`, `tenmon:refuse:v1`, `tenmon:flag:v2`, `tenmon:resolve:v1`. Record onchain tidak bisa diubah. Versi baru cukup menaikkan sufiks (misalnya `tenmon:resolve:v2`), dan reader **harus tetap bisa membaca versi lama**.
- Nama package internal `@tenmon/*` dan env `TENMON_*` tetap seperti sekarang, karena rename di hari-hari terakhir terlalu berisiko. Cukup jelaskan di README.
- Branch `w/claude/realtoken` berisi pekerjaan yang belum di-merge. Jangan sentuh tanpa izin user.

### 0.2 Aturan hackathon yang mengikat

Sumber: listing Superteam Earn "Long Tail: Trading & Financial Markets with Coingecko Data", dibaca 10 Des 2026. Poin di bawah adalah ringkasan. Cek ulang listing aslinya sebelum submit.

- **Deadline:** 15 Des 2026, 23:59 UTC (= Rabu 16 Des 06:59 WIB). Pengumuman 22 Des.
- **Kriteria juri:**
  1. Usefulness: masalah nyata untuk user yang spesifik.
  2. CoinGecko data at work: data CoinGecko menggerakkan produk dan dipakai dengan baik.
  3. Execution: berjalan end to end, dan juri bisa menjalankannya dari README.
  4. Solana integration.
  5. Design & demo: UX jelas dan cerita 3 menit yang jelas.
  6. Lensa track: angkanya benar, dan risikonya ditangani.
- **Eligibility:**
  - Proyek harus dibangun selama hackathon (mulai 1 Des). Proyek lama hanya boleh masuk dengan fitur baru yang terpisah, dan README wajib menjelaskannya.
  - Data CoinGecko harus menjadi bagian inti produk, dan proyek wajib memakai Solana.
  - API key bocor atau hasil yang dikarang = **diskualifikasi**.
- **Isi submission:**
  - Link live app, repo publik, dan video maksimal 3 menit yang bisa dibuka siapa pun lewat link.
  - README berisi langkah setup, `.env.example` tanpa key asli, bagian **"How Coingecko API is used"**, bagian **"How Solana is used"**, 2–4 screenshot/GIF, dan apa yang dibangun sejak 1 Des.
  - Atribusi CoinGecko di setiap layar yang menampilkan datanya.
- **Tidak dinilai:**
  - Mockup atau video konsep tanpa build yang jalan.
  - Menyebut CoinGecko tanpa pemakaian API yang berarti.
  - Recipe Builder Kit yang hanya diganti tampilannya.
  - Key bocor dan hasil karangan.

### 0.3 Temuan review yang harus dibereskan

1. **README belum memenuhi syarat:**
   - Belum ada link live app dan video.
   - Belum ada heading wajib ("How Coingecko API is used", "How Solana is used").
   - Ada 7 gambar, padahal syaratnya 2–4.
   - Belum ada bagian "dibangun sejak 1 Des".
2. **Klaim audit belum terbukti.** README bilang "anyone can audit it later", tapi kenyataannya:
   - Canonical input verdict hanya dikembalikan di response API saat publish (`gate-service.ts` → `canonicalInput`) dan **tidak disimpan di mana pun**.
   - Untuk resolusi market, 30 sampel harga **tidak disimpan**. Memo hanya berisi 32 karakter hex pertama dari hash-nya (`markets.ts`, `samples=${samplesHash.slice(0, 32)}`).
   - Akibatnya, belum ada verdict lama yang bisa di-re-run.
3. **Peran CoinGecko terlihat sekunder.** Angka utama (biaya manipulasi) dihitung dari reserve RPC. Ada juga kalimat di README yang terbaca seperti "data CoinGecko salah": 9 pool yang di-list CoinGecko dengan likuiditas $3k+ ternyata punya kedalaman quote < $1k onchain, lalu "ListGate reads the chain … instead of trusting the listing".
4. **Ada dua asumsi yang belum diukur:**
   - Arbitrase menutup selisih harga dalam 1 slot (`DEFAULT_ARB_CLOSE_SEC`).
   - Ambang pool "ramai" 60 trade per 15 menit (`ACTIVE_TRADES_15M`).
5. **Klaim fallback RPC tidak benar.** Footer (`apps/web/app/layout.tsx`) bilang "OrbitFlare as fallback", padahal kode hanya memakai satu `MAINNET_RPC_URL`. `env.ts` cuma memberi label nama provider.
6. **`.env.example` tidak sinkron:**
   - Variabel yang tidak dipakai: `HELIUS_API_KEY`, `ORBITFLARE_RPC_URL`, `ORBITFLARE_WS_URL`, `TENMON_DATA_DIR`, `TENMON_DATA_BASE_URL`, `BOARD_PROGRAM_ID`, `SAFETY_FACTOR` (safety factor adalah konstanta di core, tidak dibaca dari env).
   - Variabel yang dipakai tapi tidak tercantum: `TUSD_MINT`, `TEAM_WALLETS`, `MARKETS_FIXTURE`, `KEEPER_TARGET_OPEN`, `KEEPER_SECRET`, `KEEPER_MIN_POOL_AGE_SECS`, `KEEPER_DURATION_SECS`, `KEEPER_AUTO_OPEN`, `ACTIVE_TRADES_15M`, `TENMON_POOL`, `TENMON_LIVE`, `TENMON_LIVE_OUT`.
7. **Dokumen proses basi dan saling bertentangan:**
   - `docs/STATUS.md` masih "V-00 TODO" sejak 4 Des.
   - `docs/TEAM.md` dan `AGENTS.md` menyebut TenMon sebagai nama produk.
   - `docs/PLAN.md`, `docs/PANDUAN.md`, dan `docs/workers/` menjelaskan board program dan tim worker yang sudah tidak berlaku.
8. **Hasil test:**
   - Di Node 22 ada 63 test lulus, tapi `apps/web/test/markets.test.ts` gagal dimuat (named export `BN` dari `@anchor-lang/core`, modul CJS).
   - README menyebut 62 test.
   - Belum ada field `engines`.
9. Di layar sempit (sekitar 600 px), halaman utama punya scroll horizontal.
10. Angka README dari run 7 Des tidak bisa di-re-run sekarang.
11. Branch `data` untuk menyimpan bukti **belum ada** di remote.

### 0.4 Aturan kerja (wajib)

- **Hard rules di `AGENTS.md` tetap berlaku**:
  - Jangan mengarang fakta. Endpoint, parameter, field, dan plan CoinGecko dicek di docs.coingecko.com atau Docs MCP, lalu URL-nya dicantumkan di komentar kode.
  - Jangan memalsukan data.
  - Secret hanya di env.
  - Mainnet hanya dibaca, semua penulisan ke devnet.
  - Dilarang menyerang pool yang bukan milik kita.
  - Aksi keluar (deploy, post, PR ke repo lain, form) butuh izin eksplisit user.
- Sprint ini **menggantikan proses multi-worker** di `TEAM.md`. Hanya ada satu agent. Kerjakan di branch `longtail/M<n>` (misalnya `longtail/M0`), push branch-nya, beri user link compare. User yang merge ke `main`.
- **Jangan ubah matematika biaya di `packages/core`**, kecuali bug yang dibuktikan dengan test yang gagal. Jangan ubah safety factor (S = 3) atau ambang verdict.
- Setiap angka baru di layar wajib punya sumber, waktu/slot, dan label exactness (ikuti pola `Sourced<T>` yang sudah ada).
- Atribusi "Data provided by CoinGecko" (link ke https://www.coingecko.com/en/api) wajib ada di setiap halaman baru yang menampilkan data CoinGecko.
- Bahasa: kode, UI, README, dan commit dalam **bahasa Inggris**. Laporan ke user dalam **Bahasa Indonesia**.
- **Di luar scope**:
  - AI agent, prediksi harga, backtester.
  - Tipe pool baru (CLMM/DLMM).
  - Penulisan ke mainnet.
  - Rename package atau prefix memo.
  - Redesign UI.

---

## 1. Prioritas kalau waktu mepet

1. **Wajib (tanpa ini bisa gugur):** M0, deploy live, README dengan heading wajib, video, submit.
2. **Pembeda #1:** M1 (penyimpanan bukti + re-run CLI) dan halaman `/verify` + Tamper (M2 bagian 1).
3. **Pembeda #2:** M3 (pengukuran dengan data CoinGecko). Ini menutup kriteria yang paling lemah.
4. **Bonus:** kalimat "what flips", `/refusals`, `/judges`, kasus 8 Des, key matrix, stretch M3.

---

## 2. Milestone

### M0: Bersih-bersih dan fondasi (Jumat 11 Des)

**Tujuan:** repo rapi dan jujur, `.env.example` sinkron dengan kode, README punya kerangka yang memenuhi syarat, dan user bisa deploy sendiri.

Tugas:
1. Buat branch `longtail/M0`.
2. Pindahkan `docs/TEAM.md`, `docs/STATUS.md`, `docs/PLAN.md`, `docs/PANDUAN.md`, dan `docs/workers/` ke `docs/archive/`. Tambahkan `docs/archive/README.md` berisi kira-kira: "How TenMon was built (3–8 Dec 2026) with an AI team: Claude as reviewer, three CLI workers. Kept for transparency; not current."
3. Tambahkan satu baris di awal `docs/BLUEPRINT.md` dan `docs/DECISIONS.md`: "Historical design notes from TenMon (3–8 Dec 2026). Current behaviour is described in README.md." Folder `docs/research/` biarkan apa adanya.
4. Tulis ulang `AGENTS.md` supaya sesuai kondisi sekarang: produk bernama ListGate (dulu TenMon), satu agent, dan pointer ke `docs/LONGTAIL_SPRINT.md`. Bagian **Hard rules** disalin apa adanya; yang diperbarui hanya nama dan path. `GEMINI.md` boleh tetap.
5. Buat ulang `.env.example` dari pemakaian `process.env` yang sebenarnya (tunjukkan hasil grep-nya di laporan):
   - Satu komentar per variabel: fungsinya, fitur mana yang membutuhkan, dan default yang aman.
   - Semua secret dikosongkan. Hapus variabel yang tidak dipakai.
   - Setiap variabel baru dari sprint ini langsung ditambahkan.
6. Fallback RPC, pilih salah satu:
   - (a) Implementasikan `MAINNET_RPC_URL_FALLBACK`: retry sekali ke URL kedua saat error jaringan, 5xx, atau 429, dan catat provider yang benar-benar dipakai di note `Sourced`.
   - (b) Ubah teks footer supaya hanya menyebut yang benar.
   
   Pilih (a) kalau bisa selesai kurang dari 1 jam. Kalau tidak, pilih (b).
7. Tambahkan `"engines": { "node": ">=24" }` di `package.json` root. Kalau import `BN` di `markets.test.ts` bisa dibuat aman untuk Node 22 dengan perubahan kecil (default import lalu destructure), perbaiki. Kalau tidak, cukup `engines`.
8. Perbaiki scroll horizontal di viewport 375 px dan 600 px.
9. Buat kerangka README dengan heading **persis** seperti di bawah. Pindahkan konten lama ke heading yang sesuai, tapi angka run belum perlu final.
   - Ubah kalimat "instead of trusting the listing" menjadi cross-check dua sumber: CoinGecko memberi daftar pool dan likuiditas USD, ListGate membaca reserve persis dari chain, dan kalau keduanya berbeda, pool dikeluarkan dan kedua angka ditampilkan.
   - Placeholder yang boleh dipakai hanya `TODO(user): live URL` dan `TODO(user): video URL`. Jangan membuat link palsu.
10. Tulis `docs/DEPLOY.md` berisi langkah deploy Vercel untuk monorepo ini:
    - Root directory, install command, dan build command (cek konfigurasi sekarang).
    - Semua env var, ditandai mana yang secret.
    - Cara kerja keeper: berjalan setelah page view (throttled), plus scheduler opsional. Buat `.github/workflows/keeper.yml` yang memanggil `POST /api/keeper` dengan `Authorization: Bearer $KEEPER_SECRET` tiap 10 menit (repo secret `KEEPER_SECRET` dan `APP_URL` diisi user).
    - Cara mengecek saldo SOL devnet publisher.
    - **Matikan deployment Vercel untuk branch `data`** (cek opsi resminya di docs Vercel, misalnya `git.deploymentEnabled` atau Ignored Build Step, dan cantumkan URL-nya). Tanpa ini, setiap evidence yang ditulis akan memicu deployment.
11. Jalankan di Node 24: `pnpm install --frozen-lockfile && pnpm typecheck && pnpm test`, lalu build aplikasi web. Laporkan angkanya persis.

Kerangka README (heading persis):
```
# ListGate
<one-liner> · Live app · Demo video · Judges: start at /judges
## See it
## Why this matters
## What it does
## How Coingecko API is used
## How Solana is used
## Re-run any verdict
## Measured, not assumed
## Setup
## Built during the hackathon
## What ListGate does not catch
## What's next
## Credits and prior art
## Disclaimer
```

Acceptance M0:
- [ ] Di luar `docs/archive/`, tidak ada dokumen yang menyebut TenMon sebagai nama produk saat ini.
- [ ] `.env.example` cocok 1:1 dengan pemakaian di kode (bukti grep ada di laporan).
- [ ] Teks RPC di footer benar.
- [ ] Typecheck, test, dan build lulus di Node 24, dengan jumlah test yang persis.
- [ ] Semua heading wajib ada di README.
- [ ] `docs/DEPLOY.md` cukup jelas untuk dipakai user deploy sendiri.

---

### M1: Penyimpanan bukti dan re-run (Jumat–Sabtu, 11–12 Des)

**Tujuan:** setiap klaim yang dipublikasikan mulai sekarang bisa dijalankan ulang oleh siapa pun, **tanpa key**. "Re-run" di sini artinya: ambil input persis yang tersimpan, hash ulang, hitung ulang dengan kode open source, dan dapatkan angka yang identik. Kalau satu angka saja diubah, verifikasinya harus menolak.

Tugas:
1. **Parser canonical input** (`packages/core`, fungsi murni): `parseGateInput(canonical: string): GateInput`.
   - Bangun ulang setiap field Decimal dari string memakai schema bertipe (tanpa `any`), dengan konfigurasi `D` dari core.
   - Tolak field yang tidak dikenal atau hilang.
   - Property test pada fixture mainnet di `packages/data/fixtures` dan hand vectors:
     - `canonicalJson(parseGateInput(canonicalJson(input))) === canonicalJson(input)`
     - `runGate(parsed)` identik dengan `runGate(input)`.
2. **Verifikasi verdict** (core): `verifyVerdict({ memoText, canonical })` mengembalikan `{ hashOk, memoFields, recomputed: { verdict, maxSafeUsd, targetBps, S }, mismatches[] }`. Parser memo menerima `tenmon:v1` dan versi baru kalau ada. Test wajib:
   - Kasus jujur → semua cocok.
   - Ubah satu digit input → `hashOk = false`.
   - Ubah verdict di memo → mismatch.
3. **Verifikasi resolusi** (core): `verifyResolution({ memoText, samples })`.
   - Susun ulang string sampel persis seperti kode sekarang (`${at}:${price.toFixed()}` digabung dengan ","), lalu sha256.
   - Memo v1 hanya menyimpan 32 hex pertama, jadi bandingkan prefix dan tampilkan keterangan "128-bit prefix".
   - Hitung ulang median, lalu outcome terhadap strike. Buat test-nya.
4. **Evidence store** (`apps/web/lib/evidence.ts`, server-only):
   - Interface `EvidenceStore.put(kind, hash, json)`.
   - Implementasi lewat GitHub Contents API ke branch `data` milik `EVIDENCE_REPO` (default `Axlnd3r/ListGate`), path `evidence/<kind>/<hash>.json`, memakai `EVIDENCE_GITHUB_TOKEN` (fine-grained token, Contents read/write, hanya untuk repo ini). Cek endpoint resminya di docs.github.com dan cantumkan URL-nya.
   - Kalau branch `data` belum ada, **minta user membuatnya** (orphan dan kosong) atau minta izin untuk push branch itu.
   - Kalau env tidak diisi, store tidak melakukan apa-apa, dan API/UI menampilkan `evidence: { persisted: false, reason }`. Gagal menyimpan evidence **tidak boleh** menggagalkan publish, tapi harus dilaporkan.
   - Schema evidence `listgate-evidence/1`:
     ```json
     { "schema": "listgate-evidence/1", "kind": "verdict|resolve|market|flag|refuse|measure",
       "hash": "<sha256 hex dari canonical>", "canonical": "<string persis yang di-hash>",
       "summary": { }, "memo": "<teks memo>", "signature": "<tx devnet>",
       "network": "devnet", "createdAt": "<ISO UTC>",
       "codeCommit": "<VERCEL_GIT_COMMIT_SHA atau git sha lokal>", "sources": { } }
     ```
5. **Sambungkan ke semua titik publish:**
   - `/api/publish` (verdict).
   - Pembuatan market (canonical input gate yang dipakai untuk sizing).
   - Re-check/flag (canonical input saat re-check).
   - Refusal.
   - Resolusi. Memo baru `tenmon:resolve:v2` berisi hash sampel **64 hex penuh**, dan reader tetap menerima v1.
6. **CLI `packages/verify`** (package baru; boleh I/O). Perintah root `pnpm verify`:
   - `pnpm verify <devnet-signature>`:
     1. Ambil transaksi dari RPC devnet (default `https://api.devnet.solana.com`, bisa diganti lewat `VERIFY_DEVNET_RPC`).
     2. Ambil teks memo.
     3. Ambil evidence dari `https://raw.githubusercontent.com/<repo>/data/evidence/<kind>/<hash>.json`.
     4. Jalankan verifikasi core dan cetak tabel yang mudah dibaca.
     5. Exit 0 kalau semua cocok, 1 kalau tidak.
   - `pnpm verify --file <evidence.json>` untuk mode offline.
   - Harus jalan **tanpa env sama sekali**, dan memberi peringatan kalau `codeCommit` berbeda dari HEAD lokal.
   - Tangani 429 dengan retry dan backoff.
7. **Memo lama** (sebelum sprint ini): `pnpm verify` harus menyatakan dengan jelas "published before evidence storage (<tanggal>): only the hash is on-chain; inputs were not kept". Jangan menebak.
   - Opsional untuk resolusi lama: `--refetch` mengunduh ulang 30 candle 15 detik yang sama dari CoinGecko (perlu `COINGECKO_API_KEY`), lalu mengecek prefix hash dan median.
   - Cek di docs berapa lama data per detik disimpan CoinGecko. Kalau candle-nya sudah tidak tersedia, katakan itu.

Acceptance M1:
- [ ] Publish satu verdict devnet baru pada pool asli → file evidence muncul di branch `data` → `pnpm verify <sig>` di shell tanpa env menampilkan semua cek OK.
- [ ] Sama untuk satu resolusi baru (buka market pendek, lalu resolve).
- [ ] Salinan evidence yang diubah satu digitnya → `pnpm verify --file` gagal dengan pesan yang jelas.
- [ ] Semua test baru lulus, dan total jumlah test dilaporkan.

---

### M2: Halaman verify, Tamper, "what flips", Refusals (Sabtu 12 Des)

Tugas:
1. **Halaman `/verify/[signature]`**, plus kotak input di `/verify`:
   - Lakukan cek yang sama dengan CLI di server.
   - Tampilkan teks memo, link evidence, hasil cek hash, angka hitung ulang berdampingan dengan angka memo, `codeCommit`, dan perintah "Re-run locally".
   - Tombol **"Tamper with one number"**: salin canonical input, ubah `quoteReserve` +1% (tampilkan field yang diubah), hitung ulang. Hasilnya hash tidak cocok → status **REFUSED**, plus verdict yang akan keluar kalau data palsu itu dipercaya. Tidak ada penulisan apa pun.
2. Tambahkan link **"Re-run this verdict"** di setiap tempat yang menampilkan verdict, resolusi, flag, atau refusal yang sudah dipublikasikan: halaman pool setelah publish, panel evidence di market, dan daftar markets.
3. **What flips this verdict** (core, fungsi murni): `flipPoints(input, report)` menghitung:
   - (a) ukuran market saat verdict berubah ke WARN dan ke FAIL, dengan profile oracle yang sama;
   - (b) verdict pada ukuran sekarang di setiap profile oracle lain;
   - (c) persentase penurunan kedalaman quote saat verdict berubah ke WARN dan ke FAIL.
   
   Semuanya dihitung dengan **menjalankan ulang `runGate`** (bisection pada reserve yang diskalakan), bukan dengan rumus. Test wajib membuktikan monotonik dan konsistensi dengan `maxSafeUsd`.
   - Tampilkan satu kalimat di bawah setiap kartu verdict, misalnya: "Flips to WARN above $X · FAIL above $Y · FAIL if the oracle reads spot · WARN if quote depth falls Z%".
   - Tambahkan field `flips` di response `/api/gate`, dan dokumentasikan di README.
4. **Halaman `/refusals`**:
   - Dari registry memo, tampilkan market yang ditolak (`tenmon:refuse:v1`) dan flag/buys stopped (`tenmon:flag:v2`) beserta waktu, pool, biaya vs payout saat itu, dan link Re-run.
   - Tambahkan daftar statis jalur "tidak" lainnya: 422 saat tidak ada ukuran aman; 502 saat sumber data gagal (tanpa angka); pool berumur < 1 jam; pool sepi dihitung tanpa koreksi; satu pool per ticker.

Acceptance M2:
- [ ] `/verify` jalan untuk verdict baru dan resolusi baru. Memo lama menampilkan pesan jujur bahwa inputnya tidak disimpan.
- [ ] Tombol Tamper menghasilkan REFUSED.
- [ ] Setiap kartu verdict menampilkan kalimat flips, dan test `flipPoints` lulus.
- [ ] `/refusals` menampilkan memo asli dengan link, dan atribusi CoinGecko ada di tempat yang menampilkan datanya.

---

### M3: Measured, not assumed, dengan data CoinGecko (Minggu 13 Des)

**Tujuan:** mengganti dua label "assumed" dengan pengukuran dari data trade onchain CoinGecko, secara jujur. Fitur ini sengaja dibuat untuk kriteria "CoinGecko data at work" dan lensa "angkanya benar".

Tugas:
1. Cek endpoint trade per pool onchain di docs CoinGecko: path, plan yang dibutuhkan, batas jumlah trade dan jendela waktu, field yang tersedia, dan resolusi timestamp. Cantumkan URL docs di kode. Tambahkan `cg.poolTrades(pool)` di `packages/data`, lengkap dengan test fixture yang direkam dari pool asli (sama seperti fixture lain).
2. **Job pengukuran** (script + API route, read-only):
   - Sampel = pool di board sekarang + maksimal 40 pool terbaru dengan likuiditas ≥ ambang (config).
   - Untuk tiap pool:
     - Ambil trade, lalu susun deret harga USD token base dari harga eksekusi setiap trade. Sebutkan field mana yang dipakai, dan kenapa.
     - Deteksi **push**: perubahan ≥ 5% (config) antar trade berurutan.
     - **Waktu kembali**: waktu sampai trade berikutnya kembali ke dalam setengah pergerakan tadi. Kalau tidak pernah kembali di dalam jendela, catat sebagai *censored*.
     - **Aktivitas**: jumlah trade per 15 menit.
3. **Hasil**:
   - Tabel per pool berisi:
     - jumlah trade dan jendela waktu;
     - aktivitas per 15 menit dan jumlah push;
     - median waktu kembali (detik);
     - % push yang kembali dalam ≤ 7 detik (jarak sampel keeper median) dan ≤ 15 detik (jarak sampel resolver);
     - % censored.
   - Agregat dipisah antara pool dengan aktivitas ≥ `ACTIVE_TRADES_15M` dan di bawahnya.
4. **Kunci dulu sebelum ditampilkan**:
   - Simpan dataset sebagai evidence `kind=measure`.
   - Publish memo devnet `tenmon:measure:v1 hash=… pools=… trades=… window=…` **sebelum** hasilnya muncul di UI. Dengan begitu, hasilnya tidak bisa diam-diam dipilih ulang.
5. **Halaman `/measured`**:
   - Metode dalam bahasa sederhana, hasil, dan chart (aktivitas vs median waktu kembali).
   - Catatan keterbatasan:
     - harga eksekusi ≠ harga tengah pool;
     - resolusi `block_timestamp`;
     - jendela endpoint trade terbatas;
     - survivorship (hanya pool yang masih terdaftar);
     - bukan bukti sebab-akibat, karena koreksi harga bisa datang dari trader mana pun.
   - Unduhan data mentah, link Re-run, dan atribusi CoinGecko.
6. **Label harus jujur**:
   - Kalau data mendukung aturan (pool ramai biasanya kembali dalam satu interval keeper), ubah label `ACTIVE_TRADES_15M` dan asumsi arbitrase dari "assumed" menjadi "measured (N pools, M trades, window, link)".
   - Kalau data tidak mendukung, label tetap "assumed", tampilkan hasil pengukurannya di sebelahnya, dan jelaskan implikasinya.
   - **Jangan pernah menyetel angka supaya hasilnya terlihat bagus.**
   - Jangan ubah ambang gate di sprint ini tanpa persetujuan user. Kalau perlu, usulkan di laporan.
7. **Stretch** (hanya kalau inti M3 selesai Minggu malam): cek model terhadap swap asli.
   - Rekonstruksi reserve dengan me-roll-back trade dari reserve onchain yang persis pada slot S, lalu bandingkan jumlah output yang diprediksi dengan yang sebenarnya.
   - Laporkan median error, berdampingan dengan baseline naif.
   - Kalau event likuiditas membuat hasilnya tidak bisa dipercaya, hentikan dan nyatakan alasannya.

Acceptance M3:
- [ ] Pengukuran terkunci di devnet beserta evidence-nya, dan `/measured` menampilkan hasil asli dengan N, M, dan jendela waktu.
- [ ] Label hanya diubah sejauh yang didukung data, dan laporan memuat angka mentahnya.
- [ ] Rate limit plan Analyst dipatuhi (dengan caching), dan key tidak muncul di log.

---

### M4: Kasus 8 Des, `/judges`, README final (Senin 14 Des)

Tugas:
1. **Halaman `/cases/dec-8`**:
   - Dari registry memo, temukan dua market yang dibuka 8 Des pada pool yang kemudian dikuras (Btqshld dan AINEX tiruan). Pastikan alamatnya dari memo, jangan diasumsikan.
   - Timeline:
     - market dibuka, dengan biaya manipulasi saat buka (README menyebut $1,677.47; konfirmasi dari memo);
     - flag saat re-check (biaya < $0.01);
     - buys dihentikan.
   - Chart OHLCV CoinGecko (per menit) untuk tiap pool di sekitar jendela waktu itu, dengan penanda di titik-titik tersebut. Kalau CoinGecko tidak mengembalikan data untuk pool yang sudah mati, tampilkan memo saja dan nyatakan itu.
   - Bagian "What we changed after": pool minimal berumur 1 jam, aturan pool ramai, satu pool per ticker. Tautkan commit `7c83b1f` dan `d0cbe2f`.
2. **Halaman `/judges`** (ditautkan di header):
   - Penjelasan singkat (3 kalimat).
   - Jalur 3 menit:
     1. Cek koin live dan baca kalimat flips.
     2. Re-run verdict yang sudah dipublikasikan dan tekan Tamper.
     3. Buka `/measured`.
     4. Buka `/cases/dec-8`.
     5. Buka `/refusals`.
   - Tabel singkat "How CoinGecko is used".
   - "Run it yourself": `pnpm test` dan `pnpm verify <sig>` (tanpa key). App penuh butuh key (lihat key matrix).
   - Batasan.
3. **Key matrix dan degradasi yang mulus:**
   - Untuk setiap fitur, tentukan apakah ia jalan tanpa key, dengan Demo key CoinGecko, atau butuh Analyst. Cek plan tiap endpoint di docs CoinGecko.
   - Kalau plan tidak cukup, app menampilkan pesan per fitur ("needs CoinGecko Analyst plan"), bukan crash.
   - Kalau `MAINNET_RPC_URL` kosong, pakai RPC publik mainnet (cek URL-nya di docs Solana) dengan label "public RPC, rate-limited".
4. **README final:**
   - Angka dari real run 13–14 Des, masing-masing dengan link Re-run. Angka 7 Des diganti. Cerita 8 Des tetap ada sebagai kasus, dengan link.
   - "How Coingecko API is used": tabel endpoint → keputusan yang diambil ListGate dari data itu → file. Masukkan endpoint trade dan pengukuran M3.
   - "How Solana is used": baca mainnet dalam satu slot, fee config PumpSwap, memo + evidence di devnet, market pm-AMM, burner wallet.
   - "Built during the hackathon" (faktual):
     - 3–8 Des sebagai TenMon. Ini masih di dalam jendela 1–15 Des, dan disubmit ke hackathon Solana Perps & Prediction Markets pada 8 Des.
     - "New for Long Tail (from 9 Dec)": daftar fitur M1–M4 dengan link commit.
   - "What's next", 4–5 poin:
     - pool concentrated liquidity (Raydium/Orca/Meteora);
     - saham tokenized (xStocks) saat NYSE tutup, ketika satu-satunya harga datang dari pool DEX yang tipis;
     - akun verdict onchain yang bisa dibaca program lain;
     - pilot dengan satu launcher;
     - pengukuran harian otomatis.
   - 2–4 gambar: verdict + flips, verify + tamper, measured, timeline kasus 8 Des. Masing-masing dengan caption timestamp UTC.
   - Jumlah test dari run nyata.

Acceptance M4:
- [ ] Setiap angka di README menaut ke memo/evidence, atau jelas disebut berasal dari run bertanggal.
- [ ] Semua heading wajib ada, dengan 2–4 gambar.
- [ ] `/judges` bisa dibuka dari header, dan semua link hidup.

---

### M5: Video, teks submission, QA (Selasa 15 Des, pagi WIB)

Tugas:
1. **`submission/video-script-longtail.md`**: storyboard maksimal 2:50 (tabel waktu/layar/narasi) dengan layar asli:

| Waktu | Isi |
|---|---|
| 0:00–0:20 | Masalah: Solend USDH 2022, satu pool tipis, bad debt $1.26M |
| 0:20–0:50 | Cek koin live, verdict, kalimat "what flips" |
| 0:50–1:20 | Data CoinGecko: hasil `/measured` |
| 1:20–1:50 | Market yang dibatasi gate dan bukti resolusinya |
| 1:50–2:20 | Re-run verdict dari Solana, Tamper → REFUSED |
| 2:20–2:40 | Kasus 8 Des dalam 10 detik |
| 2:40–2:50 | What's next dan ajakan |

   Tidak boleh ada key, `.env`, atau dashboard Vercel di layar.
2. **`submission/longtail.md`**: teks siap tempel ke form, berisi nama, one-liner, track, semua link, dan deskripsi (masalah, cara kerja, CoinGecko, Solana, fitur baru sejak 9 Des, batasan, what's next), plus atribusi.
3. **QA final** (tempel output perintahnya di laporan):
   - Di Node 24, dari clone bersih: install, typecheck, test, build.
   - `pnpm verify` pada 3 signature dari shell tanpa env.
   - Secret scan (gitleaks, atau grep `git log -p` untuk pola key CoinGecko, array JSON private key, token GitHub) di **semua branch, termasuk `data`**.
   - Semua halaman live terbuka dan menampilkan atribusi: `/`, `/markets`, `/verify`, `/refusals`, `/measured`, `/cases/dec-8`, `/judges`.
   - Tidak ada angka placeholder atau angka karangan, dan semua link README valid.

Acceptance M5:
- [ ] Semua poin QA hijau, dengan output perintah di laporan.

---

## 3. Format laporan per milestone (dalam Bahasa Indonesia)

1. Apa yang selesai, dan apa yang belum (beserta alasannya).
2. File yang berubah.
3. Perintah yang dijalankan, exit code, dan jumlah test.
4. Yang perlu dicek user: URL, signature devnet, dan link compare branch.
5. `TODO(verify)` yang tersisa.
6. Yang dibutuhkan dari user: key, token, merge, deploy.
7. Rencana milestone berikutnya.

Setelah laporan selesai: **BERHENTI** dan tunggu instruksi.

---

## 4. Tugas manusia (bukan untuk agent)

- **Jumat 11 Des:**
  - Tanya di grup Telegram builders apakah ListGate boleh disubmit. Jelaskan bahwa proyek ini berasal dari TenMon, yang dibangun 3–8 Des (masih di jendela 1–15 Des) dan disubmit ke hackathon Solana Perps & Prediction Markets pada 8 Des, dan bahwa fitur baru untuk Long Tail dibangun sejak 9 Des. Simpan screenshot jawabannya.
  - Buat fine-grained GitHub token (Contents read/write, **hanya** repo ListGate) untuk `EVIDENCE_GITHUB_TOKEN`. Simpan di env Vercel dan `.env` lokal, jangan pernah di-commit.
  - Buat branch `data` (orphan dan kosong), atau izinkan agent membuatnya.
  - Deploy ListGate ke Vercel dari `main` mengikuti `docs/DEPLOY.md`, dan pastikan deployment untuk branch `data` dimatikan.
  - Pastikan publisher devnet punya SOL.
- **Setiap milestone:** review laporan, merge PR, redeploy.
- **Opsional:** posting progres (build in public) di X. Kalau ada tim launcher yang benar-benar mau mencoba API, minta feedback asli. Jangan mengarang testimoni.
- **Selasa 15 Des:**
  - Rekam video (≤ 3 menit), upload ke YouTube unlisted atau Loom yang bisa dibuka lewat link, lalu isi link-nya di README.
  - Submit di Superteam Earn, listing Trading & Financial Markets. **Target sebelum 22:00 WIB.** Batas aslinya Rabu 16 Des pukul 06:59 WIB.

---

## 5. Pesan siap-copas untuk agent

**Kickoff (kirim pertama kali, Jumat pagi):**
```
Kita masuk sprint terakhir untuk hackathon Long Tail (CoinGecko × Superteam), track Trading & Financial Markets. Deadline submit 15 Des 2026 23:59 UTC.

1. Baca docs/LONGTAIL_SPRINT.md sampai habis, lalu AGENTS.md (bagian Hard rules tetap berlaku).
2. Balas dulu dengan: rencanamu dalam 10 baris, 3 risiko terbesar yang kamu lihat, dan apa saja yang perlu saya siapkan (key, token, branch, akses). Jangan menulis kode sebelum saya bilang "mulai".
3. Setelah saya bilang "mulai", kerjakan M0 di branch longtail/M0, jalankan semua pengecekan, laporkan dengan format di bagian 3, lalu BERHENTI.

Laporan ke saya dalam Bahasa Indonesia. Kode, README, UI, dan commit dalam bahasa Inggris.
```

**Lanjut ke milestone berikutnya:**
```
M<n> sudah saya merge. Lanjut M<n+1> sesuai docs/LONGTAIL_SPRINT.md. Berhenti dan lapor setelah semua acceptance criteria M<n+1> terpenuhi.
```

**Kalau agent melenceng:**
```
Stop. Baca ulang bagian 0.4 dan milestone yang sedang berjalan di docs/LONGTAIL_SPRINT.md. Daftar semua yang menyimpang: scope, angka tanpa sumber, perubahan matematika core, label assumed/measured, secret, atribusi CoinGecko. Perbaiki dulu, baru lanjut.
```

**Kalau waktu mepet (Senin malam M3 belum selesai):**
```
Ubah prioritas: README final, /judges, dan video script didahulukan. Untuk M3, tampilkan hasil yang sudah terkunci apa adanya dengan label "first measurement", tanpa mengubah label lain. Jangan tunda submission.
```
