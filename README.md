# Mahmut Tüysüz — Portfolyo ve Yönetim Paneli

Çift dilli (TR / EN) kişisel portfolyo, blog ve yönetim paneli. Ziyaretçi sitesi profil, yetenekler, projeler, deneyim, blog ve iletişim formunu sunar. Panel içerikleri, yorumları, postayı ve yapay zeka ile yazı üretimini yönetir.

## Teknoloji

| Katman | Seçim |
| --- | --- |
| Backend | PHP 8.4+ (Docker imajı PHP 8.6), Laravel 13 |
| Arayüz | React 19, Inertia.js 3, Vite, Tailwind CSS 4, Lucide |
| Veritabanı | Docker’da MariaDB 11.4; yerel `.env.example` SQLite |
| Kimlik | Oturum tabanlı giriş, rol middleware, şifre sıfırlama |
| Kuyruk | İletişim postaları kuyrukta gider. Docker `queue` işçisi `database` sürücüsünü kullanır |

Yerel tema koyu geliştirici paletidir: zemin, kart ve cyan vurgu. Ziyaretçi ve panel ayrı PWA manifest ve service worker kullanır.

## Ziyaretçi sitesi

- **Ana sayfa (`/`):** hero, hakkımda, yetenekler, projeler, deneyim zaman çizelgesi, son 4 yazı ve iletişim formu. Dil ana sayfada TR / EN olarak değişir.
- **Blog (`/blog`):** yayınlanmış yazılar, arama, etiket filtresi ve sayfalama. Yazı detayı (`/blog/{slug}`) Türkçe veya İngilizce slug ile açılır.
- **Yorum ve beğeni:** yorum onay bekler. Beğeni aynı ziyaretçinin tekrar sayılmaması için IP ile eşlenir. Her iki işlem de hız sınırına tabidir.
- **İletişim (`POST /contact`):** mesaj panelde saklanır. Posta yapılandırılmışsa bildirim ve otomatik alındı kuyruğa yazılır. Honeypot, çok hızlı gönderim ve isteğe bağlı Cloudflare Turnstile botları keser.
- **Gizlilik:** `/gizlilik` ve `/privacy`. Metin panelden kapatılırsa her iki adres de gizlenir ve site haritasından düşer.
- **SEO:** `robots.txt`, `sitemap.xml`, Open Graph ve dil alternatifleri. Yönetim yolları `noindex` başlığı taşır.
- **JSON:** `GET /api/portfolio` profil verisini döner. İletişim, yorum ve beğeni için aynı kuralları uygulayan `/api/...` uçları vardır.

## Yönetim paneli

Giriş adresi `ADMIN_PREFIX` ile değişir. Varsayılan önek `admin`, yani `/admin/login`.

Üç rol vardır:

| Rol | Erişim |
| --- | --- |
| `editor` | Genel bakış, blog, kendi profili |
| `admin` | Editörün yetkileri, projeler, deneyimler, sosyal hesaplar, yorum onayı, iletişim mesajları, sistem logları, site ayarları |
| `superadmin` | Yöneticinin yetkileri, AI sağlayıcıları, e-posta sunucusu, gelen kutusu, kullanıcılar |

İlk süper yönetici seeder’da yalnızca kayıt yokken oluşur. Aynı seeder tekrar çalışsa mevcut şifreyi ve düzenlenmiş içerikleri geri yazmaz.

- **E-posta:** `admin@mahmuttuysuz.net`
- **Yerel parola:** `ADMIN_PASSWORD` boşsa ve ortam üretim değilse `password123`

Üretimde `ADMIN_PASSWORD` en az 12 karakter olmalıdır ve `password123` kabul edilmez. Eski kurulumda bu parola kaldıysa panel yalnızca parola değiştirmeye izin verir. Üretim ayrıca `https://` bir `APP_URL`, benzersiz `APP_KEY`, veritabanı parolaları ve Turnstile açıksa gerçek site anahtarları ister.

### Modüller

1. **Genel bakış** — proje, deneyim, blog ve mesaj sayıları; okunmamış iletişim ve posta rozetleri.
2. **Projeler** — TR / EN metin, bağlantılar, etiketler, sıra, yumuşak silme.
3. **Deneyimler** — şirket, rol, dönem, sorumluluklar ve teknoloji yığını.
4. **Blog** — taslak ve yayın, SEO slug, okuma süresi, kapak görseli, yumuşak silme. Sihirbaz konu, çift dilli yazı ve kapak üretir.
5. **Sosyal medya** — sıra, görünürlük, yumuşak silme. Özel SVG’deki aktif içerik ayıklanır.
6. **Yorumlar** — onay, red ve silme.
7. **İletişim mesajları** — okundu durumu ve silme.
8. **Gelen kutusu** — IMAP eşitleme, klasörler, gönderme, yıldız, taşıma, ek indirme ve önizleme. `mailbox:sync` on dakikada bir çalışır.
9. **Sistem logları** — ziyaretçi ve güvenlik kayıtları. `logs:prune` her gün 03:30’da 60 günden eski kayıtları siler.
10. **AI ayarları** — OpenAI uyumlu, Anthropic ve Cloudflare sağlayıcıları; modeller, bakiye biçimleri ve kalan kullanım. Anahtarlar şifreli saklanır ve arayüze düz metin olarak dönmez. Metin üretimi OpenAI uyumlu veya Anthropic, kapak üretimi OpenAI uyumlu veya Cloudflare sürücüsü ister.
11. **E-posta sunucusu** — SMTP ayarı, deneme postası ve hesaplar.
12. **Kullanıcılar** — alt kullanıcı oluşturma ve rol atama.
13. **Site ve profil** — isim, unvan, biyografi, iletişim, istatistik sayaçları, yetenekler, favicon, banner ve gizlilik metni.
14. **Profil** — her rol kendi adını ve parolasını günceller. Unutulan parola `/admin/forgot-password` üzerinden sıfırlanır.

Zamanlanmış komutlar Docker’daki `scheduler` konteynerinde `php artisan schedule:work` ile çalışır.

## Kurulum

### Gereksinimler

- PHP 8.4 veya üzeri, `pdo_sqlite` veya `pdo_mysql`
- Composer 2
- Node.js ve npm (Docker derlemesi Node 26 kullanır)
- Docker yolu için Docker Compose

### Yerel (SQLite)

```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
npm install
npm run build
composer run dev
```

`composer run dev` uygulamayı ve Vite’ı birlikte açar. Ayrı terminallerde `php artisan serve` ve `npm run dev` de yeterlidir.

Site: `http://localhost:8000`  
Panel: `http://localhost:8000/admin/login`

`.env.example` kuyruğu `sync` bırakır; iletişim postası istek içinde gönderilir ve varsayılan posta sürücüsü `log` olduğu için ileti `storage/logs` altına düşer.

### Docker (MariaDB)

Kökte `.env` içinde en az `APP_KEY`, `DB_PASSWORD` ve `DB_ROOT_PASSWORD` tanımlı olmalıdır. `APP_KEY` için `php artisan key:generate --show` çıktısını kullanın.

```bash
docker compose up -d --build
```

`app` konteyneri migrasyonu çalıştırır ve `SEED_DATABASE` açıksa veriyi doldurur. Nginx varsayılan olarak `8000` portunu yayınlar. MariaDB yalnızca `127.0.0.1:3307` üzerinden dışarı açılır.

İletişim postalarının gitmesi için `queue` konteyneri ayaktadır. Posta kutusu eşitlemesi ve log temizliği `scheduler` konteynerindedir.

Üretim dosyası `docker-compose.prod.yml` aynı servis ayrımını kullanır.

### Sık kullanılan ortam değişkenleri

```env
APP_URL=http://localhost:8000
ADMIN_PREFIX=admin
ADMIN_PASSWORD=

DB_CONNECTION=sqlite

TURNSTILE_ENABLED=false
TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
```

MariaDB kullanırken `DB_CONNECTION=mariadb` ve `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` doldurulur. Docker Compose bunları kendisi `db` servisine bağlar.

## Test

```bash
php artisan test
```

Kapsam `tests/Feature` altındadır: portfolyo ve iletişim, panel CRUD ve roller, SEO ile dinamik yönetici öneki, AI sağlayıcı ayarları ve blog üretim sihirbazı. Üretim yapılandırmasının zayıf parola ve eksik anahtarları reddettiği ayrı senaryolarla doğrulanır.
