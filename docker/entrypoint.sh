#!/bin/sh
set -e

# Sync fresh public assets (including Vite build) into shared volume if present
if [ -d /opt/public-dist ]; then
    cp -a /opt/public-dist/. /var/www/html/public/
fi

# Ensure storage directories and permissions exist
mkdir -p /var/www/html/storage/app/public \
         /var/www/html/storage/framework/cache/data \
         /var/www/html/storage/framework/sessions \
         /var/www/html/storage/framework/views \
         /var/www/html/storage/logs \
         /var/www/html/bootstrap/cache

chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache
chmod -R 775 /var/www/html/storage /var/www/html/bootstrap/cache

# Ensure public/storage symlink exists
if [ ! -L /var/www/html/public/storage ]; then
    rm -rf /var/www/html/public/storage
    php artisan storage:link
fi

# Wait for database connection if DB_HOST is configured
if [ -n "$DB_HOST" ]; then
    echo "Veritabani baglantisi kontrol ediliyor: $DB_HOST:${DB_PORT:-3306}..."
    max_tries=30
    count=0
    until nc -z -w 2 "$DB_HOST" "${DB_PORT:-3306}" || [ $count -ge $max_tries ]; do
        sleep 1
        count=$((count + 1))
    done

    if [ $count -ge $max_tries ]; then
        echo "Uyari: Veritabanina ulasilamadi, devam ediliyor..."
    else
        echo "Veritabani baglantisi hazir!"
    fi
fi

# Generate APP_KEY if missing
if [ -z "$APP_KEY" ]; then
    echo "APP_KEY bulunamadi, olusturuluyor..."
    [ -f /var/www/html/.env ] || touch /var/www/html/.env
    php artisan key:generate --force
fi

if [ "$APP_ENV" = "production" ]; then
    if [ "$APP_KEY" = "base64:VNabII3RJcsW3WecEABMbl2k0l68menW5Q5agX1WKU4=" ]; then
        echo "APP_KEY depoda yayimlanmis anahtarla ayni. Yeni bir anahtar uretin."
        exit 1
    fi

    case "$APP_URL" in
        https://*) ;;
        *)
            echo "APP_URL https:// ile baslamali."
            exit 1
            ;;
    esac

    if [ "$TURNSTILE_ENABLED" != "true" ] || [ -z "$TURNSTILE_SITE_KEY" ] || [ -z "$TURNSTILE_SECRET_KEY" ]; then
        echo "Yayinda TURNSTILE_ENABLED=true ve Turnstile anahtarlari zorunlu."
        exit 1
    fi

    if [ -z "$ADMIN_PASSWORD" ] || [ "${#ADMIN_PASSWORD}" -lt 12 ] || [ "$ADMIN_PASSWORD" = "password123" ]; then
        echo "ADMIN_PASSWORD en az 12 karakter olmali ve password123 olamaz."
        exit 1
    fi
fi

# Run database migrations
if [ "$RUN_MIGRATIONS" = "true" ] || [ -z "$RUN_MIGRATIONS" ]; then
    echo "Veritabani migration'lari calistiriliyor..."
    php artisan migrate --force
fi

# Seed database if requested
if [ "$SEED_DATABASE" = "true" ]; then
    echo "Veritabani seed verileri yukleniyor..."
    php artisan db:seed --class=PortfolioSeeder --force
fi

# Prepare derivatives for branding assets uploaded before this release.
# An unavailable/corrupt banner must not prevent startup.
if [ "${1:-}" = "php-fpm" ]; then
    php artisan branding:optimize --no-interaction || echo "Uyari: Banner optimizasyonu tamamlanamadi."
fi

# Optimize application
if [ "$APP_ENV" = "production" ]; then
    echo "Production optimizasyonlari yapiliyor..."
    php artisan config:cache
    php artisan route:cache
    php artisan view:cache
else
    php artisan config:clear
    php artisan route:clear
    php artisan view:clear
fi

echo "PHP-FPM baslatiliyor..."
exec "$@"
