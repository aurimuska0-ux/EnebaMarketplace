<?php

declare(strict_types=1);

final class Database
{
    public static function connect(): PDO
    {
        $projectRoot = dirname(__DIR__, 2);
        $databasePath = $projectRoot . DIRECTORY_SEPARATOR . 'database'
            . DIRECTORY_SEPARATOR . 'gamemarket.sqlite';

        $pdo = new PDO('sqlite:' . $databasePath);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec('PRAGMA foreign_keys = ON');

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT,
                platform TEXT,
                region TEXT,
                price REAL NOT NULL,
                created_at DATETIME
            )'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at DATETIME NOT NULL
            )'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS offers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id INTEGER NOT NULL,
                seller_name TEXT NOT NULL,
                price REAL NOT NULL,
                region TEXT NOT NULL,
                availability INTEGER NOT NULL DEFAULT 1
                    CHECK (availability IN (0, 1)),
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            )'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NULL DEFAULT NULL
                    REFERENCES users(id) ON DELETE SET NULL,
                total REAL NOT NULL,
                status TEXT NOT NULL,
                created_at DATETIME NOT NULL
            )'
        );

        // Add the relationship to databases created before user accounts existed.
        $orderColumns = $pdo->query('PRAGMA table_info(orders)')->fetchAll(PDO::FETCH_ASSOC);
        $hasUserIdColumn = false;
        foreach ($orderColumns as $column) {
            if ($column['name'] === 'user_id') {
                $hasUserIdColumn = true;
                break;
            }
        }

        if (!$hasUserIdColumn) {
            $pdo->exec(
                'ALTER TABLE orders
                 ADD COLUMN user_id INTEGER NULL DEFAULT NULL
                    REFERENCES users(id) ON DELETE SET NULL'
            );
        }

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL,
                offer_id INTEGER NOT NULL,
                product_name TEXT NOT NULL,
                seller_name TEXT NOT NULL,
                region TEXT NOT NULL,
                price REAL NOT NULL,
                FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
                FOREIGN KEY (offer_id) REFERENCES offers(id)
            )'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS digital_keys (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                offer_id INTEGER NOT NULL,
                key_value TEXT NOT NULL UNIQUE,
                order_item_id INTEGER NULL UNIQUE,
                FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE,
                FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE SET NULL
            )'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS banners (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL UNIQUE,
                subtitle TEXT NOT NULL,
                button_text TEXT NOT NULL,
                button_target TEXT NOT NULL,
                active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1))
            )'
        );

        $insertDemoBanner = $pdo->prepare(
            'INSERT OR IGNORE INTO banners (title, subtitle, button_text, button_target, active)
             VALUES (:title, :subtitle, :button_text, :button_target, :active)'
        );
        $insertDemoBanner->execute([
            ':title' => 'Play more. Spend less.',
            ':subtitle' => 'Great games, ready when you are. Find your next favorite at a price you’ll love.',
            ':button_text' => 'Explore games',
            ':button_target' => '#games',
            ':active' => 1,
        ]);

        self::seedDemoCatalog($pdo);

        $pdo->exec(
            "INSERT OR IGNORE INTO digital_keys (offer_id, key_value)
             SELECT 1, 'DEMO-MINECRAFT-KEY-001'
             WHERE EXISTS (
                 SELECT 1
                 FROM offers
                 INNER JOIN products ON products.id = offers.product_id
                 WHERE offers.id = 1 AND products.name = 'Minecraft'
             )"
        );

        // Keep the offer flag aligned with its real stock on every connection.
        // An offer is available only while it has at least one unassigned key.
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

        return $pdo;
    }

    /** Add a small demo catalog without duplicating existing records. */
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
                 VALUES (:name, :description, :platform, :region, :price, CURRENT_TIMESTAMP)'
            );
            $findOffer = $pdo->prepare(
                'SELECT id FROM offers
                 WHERE product_id = :product_id AND seller_name = :seller_name AND region = :region
                 LIMIT 1'
            );
            $insertOffer = $pdo->prepare(
                'INSERT INTO offers (product_id, seller_name, price, region, availability)
                 VALUES (:product_id, :seller_name, :price, :region, 1)'
            );
            $insertKey = $pdo->prepare(
                'INSERT OR IGNORE INTO digital_keys (offer_id, key_value)
                 VALUES (:offer_id, :key_value)'
            );

            foreach ($demoGames as $game) {
                $findProduct->execute(['name' => $game['name']]);
                $productId = $findProduct->fetchColumn();

                if ($productId === false) {
                    $insertProduct->execute([
                        'name' => $game['name'],
                        'description' => $game['description'],
                        'platform' => $game['platform'],
                        'region' => $game['region'],
                        'price' => $game['price'],
                    ]);
                    $productId = (int) $pdo->lastInsertId();
                }

                $findOffer->execute([
                    'product_id' => $productId,
                    'seller_name' => 'GameMarket Demo Seller',
                    'region' => $game['region'],
                ]);
                $offerId = $findOffer->fetchColumn();

                if ($offerId === false) {
                    $insertOffer->execute([
                        'product_id' => $productId,
                        'seller_name' => 'GameMarket Demo Seller',
                        'price' => $game['price'],
                        'region' => $game['region'],
                    ]);
                    $offerId = (int) $pdo->lastInsertId();
                }

                $insertKey->execute([
                    'offer_id' => $offerId,
                    'key_value' => $game['key'],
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
}
