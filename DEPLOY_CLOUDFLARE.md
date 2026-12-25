# Panduan Deploy ke Cloudflare Pages + D1 (Siap Jual)

Aplikasi **Rangkai Ayat Ceria** sudah dirancang agar berjalan langsung di **Cloudflare Pages** (gratis/hemat biaya, cepat di Indonesia, HTTPS otomatis) dengan database **Cloudflare D1** untuk:
- Verifikasi kode lisensi unik di server (`RAC-XXXX-XXXX-XXXX`)
- Batas perangkat aktif per kode lisensi (`max_devices`) & fitur lepas perangkat
- Sinkronisasi cloud profil & progres anak lintas HP/tablet
- Panel Admin pemilik untuk buat kode satuan/massal & ubah link checkout/WhatsApp

---

## 1. Persiapan di Cloudflare

1. Login ke Cloudflare lewat CLI:
   ```bash
   npx wrangler login
   ```
2. Buat database **D1**:
   ```bash
   npx wrangler d1 create rangkai-ayat-ceria-db
   ```
3. Salin nilai `database_id` yang muncul, lalu tempel ke file `wrangler.toml`:
   ```toml
   database_id = "ID_DARI_OUTPUT_DI_ATAS"
   ```
4. Buat tabel database (produksi / remote):
   ```bash
   npx wrangler d1 execute rangkai-ayat-ceria-db --remote --file=./cloudflare/schema.sql
   ```

---

## 2. Build & Deploy ke Cloudflare Pages

```bash
npm run build
npx wrangler pages deploy dist --project-name=rangkai-ayat-ceria
```

*(Atau hubungkan repositori GitHub ke Cloudflare Pages dengan Build command `npm run build` dan Output directory `dist`. Folder `functions/` otomatis aktif sebagai API backend.)*

---

## 3. Pasang Binding D1 & Secret Keamanan di Dashboard Cloudflare

Masuk ke **Cloudflare Dashboard → Workers & Pages → rangkai-ayat-ceria → Settings**:

1. **Bindings → Add → D1 Database**:
   - Variable name: `DB`
   - D1 database: `rangkai-ayat-ceria-db`

2. **Variables and Secrets → Add Secret**:
   - `ADMIN_PASSCODE` = kata sandi kuat milik Anda untuk membuka Panel Admin
   - `SESSION_SECRET` = string acak panjang minimal 32 karakter (contoh: jalankan `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)

3. Setelah menyimpan binding & secret, lakukan **redeploy** satu kali agar aktif.

---

## 4. Atur Toko & Mulai Jualan

1. Buka website Anda, klik tombol kecil **Admin** di footer paling bawah.
2. Login memakai `ADMIN_PASSCODE`.
3. Buka tab **Pengaturan Toko**:
   - Isi **Link Checkout** (mis. link QRIS **Mayar / Lynk.id / Scalev**)
   - Isi **Nomor WhatsApp CS** (format internasional tanpa `+`, contoh `6281234567890`)
   - Sesuaikan harga promo, harga normal, dan harga Paket TPQ/Sekolah
4. Buka tab **Kode Lisensi**:
   - Buat kode **Keluarga** (mis. 3 perangkat, seumur hidup) atau **TPQ/Sekolah** (mis. 10 perangkat, nama lembaga tercetak otomatis di sertifikat PNG & cetak!)
   - Klik **Salin Pesan WA** untuk langsung kirim kode aktivasi rapi ke pembeli.

> **Tips Otomatisasi:** Untuk jualan skala besar, Anda bisa menambahkan endpoint webhook Mayar/Lynk.id di `functions/api/[[path]].ts` agar setiap pembayaran lunas otomatis memanggil fungsi pembuatan kode lisensi di D1.

