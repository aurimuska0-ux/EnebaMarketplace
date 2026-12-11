<?php

declare(strict_types=1);

require_once __DIR__ . '/src/Database.php';

try {
    Database::connect();
    echo "PostgreSQL database is ready.\n";
} catch (Throwable $error) {
    // Keep connection details out of terminal output and logs.
    fwrite(STDERR, "Database setup failed. Check DATABASE_URL and the PDO PostgreSQL extension.\n");
    exit(1);
}
