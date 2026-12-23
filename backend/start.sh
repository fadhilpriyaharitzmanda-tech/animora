#!/usr/bin/env bash
set -euo pipefail

PORT="${PORT:-8080}"

mkdir -p \
    /var/www/html/storage/app/public \
    /var/www/html/storage/app/private \
    /var/www/html/storage/framework/cache/data \
    /var/www/html/storage/framework/sessions \
    /var/www/html/storage/framework/views \
    /var/www/html/storage/logs \
    /var/www/html/bootstrap/cache

chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache

rm -rf /var/www/html/public/storage
php /var/www/html/artisan storage:link --no-interaction || true

if [ -n "${APP_KEY:-}" ]; then
    php /var/www/html/artisan config:cache --no-interaction
    php /var/www/html/artisan route:cache --no-interaction
fi

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    php /var/www/html/artisan migrate --force --no-interaction
fi

sed -ri "s/Listen 80/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/:80>/:${PORT}>/" /etc/apache2/sites-available/000-default.conf

rm -f /etc/apache2/mods-enabled/mpm_event.* /etc/apache2/mods-enabled/mpm_worker.*

exec apache2-foreground
