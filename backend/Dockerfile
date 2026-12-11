FROM php:8.5-apache

# pdo_pgsql is the PHP driver Database.php needs to connect to Neon PostgreSQL.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev \
    && docker-php-ext-install pdo_pgsql \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /var/www/html

# Only copy runtime PHP code. The repository-root .env is outside this Docker
# build context and is never copied into the image.
COPY public/ /var/www/html/public/
COPY src/ /var/www/html/src/
COPY apache-vhost.conf /etc/apache2/sites-available/000-default.conf
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN a2enmod dir \
    && chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 10000

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
