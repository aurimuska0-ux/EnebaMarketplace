<?php

declare(strict_types=1);

final class Database
{
    public static function connect(): PDO
    {
        $databaseUrl = self::readDatabaseUrl();
        $connection = self::parseDatabaseUrl($databaseUrl);

        try {
            $pdo = new PDO(
                $connection['dsn'],
                $connection['username'],
                $connection['password'],
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                ]
            );
        } catch (PDOException) {
            // Replace driver errors so a connection detail cannot leak into API output or logs.
            throw new RuntimeException('Unable to connect to the configured PostgreSQL database.');
        }

        self::createTables($pdo);
        self::seedDemoData($pdo);
        self::refreshOfferAvailability($pdo);

        return $pdo;
    }

    /** Read DATABASE_URL from the process environment or the project-root .env file. */
    private static function readDatabaseUrl(): string
    {
        $environmentValue = getenv('DATABASE_URL');
        if (is_string($environmentValue) && trim($environmentValue) !== '') {
            return trim($environmentValue);
        }

        $projectRoot = dirname(__DIR__, 2);
        $environmentFile = $projectRoot . DIRECTORY_SEPARATOR . '.env';
        if (!is_file($environmentFile) || !is_readable($environmentFile)) {
            throw new RuntimeException('DATABASE_URL is missing or the project .env file cannot be read.');
        }

        $lines = file($environmentFile, FILE_IGNORE_NEW_LINES);
        if ($lines === false) {
            throw new RuntimeException('The project .env file could not be read.');
        }

        foreach ($lines as $line) {
            if (!preg_match('/^\s*DATABASE_URL\s*=\s*(.*?)\s*$/', $line, $matches)) {
                continue;
            }

            $value = trim($matches[1]);
            if (strlen($value) >= 2) {
                $firstCharacter = $value[0];
                $lastCharacter = $value[strlen($value) - 1];
                if (($firstCharacter === '"' && $lastCharacter === '"')
                    || ($firstCharacter === "'" && $lastCharacter === "'")) {
                    $value = substr($value, 1, -1);
                }
            }

            if ($value !== '') {
                return $value;
            }
        }

        throw new RuntimeException('DATABASE_URL is missing from the project .env file.');
    }

    /** Convert a PostgreSQL connection URL into the PDO_PGSQL arguments. */
    private static function parseDatabaseUrl(string $databaseUrl): array
    {
        $parts = parse_url($databaseUrl);
        if (!is_array($parts)) {
            throw new RuntimeException('DATABASE_URL must be a PostgreSQL connection URL.');
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = $parts['host'] ?? '';
        $databaseName = isset($parts['path']) ? rawurldecode(ltrim($parts['path'], '/')) : '';
        $username = isset($parts['user']) ? rawurldecode($parts['user']) : '';
        $password = isset($parts['pass']) ? rawurldecode($parts['pass']) : '';
        $port = $parts['port'] ?? 5432;

        if (!in_array($scheme, ['postgres', 'postgresql'], true)
            || !is_string($host)
            || !preg_match('/^[A-Za-z0-9.-]+$/', $host)
            || !preg_match('/^[A-Za-z0-9_.-]+$/', $databaseName)
            || $username === ''
            || !is_int($port)
            || $port < 1
            || $port > 65535) {
            throw new RuntimeException('DATABASE_URL must contain a valid PostgreSQL host, database, user, and port.');
        }

        $query = [];
        if (isset($parts['query'])) {
            parse_str($parts['query'], $query);
        }

        // Neon connections use TLS. Respect an explicit supported mode, otherwise require TLS.
        $sslMode = $query['sslmode'] ?? 'require';
        $supportedSslModes = ['require', 'verify-ca', 'verify-full'];
        if (!is_string($sslMode) || !in_array($sslMode, $supportedSslModes, true)) {
            throw new RuntimeException('DATABASE_URL contains an unsupported PostgreSQL SSL mode.');
        }

        $dsn = 'pgsql:host=' . $host
            . ';port=' . $port
            . ';dbname=' . $databaseName
            . ';sslmode=' . $sslMode;

        if (isset($query['channel_binding'])) {
            $channelBinding = $query['channel_binding'];
            if (!is_string($channelBinding)
                || !in_array($channelBinding, ['disable', 'prefer', 'require'], true)) {
                throw new RuntimeException('DATABASE_URL contains an unsupported channel-binding mode.');
            }
            $dsn .= ';channel_binding=' . $channelBinding;
        }

        return [
            'dsn' => $dsn,
            'username' => $username,
            'password' => $password,
        ];
    }

    private static function createTables(PDO $pdo): void
    {
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS products (
                id BIGSERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT,
                platform TEXT,
                region TEXT,
                price DOUBLE PRECISION NOT NULL,
                created_at TIMESTAMP
            )'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS users (
                id BIGSERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL
            )'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS offers (
                id BIGSERIAL PRIMARY KEY,
                product_id BIGINT NOT NULL,
                seller_name TEXT NOT NULL,
                price DOUBLE PRECISION NOT NULL,
                region TEXT NOT NULL,
                availability SMALLINT NOT NULL DEFAULT 1
                    CHECK (availability IN (0, 1)),
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            )'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS orders (
                id BIGSERIAL PRIMARY KEY,
                user_id BIGINT NULL DEFAULT NULL
                    REFERENCES users(id) ON DELETE SET NULL,
                total DOUBLE PRECISION NOT NULL,
                status TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL
            )'
        );

        // Keep this migration safe for a PostgreSQL orders table created earlier.
        $pdo->exec(
            'ALTER TABLE orders
             ADD COLUMN IF NOT EXISTS user_id BIGINT NULL DEFAULT NULL
             REFERENCES users(id) ON DELETE SET NULL'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS order_items (
                id BIGSERIAL PRIMARY KEY,
                order_id BIGINT NOT NULL,
                offer_id BIGINT NOT NULL,
                product_name TEXT NOT NULL,
                seller_name TEXT NOT NULL,
                region TEXT NOT NULL,
                price DOUBLE PRECISION NOT NULL,
                FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
                FOREIGN KEY (offer_id) REFERENCES offers(id)
            )'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS digital_keys (
                id BIGSERIAL PRIMARY KEY,
                offer_id BIGINT NOT NULL,
                key_value TEXT NOT NULL UNIQUE,
                order_item_id BIGINT NULL UNIQUE,
                FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE,
                FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE SET NULL
            )'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS banners (
                id BIGSERIAL PRIMARY KEY,
                title TEXT NOT NULL UNIQUE,
                subtitle TEXT NOT NULL,
                button_text TEXT NOT NULL,
                button_target TEXT NOT NULL,
                active SMALLINT NOT NULL DEFAULT 0 CHECK (active IN (0, 1))
            )'
        );
    }

    private static function seedDemoData(PDO $pdo): void
    {
        $insertDemoBanner = $pdo->prepare(
            'INSERT INTO banners (title, subtitle, button_text, button_target, active)
             VALUES (:title, :subtitle, :button_text, :button_target, :active)
             ON CONFLICT (title) DO NOTHING'
        );
        $insertDemoBanner->execute([
            ':title' => 'Play more. Spend less.',
            ':subtitle' => 'Great games, ready when you are. Find your next favorite at a price you’ll love.',
            ':button_text' => 'Explore games',
            ':button_target' => '#games',
            ':active' => 1,
        ]);

        self::seedDemoCatalog($pdo);

        $insertMinecraftKey = $pdo->prepare(
            "INSERT INTO digital_keys (offer_id, key_value)
             SELECT 1, 'DEMO-MINECRAFT-KEY-001'
             WHERE EXISTS (
                 SELECT 1
                 FROM offers
                 INNER JOIN products ON products.id = offers.product_id
                 WHERE offers.id = 1 AND products.name = 'Minecraft'
             )
             ON CONFLICT (key_value) DO NOTHING"
        );
        $insertMinecraftKey->execute();
    }

    /** Add the sample catalog without duplicating products, offers, or demo keys. */
    private static function seedDemoCatalog(PDO $pdo): void
    {
        $demoGames = [
            [
                'name' => 'Cyberpunk 2077',
                'description' => 'Explore Night City in this open-world science-fiction role-playing game.',
                'platform' => 'PC',
                'region' => 'Global',
                'price' => 29.99,
                'key' => 'DEMO-CYBERPUNK-2077-KEY-001',
            ],
            [
                'name' => 'Stardew Valley',
                'description' => 'Build a farm, meet the townspeople and explore a relaxing countryside world.',
                'platform' => 'PC',
                'region' => 'Global',
                'price' => 12.49,
                'key' => 'DEMO-STARDEW-VALLEY-KEY-001',
            ],
            [
                'name' => 'Hades',
                'description' => 'Fight your way out of the Underworld in this fast-paced action adventure.',
                'platform' => 'PC',
                'region' => 'Global',
                'price' => 19.99,
                'key' => 'DEMO-HADES-KEY-001',
            ],
            [
                'name' => 'Elden Ring',
                'description' => 'Explore a vast fantasy world and face challenging enemies on your journey.',
                'platform' => 'PC',
                'region' => 'Global',
                'price' => 44.99,
                'key' => 'DEMO-ELDEN-RING-KEY-001',
            ],
            [
                'name' => 'Forza Horizon 5',
                'description' => 'Race across a changing open world inspired by the landscapes of Mexico.',
                'platform' => 'Xbox Series X|S',
                'region' => 'Europe',
                'price' => 39.99,
                'key' => 'DEMO-FORZA-HORIZON-5-KEY-001',
            ],
            [
                'name' => 'The Witcher 3: Wild Hunt',
                'description' => 'Follow monster hunter Geralt through a story-rich fantasy adventure.',
                'platform' => 'PC',
                'region' => 'Global',
                'price' => 24.99,
                'key' => 'DEMO-WITCHER-3-WILD-HUNT-KEY-001',
            ],
        ];

        $pdo->beginTransaction();

        try {
            $findProduct = $pdo->prepare('SELECT id FROM products WHERE name = :name LIMIT 1');
            $insertProduct = $pdo->prepare(
                'INSERT INTO products (name, description, platform, region, price, created_at)
                 VALUES (:name, :description, :platform, :region, :price, CURRENT_TIMESTAMP)
                 RETURNING id'
            );
            $findOffer = $pdo->prepare(
                'SELECT id FROM offers
                 WHERE product_id = :product_id AND seller_name = :seller_name AND region = :region
                 LIMIT 1'
            );
            $insertOffer = $pdo->prepare(
                'INSERT INTO offers (product_id, seller_name, price, region, availability)
                 VALUES (:product_id, :seller_name, :price, :region, 1)
                 RETURNING id'
            );
            $insertKey = $pdo->prepare(
                'INSERT INTO digital_keys (offer_id, key_value)
                 VALUES (:offer_id, :key_value)
                 ON CONFLICT (key_value) DO NOTHING'
            );

            foreach ($demoGames as $game) {
                $findProduct->execute([':name' => $game['name']]);
                $productId = $findProduct->fetchColumn();

                if ($productId === false) {
                    $insertProduct->execute([
                        ':name' => $game['name'],
                        ':description' => $game['description'],
                        ':platform' => $game['platform'],
                        ':region' => $game['region'],
                        ':price' => $game['price'],
                    ]);
                    $productId = $insertProduct->fetchColumn();
                }

                $findOffer->execute([
                    ':product_id' => $productId,
                    ':seller_name' => 'GameMarket Demo Seller',
                    ':region' => $game['region'],
                ]);
                $offerId = $findOffer->fetchColumn();

                if ($offerId === false) {
                    $insertOffer->execute([
                        ':product_id' => $productId,
                        ':seller_name' => 'GameMarket Demo Seller',
                        ':price' => $game['price'],
                        ':region' => $game['region'],
                    ]);
                    $offerId = $insertOffer->fetchColumn();
                }

                $insertKey->execute([
                    ':offer_id' => $offerId,
                    ':key_value' => $game['key'],
                ]);
            }

            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $error;
        }
    }

    private static function refreshOfferAvailability(PDO $pdo): void
    {
        $pdo->exec(
            'UPDATE offers
             SET availability = CASE
                 WHEN EXISTS (
                     SELECT 1
                     FROM digital_keys
                     WHERE digital_keys.offer_id = offers.id
                       AND digital_keys.order_item_id IS NULL
                 ) THEN 1
                 ELSE 0
             END'
        );
    }
}
