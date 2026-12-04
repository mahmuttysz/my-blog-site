# Mahmut Tüysüz - Portfolio & Web Admin Panel

Modern, dinamik ve çift dilli (TR / EN) kişisel portfolyo ve tam yetkili yönetim web uygulaması. **PHP Laravel 13**, **Inertia.js**, **React 19**, **Tailwind CSS v4** ve **MariaDB** kullanılarak geliştirilmiştir.

---

## 🚀 Teknolojik Mimari

- **Backend:** PHP 8.6+, Laravel 13
- **Frontend:** React 19, Inertia.js, Vite, Tailwind CSS v4, Lucide Icons
- **Veritabanı:** MariaDB 11.8+ (Eloquent ORM, Migrations, Seeders)
- **Kimlik Doğrulama:** Laravel Session Auth + Inertia Form Handling
- **Tasarım:** Mahmuttuysuz.net koyu developer teması (`#0b0f19` zemin, `#131c2e` kartlar, `#38bdf8` cyan vurgular, glowing timeline ve code fontları)

---

## 🔐 Web Admin Paneli & Özellikleri

Yönetim paneli **`/admin/login`** adresi üzerinden erişilebilir ve güvenli kimlik doğrulaması (`auth` middleware) ile korunmaktadır.

### İlk kurulum yönetici bilgileri
Seeder yöneticiyi yalnızca ilk oluşturmada ekler. Aynı kayıt tekrar çalışsa da mevcut şifreyi ve düzenlenmiş içerikleri geri yazmaz.

- **Giriş URL'i:** `/admin/login`
- **E-posta:** `admin@mahmuttuysuz.net`
- **Yerel test şifresi:** `password123` (yalnızca `APP_ENV` üretim değilken ve `ADMIN_PASSWORD` boşken)

Üretim `password123` ile açılmaz. `ADMIN_PASSWORD` en az 12 karakter olmalıdır. Eski kurulumda bu şifre kaldıysa panel yalnızca şifre değiştirme ekranına izin verir. Üretim ayrıca `https://` bir `APP_URL`, benzersiz `APP_KEY`, veritabanı şifreleri ve açık Turnstile anahtarları ister. İletişim postaları kuyruk işçisinde gider.

### Yönetim Modülleri:
1. **Genel Bakış (Dashboard - `/admin/dashboard`):**
   - Toplam proje, deneyim, blog ve mesaj istatistikleri
   - Okunmamış mesaj bildirim rozetleri
   - Son gelen mesajlar ve son eklenen projeler
2. **Proje Yönetimi (`/admin/projects`):**
   - Proje listesi, arama motoru ve kategori gösterimi
   - Yeni proje ekleme ve var olanları düzenleme (TR/EN başlık, açıklama, GitHub/canlı linkler, etiketler, sıra)
   - Tek tıkla silme işlemi
3. **Deneyim Yönetimi (`/admin/experiences`):**
   - Kariyer zaman çizelgesi kayıtları yönetimi
   - Şirket adı, TR/EN rol, çalışma dönemi, sorumluluklar ve teknoloji yığını yönetimi
4. **Blog & Makale Yönetimi (`/admin/blogs`):**
   - Teknik makale, rehber ve yazıların CRUD işlemleri
   - Otomatik SEO slug oluşturma, okuma süresi, yayın tarihi ve etiketler
5. **Gelen Mesajlar (`/admin/contacts`):**
   - İletişim formu üzerinden gelen başvuruların listesi
   - Tüm / Okunmamış / Okunmuş filtreleri
   - Mesaj detay görüntüleme modalı ve doğrudan e-posta yanıtlama kısayolu
   - Okundu/Okunmadı durumu değiştirme ve silme
6. **Site & Profil Ayarları (`/admin/settings`):**
   - İsim, unvanlar, hero spotları, biyografi metinleri
   - İletişim bilgileri (E-posta, WhatsApp, GitHub, LinkedIn, Şehir)
   - Deneyim istatistik sayaçları

---

## 🛠️ Kurulum ve Çalıştırma

### 1. Gereksinimler
- PHP 8.6+ (PDO MariaDB / MySQL uzantıları aktif)
- Composer 2.x
- MariaDB / MySQL
- Node.js 26+ & npm

### 2. Veritabanı Yapılandırması
`.env` dosyanızdaki veritabanı ayarlarını kontrol edin:

```env
DB_CONNECTION=mariadb
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=portfolio_db
DB_USERNAME=root
DB_PASSWORD=
```

### 3. Migrasyonlar ve Veritabanı Doldurma
```bash
php artisan migrate:fresh --seed
```

### 4. Bağımlılıkların Kurulması ve Derleme
```bash
composer install
npm install
npm run build
```

### 5. Sunucuyu Başlatma
```bash
# Laravel ve Vite birlikte:
composer run dev

# Veya ayrı terminallerde:
php artisan serve
npm run dev
```

Uygulamaya **`http://localhost:8000`** adresinden, yönetim paneline ise **`http://localhost:8000/admin/login`** adresinden erişebilirsiniz.

---

## 🧪 Test Kapsamı

Tüm portfolyo ve admin paneli özelliklerini kapsayan 16 feature & unit testi hazırlanmıştır:

```bash
php artisan test
```

Test çıktısı:
```
Tests:    16 passed (99 assertions)
Duration: ~1.2s
```
