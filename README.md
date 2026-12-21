# Mahmut Tüysüz — Portfolio and Admin Panel

A bilingual (TR / EN) personal portfolio, blog and admin panel. The visitor site presents the profile, skills, projects, experience, blog and contact form. The panel manages content, comments, email and AI-assisted post generation.

## Technology

| Layer | Choice |
| --- | --- |
| Backend | PHP 8.4+ (Docker image uses PHP 8.6), Laravel 13 |
| Frontend | React 19, Inertia.js 3, Vite, Tailwind CSS 4, Lucide |
| Database | MariaDB 11.4 in Docker; local `.env.example` uses SQLite |
| Authentication | Session-based login, role middleware, password reset |
| Queue | Contact emails are queued. The Docker `queue` worker uses the `database` driver |

The site supports light and dark themes with a toggle; dark is the default. The visitor site and the panel use separate PWA manifests and service workers.

## Visitor site

- **Home (`/`):** hero, about, skills, projects, experience timeline, the latest 4 posts and the contact form. The language switches between TR and EN on the home page.
- **Blog (`/blog`):** published posts, search, tag filter and pagination. Post details (`/blog/{slug}`) open with either the Turkish or the English slug.
- **Comments and likes:** comments wait for approval. Likes are matched to IP addresses so the same visitor is not counted twice. Both actions are rate-limited.
- **Contact (`POST /contact`):** messages are stored in the panel. If mail is configured, a notification and an automatic acknowledgement are queued. A honeypot, a minimum submission time and optional Cloudflare Turnstile block bots.
- **Privacy:** `/gizlilik` and `/privacy`. If the text is turned off in the panel, both URLs are hidden and removed from the sitemap.
- **SEO:** `robots.txt`, `sitemap.xml`, Open Graph tags and language alternates. Admin paths carry a `noindex` header.
- **JSON:** `GET /api/portfolio` returns the profile data. Contact, comment and like endpoints under `/api/...` follow the same rules.
- **Analytics:** Google Analytics 4 loads only when `GA4_ENABLED=true` and a measurement ID is set.

## Admin panel

The login URL depends on `ADMIN_PREFIX`. The default prefix is `admin`, so the login page is `/admin/login`.

There are three roles:

| Role | Access |
| --- | --- |
| `editor` | Overview, blog, own profile |
| `admin` | Editor permissions, projects, experience, social accounts, comment approval, contact messages, system logs, site settings |
| `superadmin` | Admin permissions, AI providers and AI chat, mail server, inbox, users |

The first super admin is created by the seeder only when no record exists. Running the seeder again does not overwrite an existing password or edited content.

- **Email:** `admin@mahmuttuysuz.net`
- **Local password:** `password123`, used when `ADMIN_PASSWORD` is empty and the environment is not production

In production, `ADMIN_PASSWORD` must be at least 12 characters and `password123` is rejected. If an older installation still uses that password, the panel only allows changing it. Production also requires:

- an `https://` `APP_URL`
- an `APP_KEY` that is set and is not the key published in the repository
- Turnstile enabled, with `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` filled in
- database passwords

Profile password changes in production also require at least 12 characters.

### Modules

1. **Overview** — counts of projects, experience, posts and messages; unread contact and mail badges.
2. **Projects** — TR / EN text, links, tags, ordering, soft delete.
3. **Experience** — company, role, period, responsibilities and tech stack.
4. **Blog** — drafts and publishing, SEO slug, reading time, cover image, soft delete. A wizard generates a topic, a bilingual post and a cover image.
5. **Social media** — ordering, visibility, soft delete. Active content in custom SVGs is stripped.
6. **Comments** — approve, reject and delete.
7. **Contact messages** — read status and deletion.
8. **Inbox** — IMAP sync, folders, sending, starring, moving, attachment download and preview. `mailbox:sync` runs every ten minutes.
9. **System logs** — visitor and security records. `logs:prune` runs daily at 03:30 and deletes records older than 60 days.
10. **AI settings** — OpenAI-compatible, Anthropic and Cloudflare providers; models, balance formats and remaining usage. Keys are stored encrypted and are never returned to the UI in plain text. Text generation requires an OpenAI-compatible or Anthropic driver; cover image generation requires an OpenAI-compatible or Cloudflare driver. The AI chat (superadmin only) uses the same providers and keeps saved conversations.
11. **Mail server** — SMTP settings, test email and accounts.
12. **Users** — create sub-users and assign roles.
13. **Site and profile** — name, title, bio, contact details, statistic counters, skills, favicon, banner and privacy text.
14. **Profile** — each role can update its own name and password. A forgotten password is reset at `/admin/forgot-password`.

Scheduled commands run through `php artisan schedule:work` in the `scheduler` container in Docker. `php artisan branding:optimize` regenerates the responsive WebP variants of the hero banner; run it after changing the banner.

## Setup

### Requirements

- PHP 8.4 or newer, with `pdo_sqlite` or `pdo_mysql`
- Composer 2
- Node.js and npm (the Docker build uses Node 26)
- Docker Compose for the Docker setup

### Local (SQLite)

```bash
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
npm install
npm run build
composer run dev
```

`composer run dev` starts the application and Vite together. Running `php artisan serve` and `npm run dev` in separate terminals works as well. `composer run setup` runs the install steps in one command, but it does not seed the database, so run `php artisan db:seed` afterwards if you need the sample content and admin account.

`touch` is available in Git Bash and on Linux or macOS. In PowerShell, create the empty file with `New-Item database/database.sqlite -ItemType File`.

Site: `http://localhost:8000`  
Panel: `http://localhost:8000/admin/login`

`.env.example` leaves the queue on `sync`, so contact emails are sent during the request. The default mail driver is `log`, so messages end up in `storage/logs`.

### Docker (MariaDB)

The root `.env` file must define at least `APP_KEY`, `DB_PASSWORD` and `DB_ROOT_PASSWORD`. Use the output of `php artisan key:generate --show` for `APP_KEY`.

```bash
docker compose up -d --build
```

The `app` container runs the migrations and seeds the data when `SEED_DATABASE` is enabled. It defaults to `true` in the development file and `false` in the production file. Nginx publishes port `8000` by default. In the development file, MariaDB is exposed only on `127.0.0.1:3307`; the production file does not publish the database port.

The `queue` container must be running for contact emails to be sent. Mailbox sync and log pruning run in the `scheduler` container.

The production file `docker-compose.prod.yml` uses the same service separation.

### Common environment variables

```env
APP_URL=http://localhost:8000
ADMIN_PREFIX=admin
ADMIN_PASSWORD=

DB_CONNECTION=sqlite

TURNSTILE_ENABLED=false
TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

GA4_ENABLED=false
GA4_MEASUREMENT_ID=
```

When using MariaDB, set `DB_CONNECTION=mariadb` and fill in `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME` and `DB_PASSWORD`. Docker Compose connects these to the `db` service automatically.

## Testing

```bash
php artisan test
```

The feature tests in `tests/Feature` cover the portfolio and contact form, panel CRUD and roles, SEO and the dynamic admin prefix, AI provider settings, AI chat, the blog generation wizard, analytics, security rules and production host checks. Production configuration checks, which reject weak passwords, missing keys and the published `APP_KEY`, are verified in separate scenarios.
