# Product Requirements Document: SapaWarga

**Aplikasi:** SapaWarga - Sistem Informasi RT/RW  
**Slogan:** Dekat, Terhubung, Lebih Rukun  
**Versi:** 1.0 (MVP Phase 1)  
**Target Launch:** 2 minggu dari sekarang  
**Pilot Location:** 2 RW (4 RT per RW, ~100-200 warga)  
**Tech Stack:** Next.js + Vercel + NeonDB + Cloudinary  

---

## 1. Executive Summary

### Problem Statement
Pengurus RT/RW mengalami kesulitan dalam pencatatan manual dan sistem informasi yang ada terlalu rumit. Ada warga dengan bermacam latar belakang digital literacy: dari tech-savvy yang bisa self-service, hingga low-tech yang tidak bisa/tidak mau menggunakan smartphone. Semua harus tercatat transparan dalam satu sistem tanpa membebani warga non-digital. Tidak ada tools yang sederhana untuk mengelola data warga, iuran, komunikasi, dan administrasi surat-menyurat secara terpusat.

### Proposed Solution
SapaWarga adalah platform all-in-one yang menyederhanakan manajemen komunitas RT/RW dengan interface intuitif. Menghubungkan pengurus, warga, dan data dalam satu ekosistem yang terukur dan transparan.

### Success Criteria
1. **Coverage:** ≥ 100% warga terekam dalam sistem (baik self-registered maupun via manual entry oleh Bendahara) dalam 4 pekan
2. **Pembayaran Tercatat:** ≥ 80% total iuran bulanan terdokumentasi dalam sistem (include manual entries + registered warga)
3. **Efisiensi:** Pengurus RT mengurangi waktu pencatatan manual hingga 70%
4. **Data Accuracy & Integrity:** 
   - 100% akurasi pencatatan iuran (no duplikasi, reconciled historical entries)
   - **0% duplikasi alamat** = TIDAK ADA 2 akun warga di nomor rumah yang sama (critical)
   - 100% validated forms (nomor rumah, NIK, format konsisten)
5. **User Satisfaction:** 
   - Tech-savvy warga: NPS ≥ 50
   - Pengurus: Confidence score ≥ 85% bahwa data akurat & lengkap (no duplikasi)

---

## 2. User Experience & Functionality

### User Personas

| Persona | Deskripsi | Kebutuhan Utama |
|---------|-----------|-----------------|
| **Ketua RT** | Pengurus komunitas dengan ~40-50 KK | Dashboard iuran, laporan keuangan, approval surat |
| **Bendahara RT** | Tim penghitung iuran RT | Pencatatan iuran bulanan, tracking pembayaran, notifikasi |
| **Warga (Tech-Savvy)** | Warga aktif yang bisa login & self-service | Lihat tagihan, upload iuran, ajukan surat, baca pengumuman |
| **Warga Low-Tech** | Warga tidak bisa/tidak mau pakai HP (usia lanjut, tidak terbiasa) | Iuran tetap tercatat otomatis oleh Bendahara, tidak perlu login |
| **Admin RW** | Super admin per RW, kelola semua RT | CRUD RT, laporan gabungan, approval surat RW |
| **Admin Sistem** | Super admin pusat (opsional untuk multi-RW) | Kelola seluruh RW, user management |

### User Stories & Acceptance Criteria

#### **Feature: Manajemen Data Warga (Category 1)**

**Story 1.1:** Sebagai Pengurus RT, saya ingin mendaftar warga baru dengan lengkap agar data terpusat.

**Acceptance Criteria:**
- Form input mencakup: Nama, NIK, Nomor KK, Alamat, Nomor Rumah, Status Aktif/Non-aktif, Status Domisili (Tetap/Kontrak)
- Bisa upload dokumen KTP & KK (format: JPG, PNG, PDF; max 1MB)
- Validasi NIK format (16 digit) unique untuk setiap warga dan Nomor KK
- Field: Nama Kepala Keluarga, NIK, Tempat/Tanggal Lahir (jika perempuan ada tambahan isPregnant atau isBreastfeeding)
- Field anggota keluarga: Nama, NIK, Tempat/Tanggal Lahir (jika perempuan ada tambahan isPregnant atau isBreastfeeding)
- Pengurus RT bisa edit/hapus data warga di RT-nya sendiri
- Warga bisa edit data diri sendiri (nama, alamat) tapi tidak bisa ubah NIK/KK
- Status aktif/non-aktif hanya bisa diubah Pengurus RT

**DUPLIKASI PREVENTION - NON-NEGOTIABLE:**
- ⚠️ **Tidak boleh ada 2 akun warga/KK di nomor rumah yang SAMA dalam 1 RT** (unique constraint: `rt_id + nomor_rumah`)
  - Jika PT sudah punya akun dengan nomor rumah 5, pengurus TIDAK bisa daftar akun baru di nomor rumah 5 yang sama
  - Sistem harus show error: "Rumah nomor 5 sudah terdaftar atas nama [Nama Warga]. Tidak boleh ada duplikasi di alamat sama."
- ⚠️ **Validasi sebelum registrasi:** 
  - API check endpoint: `GET /api/warga/check-duplicate?rt_id=X&nomor_rumah=5` → return `{ isDuplicate: true, existing_warga_id, existing_warga_name }`
  - Pengurus lihat warning SEBELUM submit form, bisa pilih: edit nomor rumah atau batalkan
- ⚠️ **Jika validasi gagal:** 
  - Registrasi ditolak dengan message jelas
  - Opsi: Batalkan registrasi baru, atau soft-delete/pindahkan akun lama ke inactive (approval dari Admin)
- ⚠️ **Untuk multi-keluarga di 1 rumah** (misal: induk + anak pisah KK):
  - System perlu support anggota keluarga sesuai Nomor KK (satu rumah bisa punya 1-2 KK max)
  - Validasi: Jika ada 2 KK berbeda di rumah 5, BOLEH asal berbeda nomor KK-nya
  - Tapi jika ada 3 KK atau lebih, admin harus verifikasi (mungkin kontaminasi data)
- ⚠️ **Contoh skenario VALID:**
  - Rumah 5: KK nomor 1234567890123456 → Kepala KK (Ayah) + Ibu + 2 anak = 1 family unit (Boleh)
  - Rumah 5: KK nomor 1234567890123457 → Kakak yang pisah KK + istri = 1 family unit (PERLU APPROVAL DARI ADMIN, maksimal 2 KK per rumah)
- ⚠️ **Contoh skenario INVALID:**
  - Rumah 5: Pak Budi (warga dengan KK 1111) + Pak Candra (warga lain, KK 2222, tidak relasi keluarga) → TIDAK BOLEH, harus ditolak
  - Rumah 5: Duplikasi Pak Budi 2 kali dengan nomor rumah yang sama → TIDAK BOLEH

**Story 1.2:** Sebagai Warga, saya ingin mandiri memperbarui data saya sendiri agar selalu akurat.

**Acceptance Criteria:**
- Warga login & akses profil sendiri
- Bisa update: Nama (display), no. telp, alamat (jika status domisili = kontrak)
- Tidak bisa ubah: NIK, Nomor KK, status aktif/non-aktif, **status domisili** (only read-only)
- Bisa upload KTP/KK terbaru sebagai dokumen profil
- Perubahan tercatat dengan timestamp

**Note:** Status domisili (Tetap/Kontrak) hanya bisa diubah oleh Pengurus RT, warga hanya bisa **view** status mereka

**Story 1.3:** Sebagai Pengurus RT, saya ingin mencari & filter warga dengan cepat agar mudah mengelola.

**Acceptance Criteria:**
- Search by: Nama, Nomor Rumah, NIK, Nomor KK
- Filter by: Status (Aktif/Non-Aktif), Status Domisili, Blok/Baris
- Hasil search muncul < 500ms untuk dataset 200 warga
- Bisa export list hasil search ke Excel
- View galeri per keluarga dengan foto anggota

---

#### **Feature: Keuangan & Iuran (Category 2)**

**Story 2.1:** Sebagai Pengurus Keuangan, saya ingin mencatat iuran bulanan warga (baik yang terdaftar maupun low-tech) agar semua tercatat transparan dan tidak boleh ada warga yang terlewat.

**Acceptance Criteria:**
- **Untuk Warga yang Terdaftar di Sistem:**
  - Form pencatatan: Pilih nama warga dari dropdown, Tanggal Transaksi, Jumlah, Tipe (Bulanan/Insidental), Keterangan
  - Otomatis link ke akun warga, riwayat terlihat di dashboard warga
  - Bisa direct mark as "Sudah Bayar" atau "Pending"
  - Perubahan status terekam audit trail dengan timestamp & user yang catat

- **Untuk Warga Low-Tech / Belum Terdaftar - AUTO-SAVE & REUSE:**
  - **First Entry (Bulan pertama):**
    - Bisa input manual: Nama, Nomor Rumah, Alamat, **Status Domisili (Tetap/Kontrak)** dari data manual atau KK physical
    - Sistem auto-generate ID temp untuk tracking
    - Status: "Manual Entry" + "Pending/Sudah Bayar"
    - Catatan: "Iuran warga low-tech, catat oleh [Bendahara]"
    - **AUTO-SAVE:** Sistem otomatis simpan data (Nama, Nomor Rumah, Alamat, Status Domisili, RT) ke template "Unregistered Warga" untuk reuse
  
  - **Subsequent Entries (Bulan berikutnya):**
    - Bendahara lihat dropdown "Pilih Warga dari Catatan Bulan Lalu"
    - Dropdown isi dengan: [Pak Budi - Rumah 5 (Tetap)], [Mbak Siti - Rumah 8 (Kontrak)], dll (dari auto-saved templates)
    - Klik "Pak Budi - Rumah 5" → form auto-fill: Nama="Pak Budi", Nomor Rumah="5", Alamat, Status Domisili sudah tersimpan
    - Bendahara tinggal input: Tanggal, Jumlah, Tipe → Simpan
    - Link otomatis ke iuran bulan lalu (riwayat multi-bulan terakumulasi)
  
  - **Template Management:**
    - Bisa edit template jika data berubah (pindah rumah, nama typo, **status domisili berubah dari kontrak ke tetap**)
    - Bisa archive/delete template jika tidak lagi aktif
    - Setiap perubahan template tercatat audit trail
  
  - **Pencatatan tetap bisa dilakukan** bahkan jika warga TIDAK akan pernah terdaftar di sistem
  - Jika nanti warga tersebut mendaftar, bisa di-link ke historical payment (lihat Story 2.5)

- **Umum untuk Kedua Tipe:**
  - Pencatatan insidental ada field kategori (renovasi, bantuan sosial, dll)
  - Bisa batch import iuran dari Excel template (support keduanya)
  - Perubahan status iuran menciptakan history record

**Story 2.2:** Sebagai Warga, saya ingin melihat tagihan iuran saya agar tahu status pembayaran.

**Acceptance Criteria:**
- Dashboard warga menampilkan: Total tagihan bulan ini, Total terhutang, Riwayat 3 bulan terakhir
- Detail setiap transsaksi: Tanggal, Jumlah, Status (Belum Bayar/Sudah), Penerima
- Jika belum bayar, ada indicator status "Belum Dibayar"
- Bisa toggle riwayat pembayaran full history (6+ bulan)

**Story 2.3:** Sebagai Ketua RT, saya ingin laporan keuangan bulanan untuk transparan ke warga.

**Acceptance Criteria:**
- Laporan mencakup: Total pemasukan (by kategori), Total pengeluaran (by kategori), Saldo
- Breakdown per kategori iuran (misal: iuran rutin, renovasi, sosial)
- Bisa filter by bulan/tahun
- Export ke PDF (landscape, 1 halaman) dan Excel dengan format rapi
- Include signature line untuk persetujuan RT/RW
- Data: Daftar warga yang bayar, belum bayar (highlight merah)

**Story 2.4:** Sebagai Warga Low-Tech, riwayat iuran saya tetap tercatat meskipun saya tidak punya akun di sistem.

**Acceptance Criteria:**
- Iuran yang tercatat atas nama saya (manual entry) tetap terlihat di laporan keuangan RT
- Laporan PDF/Excel bisa filter "Low-Tech" atau "Manual Entry" untuk transparency
- Jika kemudian saya mendaftar akun, transition ke Story 2.5 untuk linking
- Data iuran low-tech TIDAK hilang atau berubah setelah automated linking

**Story 2.5:** Sebagai Pengurus Keuangan, jika warga low-tech kemudian mendaftar akun, saya bisa link riwayat iurannya.

**Acceptance Criteria:**
- Workflow: Warga baru daftar → Bendahara review daftar "Manual Entry" → Temukan "Pak Budi" (yang sudah punya 6 bulan iuran tercatat)
- Link button di admin dashboard untuk match "Pak Budi Manual" → "Budi (warga_id: 123)"
- Riwayat iuran prior tetap utuh di akun Budi setelah link
- Audit trail: "Link dari Manual Entry ke Warga Budi, lakukan oleh [Bendahara], timestamp"
- Duplikat prevention: Sistem validasi NIK/Alamat untuk mencegah double-entry
- Display: "Iuran sebelum 06-Maret-2026 adalah manual entry, terhubung ke akun 06-Maret-2026"

---

#### **Feature: Pengumuman & Komunikasi (Category 3)**

**Story 3.1:** Sebagai Pengurus RT, saya ingin broadcast pengumuman ke semua warga agar info tersampaikan.

**Acceptance Criteria:**
- Form: Title, Isi (Rich Text Editor), Kategori (Penting/Umum/Event), Attachment (opsional)
- Bisa pilih target: Warga RT sendiri / Seluruh RW
- Pengumuman tampil di homepage warga dengan highlight & timestamp
- Bisa pin 1-2 pengumuman penting di top
- Notification badge di web (Phase 2: WhatsApp notif)
- Old pengumuman bisa view di archive dengan search

**Story 3.2:** Sebagai Warga, saya ingin buat laporan masalah / aspirasi ke pengurus.

**Acceptance Criteria:**
- Forum diskusi dengan kategori: Laporan Masalah, Saran, Krisis/Darurat
- Setiap post adalah thread yang bisa di-reply (mirip GitHub Issues)
- Setiap post: Judul, Deskripsi, Kategori, Urgency (Low/Medium/High), Attachment (foto)
- Status per thread: Open, In Progress, Closed, Resolved
- Warga bisa lihat status real-time & comment di thread
- Hanya Pengurus RT/RW bisa ubah status & pin thread
- Hanya Pengurus bisa lock thread (tidak bisa reply lagi)
- Timestamp setiap activity di thread

**Story 3.3:** Sebagai Pengurus RT, saya ingin buat polling/voting untuk keputusan komunitas.

**Acceptance Criteria:**
- Form: Pertanyaan, Opsi jawaban (min 2, max 5), Waktu voting (start/end), Tipe (Single choice / Multiple choice)
- Voting page menampilkan: Pertanyaan, Opsi dengan progress bar real-time, Total voters
- Setiap warga bisa vote 1x (validasi per account)
- Hasil bisa dilihat sebelum/sesudah voting ditutup (bisa set privacy)
- Download hasil voting ke PDF/Excel

---

#### **Feature: Surat Menyurat & Administrasi (Category 4)**

**Story 4.1:** Sebagai Warga, saya ingin ajukan surat domisili online agar tidak perlu datang langsung.

**Acceptance Criteria:**
- Form online untuk 3 tipe surat: Domisili, Pengantar, Keterangan Usaha, Keterangan Tidak Mampu
- Form otomatis pre-fill: Nama, Alamat, NIK dari profil warga
- Setiap tipe punya form field spesifik:
  - **Domisili:** Tujuan pengajuan, Durasi berlaku, Kebutuhan khusus
  - **Pengantar:** Dari siapa inginnya, Keperluan, Tujuan
  - **Keterangan Usaha:** Jenis usaha, Lokasi, Durasi beroperasi
  - **Keterangan Tidak Mampu:** Tujuan keringanan biaya
- Status tracking: Draft → Submitted → In Review → Approved/Rejected → Ready Print
- Notifikasi web ketika status berubah

**Story 4.2:** Sebagai Pengurus RT, saya ingin approve/reject pengajuan surat.

**Acceptance Criteria:**
- Dashboard untuk review: Daftar pengajuan pending, Detail setiap pengajuan, Field untuk keterangan approval/reject
- Bisa approve langsung → generate PDF surat
- Bisa hold untuk verifikasi tambahan
- Bisa reject dengan alasan
- Nomor surat otomatis generate: RT-{RW}-{Tipe}-{Nomor}-{Tahun} (misal: RT-01-001-001-2026)
- Catatan perubahan status tercatat dengan timestamp & nama user

**Story 4.3:** Sebagai Warga, saya ingin download surat hasil approval langsung.

**Acceptance Criteria:**
- Setelah approve, button "Download PDF" langsung aktif
- PDF siap cetak dengan format standar surat dinas
- Include: Nomor surat, Tanggal, Tanda tangan digital Pengurus RT
- Bisa ada QR code untuk verifikasi (Phase 2)

---

### Non-Goals (Phase 1)

❌ **NOT Building in Phase 1:**
- Inventaris & Aset management → Phase 2
- Jadwal & Kegiatan management → Phase 2
- Laporan masalah lanjutan (Layanan & Pengaduan dengan tracking kompleks) → Phase 2
- Notifikasi otomatis push → Phase 2
- Sistem log tamu → Phase 2
- WhatsApp integration → Phase 2
- Payment gateway (Midtrans) → Phase 3
- Mobile app native (iOS/Android) → Phase 3

✅ **Phase 1 Focus:**
- Keuangan & Iuran (paling berat, paling prioritas)
- Data Warga (foundation)
- Surat menyurat (high value)
- Komunikasi dasar (pengumuman, forum)

### Design Philosophy: Inclusive for Low-Tech Users

**Core Principle:** Sistem TIDAK wajibkan setiap warga punya akun/smartphone. Warga low-tech tetap tercatat dan terlayani melalui mediasi Pengurus.

**Implementasi:**
1. **Flexible Data Entry + Auto-Save Templates:**
   - Pengurus Keuangan bisa mencatat iuran warga low-tech via form sederhana (Nama + Alamat + Nominal)
   - **Sistem AUTO-SAVE** data warga low-tech (Nama, Nomor Rumah, Alamat) sebagai reusable template
   - **Bulan berikutnya:** Bendahara hanya perlu pilih dari dropdown \"Pilih Warga dari Catatan Bulan Lalu\" → form auto-fill
   - Hemat waktu pencatatan hingga 80% untuk warga berulang
   - Sistem auto-match berdasarkan Nomor Rumah untuk prevent duplikasi
   
2. **Transparent Record:**
   - Riwayat iuran low-tech muncul di laporan keuangan dengan flag "Manual Entry" untuk transparency
   - Warga low-tech dan keluarganya bisa lihat riwayat iuran mereka jika anggota keluarga mendaftar

3. **Future-Proof Linking:**
   - Jika warga low-tech kemudian mendaftar akun, historical data auto-link atau manual-link via Pengurus
   - Zero data loss, full audit trail sepanjang perjalanan

4. **No Forced Compliance:**
   - Iuran warga low-tech bisa dicatat WITHOUT akun mereka
   - Tidak ada pressure untuk warga mendaftar jika tidak mampu/ingin

---

## 3. Technical Specifications

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (Next.js)                       │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Pages: Dashboard, Warga, Iuran, Surat, Forum, Admin  │   │
│  │ Components: Forms, Tables, Charts, Auth UI           │   │
│  └──────────────────────────────────────────────────────┘   │
└────────────────┬────────────────────────────────────────────┘
                 │ API (Next.js API Routes)
┌────────────────▼────────────────────────────────────────────┐
│                  Backend (Next.js)                           │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ API Routes: /api/warga, /api/iuran, /api/surat, etc  │   │
│  │ Middleware: Auth, Role-based access, Validation      │   │
│  │ Business Logic: Iuran calculation, Document gen      │   │
│  └──────────────────────────────────────────────────────┘   │
└────────────────┬────────────────────────────────────────────┘
                 │
     ┌───────────┼───────────┐
     │           │           │
┌────▼──┐  ┌────▼──┐  ┌────▼──────┐
│NeonDB │  │CloudI │  │Vercel     │
│(Data) │  │nary   │  │(Host/CDN) │
└───────┘  │(Files)│  └───────────┘
           └───────┘
```

### Data Models

#### **RT & RW**
```
RT {
  id: UUID
  nomor_rt: String (misal: "001")
  nama: String (misal: "RT 01")
  rw_id: FK (RW)
  ketua_rt_user_id: FK (User, nullable — bisa kosong jika belum ditunjuk)
  created_at: DateTime
  updated_at: DateTime
}

RW {
  id: UUID
  nomor_rw: String (misal: "002")
  nama: String (misal: "RW 02")
  kelurahan: String
  kecamatan: String
  kota: String
  created_at: DateTime
  updated_at: DateTime
}
```

#### **Warga (Dengan Keluarga)**
```
Warga {
  id: UUID
  nik: String (16 digit, unique per warga — disimpan terenkripsi AES-256-CBC)
  nik_hash: String (HMAC-SHA256 dari NIK + server secret, indexed — dipakai untuk duplicate-check queries)
  nama: String
  nomor_kk: String (unique per keluarga)
  alamat: String
  nomor_rumah: String
  blok: String (opsional)
  status_aktif: "aktif" | "non-aktif"
  status_domisili: "tetap" | "kontrak"
  no_telepon: String
  foto: String (Cloudinary URL, opsional — foto kepala keluarga)
  rt_id: FK (RT)
  rw_id: FK (RW — redundant tapi disimpan untuk query performance)
  kepala_keluarga: Boolean
  jumlah_anggota: Integer
  dokumen: [KTP, KK] (file references — Cloudinary URLs)
  multi_kk_status: "approved" | "pending_approval" | "rejected" | null
    // nullable — hanya terisi jika ini adalah KK ke-2 di nomor_rumah yang sama
  multi_kk_approved_by: FK (User, nullable)
  multi_kk_approved_at: DateTime (nullable)
  created_at: DateTime
  updated_by: FK (User)
  updated_at: DateTime

  // UNIQUE CONSTRAINT (PostgreSQL Partial Index):
  //   CREATE UNIQUE INDEX idx_warga_active_address
  //   ON warga (rt_id, nomor_rumah)
  //   WHERE status_aktif = 'aktif' AND (multi_kk_status IS NULL OR multi_kk_status = 'approved');
  // → Satu nomor rumah hanya boleh punya SATU warga aktif tanpa multi-KK,
  //   atau SATU warga aktif yang sudah di-approve sebagai KK ke-2
  // → Jika warga di-soft-delete (status_aktif → 'non-aktif'), slot tersedia kembali
}

Keluarga {
  id: UUID
  nomor_kk: String
  kepala_keluarga_id: FK (Warga)
  wilayah_rt: String
  jumlah_anggota: Integer
  status: "aktif" | "pindah" | "expired"
  created_at: DateTime
}

AnggotaKeluarga {
  id: UUID
  keluarga_id: FK (Keluarga)
  nama: String
  nik: String (16 digit, unique — disimpan terenkripsi AES-256-CBC)
  nik_hash: String (HMAC-SHA256, indexed)
  tempat_lahir: String
  tanggal_lahir: Date
  jenis_kelamin: "L" | "P"
  hubungan_keluarga: String
    // Nilai valid: "Kepala Keluarga", "Istri/Suami", "Anak", "Orang Tua", "Mertua", "Lainnya"
  is_pregnant: Boolean (nullable — hanya relevan jika jenis_kelamin = P)
  is_breastfeeding: Boolean (nullable — hanya relevan jika jenis_kelamin = P)
  foto: String (Cloudinary URL, opsional)
  created_at: DateTime
  updated_at: DateTime
}
```

#### **Iuran**
```
Iuran {
  id: UUID
  warga_id: FK (nullable jika belum terdaftar / low-tech)
  unregistered_warga_template_id: FK (link ke template, jika dari auto-saved entry)
  warga_nama: String (untuk lookup jika belum terdaftar)
  warga_alamat: String (untuk lookup jika belum terdaftar)
  warga_nomor_rumah: String (untuk match dengan manual entry)
  is_manual_entry: Boolean (true = low-tech, input manual by bendahara)
  rt_id: FK
  bulan: Integer (1-12)
  tahun: Integer
  nominal: Decimal
  tipe: "bulanan" | "insidental"
  kategori: String (misal: "iuran rutin", "renovasi", "bantuan sosial")
  status: "pending" | "sudah_bayar"
  tanggal_bayar: DateTime
  pencatat_user: FK (Pengurus yang catat)
  keterangan: String
  linked_from_manual_id: FK (jika pernah di-link dari manual entry)
  created_at: DateTime
  updated_at: DateTime

  // UNIQUE CONSTRAINT — mencegah double-payment:
  //   Untuk registered warga:
  //     CREATE UNIQUE INDEX idx_iuran_no_double
  //     ON iuran (warga_id, bulan, tahun, tipe)
  //     WHERE warga_id IS NOT NULL;
  //   Untuk manual entry: duplikasi dicek di application level via
  //     (rt_id, warga_nomor_rumah, bulan, tahun, tipe) sebelum INSERT
}

UnregisteredWargaTemplate {
  id: UUID
  rt_id: FK
  nama: String (nama warga low-tech)
  nomor_rumah: String
  alamat: String
  status_domisili: "tetap" | "kontrak" (track status rumah)
  status: "aktif" | "inactive" | "archived"
  last_payment_date: DateTime (bulan & tahun terakhir dicatat)
  total_payments_recorded: Integer (berapa kali sudah dicatat)
  created_by: FK (User/Bendahara yang pertama kali input)
  created_at: DateTime
  updated_at: DateTime
  updated_by: FK (User terakhir yang edit template)
  
  // Catatan: Template ini di-create otomatis saat first payment entry
  // Bisa di-edit/archive manual oleh Bendahara
  //
  // Inactivity Rule (auto-archive):
  //   Jika (bulan_ini - last_payment_date) > 3 bulan, sistem flag template sebagai "inactive"
  //   Bendahara mendapat notifikasi in-app untuk archive atau konfirmasi masih aktif
  //   Template berstatus "archived" atau "inactive" TIDAK muncul di dropdown pencatatan iuran
}

UnregisteredWargaTemplateHistory {
  id: UUID
  template_id: FK
  old_data: JSON (snapshot perubahan)
  new_data: JSON (snapshot perubahan)
  changed_by: FK (User)
  changed_at: DateTime
  action: "CREATE" | "UPDATE" | "ARCHIVE" | "DELETE"
}

IuranHistory {
  id: UUID
  iuran_id: FK
  old_status: String
  new_status: String
  changed_by: FK (User)
  changed_at: DateTime
}
```

#### **Surat**
```
Surat {
  id: UUID
  warga_id: FK
  tipe: "domisili" | "pengantar" | "keterangan_usaha" | "keterangan_tidak_mampu"
  status: "draft" | "submitted" | "review" | "approved" | "rejected" | "ready_print"
  nomor_surat: String (auto-generated, unique)
    // Format: {nomor_rt}-{nomor_rw}-{KODE_TIPE}-{nomor_urut}-{tahun}
    // Contoh: RT01-RW02-DOM-001-2026 (domisili), RT01-RW02-PEN-001-2026 (pengantar)
    // Kode tipe: DOM=Domisili, PEN=Pengantar, KUS=Keterangan Usaha, KTM=Keterangan Tidak Mampu
    // nomor_urut: auto-increment per (rt_id, tipe, tahun), RESET ke 001 setiap 1 Januari
  tanggal_pengajuan: DateTime
  tanggal_approval: DateTime
  
  // Specific fields by tipe
  domisili_tujuan: String
  domisili_durasi: String
  pengantar_dari: String
  pengantar_keperluan: String
  usaha_jenis: String
  usaha_lokasi: String
  tidak_mampu_tujuan: String (tujuan pengajuan — misal: keringanan biaya BPJS, beasiswa)

  alasan_reject: String
  file_pdf: String (Cloudinary URL)
  approved_by: FK (User)
  created_at: DateTime
  updated_at: DateTime
}

SuratHistory {
  id: UUID
  surat_id: FK
  old_status: String
  new_status: String
  changed_by: FK
  changed_at: DateTime
  keterangan: String
}
```

#### **Forum (Aspirasi & Laporan)**
```
ForumThread {
  id: UUID
  warga_id: FK
  rt_id: FK
  judul: String
  deskripsi: Text
  kategori: "laporan_masalah" | "saran" | "krisis"
  urgency: "low" | "medium" | "high"
  status: "open" | "in_progress" | "closed" | "resolved"
  is_locked: Boolean
  attachments: [File] (Cloudinary URLs)
  created_at: DateTime
  updated_at: DateTime
  locked_by: FK (User, jika di-lock)
  locked_at: DateTime
}

ForumComment {
  id: UUID
  thread_id: FK
  user_id: FK
  isi: Text
  attachments: [File]
  created_at: DateTime
  updated_at: DateTime
}

ThreadStatusHistory {
  id: UUID
  thread_id: FK
  old_status: String
  new_status: String
  changed_by: FK
  changed_at: DateTime
}
```

#### **User & Role**
```
User {
  id: UUID
  password_hash: String
  nama: String
  warga_id: FK (Link ke profil sebagai warga)
  status: "active" | "inactive"
  last_login: DateTime
  created_at: DateTime
  updated_at: DateTime
}

Role {
  id: UUID
  nama: "warga" | "pengurus_rt" | "pengurus_rw" | "admin"
  rt_id: FK (nullable)
  rw_id: FK (nullable)
  user_id: FK
  created_at: DateTime
}

UserRoleHistory {
  id: UUID
  user_id: FK
  old_role: String
  new_role: String
  changed_by: FK
  changed_at: DateTime
}
```

#### **Pengumuman**
```
Pengumuman {
  id: UUID
  pengurus_id: FK (User)
  judul: String
  isi: Text (Rich HTML)
  kategori: "penting" | "umum" | "event"
  target: "rt" | "rw"
  rt_id: FK (jika target RT)
  rw_id: FK
  is_pinned: Boolean
  attachments: [File]
  published_at: DateTime
  created_at: DateTime
  updated_at: DateTime
}
```

#### **Polling**
```
Poll {
  id: UUID
  pengurus_id: FK
  pertanyaan: String
  tipe: "single_choice" | "multiple_choice"
  opsi: [String] (JSON array)
  rt_id: FK
  start_at: DateTime
  end_at: DateTime
  is_private_result: Boolean (hide result until end)
  created_at: DateTime
  updated_at: DateTime
}

PollVote {
  id: UUID
  poll_id: FK
  user_id: FK
  jawaban: String atau [String]
  voted_at: DateTime
  
  // Constraint: unique(poll_id, user_id)
}
```

### Integration Points

| Komponen | Endpoint | Auth | Catatan |
|----------|----------|------|---------|
| **NeonDB** | PostgreSQL connection | SSL/TLS | Cloud-hosted, auto-scaling |
| **Cloudinary** | API Upload/Delete | API Key | File storage untuk KTP/KK/Attachment |
| **Vercel** | Deployment & Hosting | Git Push | Auto-deploy dari Git |
| **WhatsApp (Phase 2)** | Twilio / Fonnte | API Key | Broadcast & notification |

### API Endpoints (Key Routes)

```
Auth:
  POST   /api/auth/register
  POST   /api/auth/login
  POST   /api/auth/logout

Warga:
  GET    /api/warga (list, filter, search)
  GET    /api/warga/[id]
  GET    /api/warga/check-duplicate (query: rt_id, nomor_rumah, exclude_id) - return {isDuplicate, conflictingWarga, message}
  GET    /api/warga/check-multi-kk (query: rt_id, nomor_rumah) - return {count, existing_kk_list, can_add_more}
  GET    /api/warga/multi-kk-requests (list pending multi-KK approvals di RT — hanya untuk Admin/Pengurus RW)
  POST   /api/warga/multi-kk-requests/[warga_id]/approve
  POST   /api/warga/multi-kk-requests/[warga_id]/reject
  POST   /api/warga/[id]/reactivate (reactivate soft-deleted warga di alamat yang sama)
  POST   /api/warga (create)
  PATCH  /api/warga/[id] (update)
  DELETE /api/warga/[id] (soft delete)
  POST   /api/warga/[id]/upload-dokumen

Iuran:
  GET    /api/iuran (filter by bulan, status, is_manual_entry, etc)
  GET    /api/iuran/report (laporan bulanan)
  GET    /api/iuran/unlinked-entries (list iuran manual yang belum di-link)
  GET    /api/iuran/unregistered-templates (list saved templates untuk auto-fill dropdown di current RT)
  POST   /api/iuran (catat iuran baru, support manual entry, auto-create template)
  PATCH  /api/iuran/[id] (ubah status)
  POST   /api/iuran/bulk-import (import Excel)
  POST   /api/iuran/[id]/link-to-warga (link satu manual entry ke registered warga)
  GET    /api/iuran/[id]/match-candidates (saran warga untuk link based on nama/alamat)
  POST   /api/iuran/unlink (unlink jika salah match)
  GET    /api/iuran/export-excel (include is_manual_entry column)
  GET    /api/iuran/export-pdf (include is_manual_entry column)
  
Unregistered Warga Templates:
  GET    /api/unregistered-templates (list active templates per RT)
  GET    /api/unregistered-templates/[id]
  PATCH  /api/unregistered-templates/[id] (edit template)
  PATCH  /api/unregistered-templates/[id]/archive (archive template)
  DELETE /api/unregistered-templates/[id] (hard delete)
  GET    /api/unregistered-templates/[id]/history (audit trail)
  POST   /api/unregistered-templates/[id]/link-to-warga
    // Batch link: semua iuran yang terhubung ke template ini di-link ke registered warga
    // Body: { warga_id: "uuid" }
    // Lebih efisien daripada link satu-per-satu via /api/iuran/[id]/link-to-warga

Surat:
  GET    /api/surat (list pengajuan)
  GET    /api/surat/[id]
  POST   /api/surat (ajukan surat)
  PATCH  /api/surat/[id]/approve
  PATCH  /api/surat/[id]/reject
  GET    /api/surat/[id]/download-pdf

Forum:
  GET    /api/forum/threads
  POST   /api/forum/threads (buat thread)
  GET    /api/forum/threads/[id]
  PATCH  /api/forum/threads/[id] (ubah status)
  PATCH  /api/forum/threads/[id]/lock
  POST   /api/forum/threads/[id]/comments
  GET    /api/forum/threads/[id]/comments

Pengumuman:
  GET    /api/pengumuman
  POST   /api/pengumuman (hanya pengurus)
  PATCH  /api/pengumuman/[id]
  DELETE /api/pengumuman/[id]
  PATCH  /api/pengumuman/[id]/pin

Poll:
  GET    /api/poll
  POST   /api/poll (hanya pengurus)
  POST   /api/poll/[id]/vote
  GET    /api/poll/[id]/results
  GET    /api/poll/[id]/export-pdf
  GET    /api/poll/[id]/export-excel
  DELETE /api/poll/[id]
    // Soft delete: poll di-archive, PollVote tetap tersimpan untuk audit
    // Hasil voting masih bisa di-export sebelum/sesudah deletion
    // Hard delete tidak diizinkan jika sudah ada votes

Dashboard:
  GET    /api/dashboard/stats (summary data)
    // Response mencakup 7 metrik:
    // 1. total_warga_aktif: jumlah warga aktif (registered + manual entry)
    // 2. iuran_bulan_ini: { sudah_bayar, belum_bayar, persentase }
    // 3. saldo_kas_rt: total pemasukan - total pengeluaran (bulan berjalan)
    // 4. surat_pending: jumlah pengajuan surat menunggu approval
    // 5. forum_open: jumlah thread forum berstatus open / in_progress
    // 6. warga_baru_bulan_ini: jumlah registrasi baru (registered + template baru)
    // 7. template_inactive_alert: jumlah unregistered template yang butuh review (> 3 bulan tidak bayar)
  GET    /api/dashboard/top-stats
```

### Security & Privacy

#### **Authentication & Authorization**
- **Method:** Session-based (NextAuth.js) atau JWT tokens
- **Password:** Bcrypt hashing, min 8 karakter, rules: 1 uppercase, 1 number, 1 special char
- **2FA (Phase 2):** OTP via WhatsApp untuk akun pengurus

#### **Role-Based Access Control (RBAC)**
```
Warga (default - jika terdaftar):
  - Read nama, alamat profil sendiri
  - Create surat (sendiri), forum (aspirasi)
  - Read pengumuman, polling
  - Vote di polling
  - Lihat iuran & riwayat sendiri

Warga Low-Tech (TIDAK punya akun/role):
  - Data tercatat di sistem, tapi TIDAK login
  - Iuran dicatat manual oleh Pengurus
  - Visible di laporan keuangan + Excel export (transparan)
  - Bisa link ke akun jika kemudian mendaftar

Pengurus RT (role tambahan):
  - Create/Read/Update/Delete warga di RT-nya sendiri (+soft delete)
  - Create/Read/Update iuran (include manual entries)
  - Approve/Reject surat: Domisili, Pengantar, Keterangan Tidak Mampu (semua level RT)
  - Create pengumuman, polling, forum threads
  - Lock forum threads, ubah status
  - Export laporan keuangan
  - Link manual iuran entries ke registered warga
  - Reactivate soft-deleted warga

Pengurus RW (role tambahan):
  - Semua hak Pengurus RT (lintas RT dalam RW-nya)
  - Create/Read/Update RT
  - Approve surat "Keterangan Usaha" (level RW)
  - Approve/Reject multi-KK requests (KK ke-2 di satu alamat)
  - View laporan gabungan semua RT
  - Assign role Pengurus RT antar RT

Admin (sistem):
  - Create/Read/Update/Delete RW
  - Manage user roles cross-RW
  - View audit logs global
  - System settings

Security Officer (fase 2):
  - Access log tamu
```

#### **Data Protection**
- **Encryption:** Sensitive fields (NIK) encrypted di database (AES-256-CBC untuk display) + disimpan sebagai HMAC-SHA256 hash (indexed) untuk query/duplicate-check. Nomor KK tidak dienkripsi karena dipakai sebagai FK lookup, namun akses dibatasi via RBAC.
- **File Storage:** Dokumen di Cloudinary dengan access control
- **Audit Trail:** Semua perubahan data tercatat user + timestamp
- **Backup:** Automated daily backup di NeonDB
- **GDPR/Privacy:** Privasi data warga, hanya akses yang butuh saja

#### **Input Validation**
- Server-side validation untuk semua input
- Sanitize HTML input (prevent XSS)
- Rate limiting: 100 req/menit per IP untuk login, 500 req/menit untuk API lainnya
- Bulk import khusus: `POST /api/iuran/bulk-import` — max 500 baris per request, max 5 request/menit per user
- CSRF protection dengan tokens

**DUPLIKASI ADDRESS PREVENTION (Critical):**
- **Unique Constraint (Database Level — Partial Index):**
  - `CREATE UNIQUE INDEX idx_warga_active_address ON warga (rt_id, nomor_rumah) WHERE status_aktif = 'aktif' AND (multi_kk_status IS NULL OR multi_kk_status = 'approved')`
  - Satu nomor rumah hanya boleh punya satu warga aktif tanpa multi-KK, atau satu yang sudah di-approve sebagai KK ke-2
  - Jika warga di-soft-delete (status_aktif → 'non-aktif'), slot tersedia kembali → gunakan `POST /api/warga/[id]/reactivate` untuk reaktivasi
  
- **Validasi Level API/Business Logic:**
  - Sebelum `POST /api/warga`: Call `GET /api/warga/check-duplicate?rt_id=X&nomor_rumah=5&exclude_id=[current_warga_id]`
  - Response:
    ```json
    {
      "isDuplicate": true,
      "conflictingWarga": {
        "id": "warga-123",
        "nama": "Pak Budi",
        "nomor_kk": "1234567890123456",
        "status_aktif": "aktif",
        "status_domisili": "tetap"
      },
      "message": "Rumah nomor 5 RT-01 sudah terdaftar atas nama Pak Budi (KK: 1234567890123456). Duplikasi tidak diizinkan."
    }
    ```
  - Jika `isDuplicate=true` → form registrasi di-block, show warning ke pengurus
  
- **Edit Warga (PATCH /api/warga/[id]) Validation:**
  - Pengurus ubah `nomor_rumah` dari 5 ke 6 → validasi ulang duplikasi
  - Jika conflict → batalkan edit dengan error message
  - Exclude saat validasi: warga yang sedang diedit (use `exclude_id` parameter)
  
- **Multi-KK per Rumah Rules:**
  - 1 rumah boleh punya max 2 KK (misal: induk keluarga + anak yang already menikah)
  - Query: `SELECT COUNT(DISTINCT nomor_kk) FROM warga WHERE rt_id=X AND nomor_rumah=5 AND status_aktif='aktif'`
  - Jika count >= 2 & ada KK baru → warning "Sudah ada 2 keluarga di rumah ini, pastikan relasi keluarga sah"
  - Admin harus approve multi-KK cases
  
- **Soft-Delete Handling:**
  - Jika warga di-delete (soft-delete) dengan `status_aktif → false`, nomor rumah tersebut "available" lagi
  - Jika ada data sebelumnya dengan `status_aktif=false` & pengurus daftar baru → system suggest "Reactivate existing" atau "Register as new"
  
- **Audit Trail untuk Duplikasi Attempts:**
  - Semua usaha registrasi yang dibatalkan karena duplikasi tercatat di log:
    ```json
    {
      "event": "DUPLICATE_ADDRESS_PREVENTION",
      "timestamp": "2026-04-16T10:30:00Z",
      "user_id": "pengurus-123",
      "rt_id": "rt-01",
      "nomor_rumah": "5",
      "attempted_warga_name": "Pak Candra",
      "existing_warga_id": "warga-123",
      "existing_warga_name": "Pak Budi",
      "action": "REJECTED",
      "reason": "Duplikasi alamat di RT yang sama"
    }
    ```

---

## 4. Risks & Roadmap

### Phased Rollout

#### **Phase 1 (MVP - 2 minggu)**
**Target:** Live di 2 RW (8 RT) dengan core features
- ✅ Manajemen Warga (CRUD, upload dokumen, search)
- ✅ Keuangan & Iuran (pencatatan, laporan, **auto-save templates untuk low-tech warga**)
- ✅ Forum (aspirasi & laporan)
- ✅ Surat Menyurat (ajukan → approve → PDF)
- ✅ Pengumuman & Polling
- ✅ Role-Based Access Control dasar
- ✅ Dashboard dengan 5-7 key metrics

**Success Metrics:**
- ≥ 100% warga tercatat dalam sistem (baik registered maupun manual entry) dalam 4 minggu
- ≥ 80% iuran bulanan terdokumentasi
- **Bendahara efficiency:** Waktu pencatatan iuran berulang ≤ 30 detik per entry (vs 3-5 menit manual)
- **Template reuse rate:** ≥ 70% iuran bulan kedua gunakan saved template
- ≤ 3 detik load time (Vercel edge)
- 0 critical bugs
- Tech-savvy warga adoption: ≥ 60% login within 2 weeks

---

#### **Phase 2 (Expansion - Bulan 2-3)**
- ✅ WhatsApp integration (notifikasi iuran, pengumuman)
- ✅ Jadwal & Kegiatan (ronda, kerja bakti, event, absensi)
- ✅ Layanan & Pengaduan lanjutan (tracking, respon)
- ✅ Inventaris & Aset management
- ✅ Sistem log tamu
- 📱 PWA (Progressive Web App)

**Scaling:** Siap untuk 10+ RW with 40+ RT

---

#### **Phase 3 (Integration - Bulan 4+)**
- 💳 Payment Gateway (Midtrans untuk bayar iuran online)
- 📱 Native mobile app (iOS & Android)
- 🗂️ Advanced analytics & business intelligence

---

### Technical Risks & Mitigation

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|-----------|
| **Database performance** (1000+ queries/min) | High latency | Medium | Indexing (NIK, RT), caching layer, query optimization |
| **File upload limits** (100+ files/day) | Slow upload, timeout | Low | Cloudinary scaling, async uploads, chunking |
| **User adoption resistance** | Low usage rate | Medium | UX testing, training webinar, onboarding video |
| **Data accuracy manual input** | Wrong records | Medium | Validation rules, audit trail, approval workflow |
| **Duplikasi address registration** | Data integrity crisis | High | UNIQUE constraint (rt_id, nomor_rumah), pre-validation API, clear UI warning |
| **Security breach** (data leak) | Legal issue | Low | Encryption, regular security audit, WAF on Vercel |
| **2 minggu timeline** | Incomplete features | High | Ruthless scope (no Phase 2/3 in MVP), daily standups. **Jika terjadi blocker, urutan deferral dalam Phase 1:** (1) Bulk Excel import → defer ke Week 3, (2) Polling → defer ke Phase 2, (3) PDF generation Surat → ganti preview HTML dulu |

---

### Mitigation Strategies

1. **Performance:** Use Next.js Image optimization, database indexing, caching via Vercel
2. **Security:** Regular penetration testing, security audit at Phase 2
3. **Adoption:** Create onboarding video, super-simple UX, pengurus training session
4. **Timeline:** Daily standup, clear MVP scope, defer "nice-to-have"

---

## 5. Success Metrics & Monitoring

### Key Performance Indicators (KPIs)

| Metrik | Target | Baseline | Measurement |
|--------|--------|----------|-------------|
| **Data Coverage** | ≥ 100% dalam 4 minggu | 0% | (Registered + Manual Entry) warga / Total RT population |
| **Payment Recording Rate** | ≥ 80% on-time | TBD | Iuran tercatat / Total due iuran |
| **Template Reuse Rate** | ≥ 70% di bulan kedua | TBD | (Iuran gunakan saved template) / Total iuran manual |
| **Bendahara Efficiency** | ≤ 30 detik per entry | TBD | Avg waktu pencatatan per iuran berulang (timer tracking) |
| **Data Completeness** | ≥ 95% fields filled | TBD | Valid records / Total records |
| **Tech Adoption Rate** | ≥ 60% dalam 2 minggu | 0% | Login count / Tech-capable warga |
| **System Uptime** | ≥ 99.5% | TBD | Vercel monitoring |
| **Page Load Time** | ≤ 3 detik | TBD | Vercel analytics, Lighthouse |
| **Address Duplikasi Prevention** | 0% duplikasi di 1 alamat | 0% | Number of duplicate (rt_id, nomor_rumah) pairs / Total warga |
| **Data Accuracy** | 0% duplikasi iuran | TBD | Dedupe checks on manual entries |
| **User Satisfaction** | Pengurus: ≥ 85% confidence | TBD | Confidence survey (data accuracy, no duplikasi) |
| **Error Rate** | ≤ 0.1% | TBD | Sentry / Error logging |

### Monitoring Tools
- **Frontend:** Vercel Analytics, Lighthouse CI
- **Backend:** Sentry (error tracking), NeonDB monitoring
- **Database:** Slow query logs, query performance insights
- **User Behavior:** Mixpanel / Plausible (privacy-first analytics)

---

## 6. Implementation Timeline

| Week | Deliverable | Owner |
|------|-------------|-------|
| **Week 1** | Database schema finalized, Auth setup, Warga CRUD API | Backend |
| **Week 1** | Frontend layout, Login page, Warga dashboard | Frontend |
| **Week 2** | Iuran API (CRUD, reporting), Surat API (CRUD, PDF generation) | Backend |
| **Week 2** | Iuran UI, Surat form, Export features | Frontend |
| **Week 2** | Forum & Pengumuman API | Backend |
| **Week 2** | Forum & Pengumuman UI, Testing | Frontend |
| **EoD Week 2** | Beta launch (internal), bug fixes | QA |
| **Day 15** | Live pilot (2 RW) | Devops |

---

## 7. Out of Scope (Explicitly NOT Phase 1)

- ❌ Mobile app native
- ❌ WhatsApp integration
- ❌ Payment gateway
- ❌ Advanced analytics
- ❌ Multiple language support (only Bahasa Indonesia)
- ❌ Offline mode
- ❌ API for third-party integrations

---

## 8. Glossary

| Term | Definition |
|------|------------|
| **RT** | Rukun Tetangga (10-40 KK per RT) |
| **RW** | Rukun Warga (3-5 RT per RW) |
| **KK** | Kartu Keluarga (family card) |
| **NIK** | Nomor Identitas Kependudukan (ID number) |
| **Insidental** | Non-recurring fee (not monthly) |
| **KTP** | Kartu Tanda Penduduk (ID card) |
| **Iuran** | Monthly/periodic community fee |
| **Pengurus** | Community administrator/officer |

---

## Appendix A: UI/UX Wireframe Locations

- Dashboard: [Simple grid: 4 stat cards, activity feed, recent transactions]
- Warga List: [Table view with search/filter, bulk actions]
- Iuran Form: [Simple multi-step form]
- Surat Tracker: [Status pipeline view]
- Forum: [Thread list with status badges]

---

## Appendix B: User Onboarding Checklist (Post-Launch)

1. **Pengurus RT training** (30 min webinar)
   - How to add warga
   - How to record iuran
   - How to approve surat

2. **Warga WA** (templated broadcast)
   - Welcome + link
   - How to login
   - Demo video

3. **FAQ document** (living doc)
   - Troubleshooting login
   - How to ajukan surat
   - Data privacy info

---

**Document Version:** 1.0  
**Last Updated:** April 16, 2026  
**Status:** Ready for Development  
**Approved By:** [Stakeholder signature]
