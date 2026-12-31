# ==========================================
# Stage 1: Frontend Asset Compilation (Node 26.15.1)
# ==========================================
FROM node:26.15.1-alpine AS frontend
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY resources/ ./resources/
COPY public/ ./public/
COPY vite.config.js ./
RUN npm run build

# ==========================================
# Stage 2: Application Container (PHP 8.6.1 FPM)
# ==========================================
FROM php:8.6.1-fpm-alpine

# Install system dependencies
RUN apk upgrade --no-cache \
    && apk add --no-cache \
    curl \
    libpng-dev \
    libjpeg-turbo-dev \
    libwebp-dev \
    freetype-dev \
    libzip-dev \
    zip \
    unzip \
    icu-dev \
    oniguruma-dev \
    mariadb-client \
    netcat-openbsd \
    shadow

# Configure and install PHP extensions (opcache is built into PHP 8.5+ core)
RUN docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install -j$(nproc) \
        pdo_mysql \
        mbstring \
        exif \
        pcntl \
        bcmath \
        gd \
        zip \
        intl \
    && apk add --no-cache --virtual .build-deps $PHPIZE_DEPS \
    && curl -fsSL https://github.com/phpredis/phpredis/archive/refs/tags/6.4.0.tar.gz -o /tmp/phpredis.tar.gz \
    && tar -xzf /tmp/phpredis.tar.gz -C /tmp \
    && cd /tmp/phpredis-6.4.0 \
    && phpize \
    && ./configure \
    && make -j$(nproc) \
    && make install \
    && docker-php-ext-enable redis \
    && cd / \
    && rm -rf /tmp/phpredis.tar.gz /tmp/phpredis-6.4.0 \
    && apk del .build-deps

# Install Composer
COPY --from=composer:2.11.4 /usr/bin/composer /usr/bin/composer

# Set working directory
WORKDIR /var/www/html

# Copy custom PHP configuration
COPY docker/php/local.ini /usr/local/etc/php/conf.d/local.ini
COPY docker/php/zz-timeout.conf /usr/local/etc/php-fpm.d/zz-timeout.conf

# Copy entrypoint script (normalize LF line endings for Linux)
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh \
    && chmod +x /usr/local/bin/entrypoint.sh

# Copy application source code
COPY . .

# Copy compiled frontend assets from Stage 1 and keep a pristine copy for shared volumes
COPY --from=frontend /app/public/build ./public/build
RUN cp -a ./public /opt/public-dist

# Install Composer production dependencies
RUN APP_ENV=local composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader

# Set proper permissions for web server
RUN chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache \
    && chmod -R 775 /var/www/html/storage /var/www/html/bootstrap/cache

EXPOSE 9000

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["php-fpm"]
