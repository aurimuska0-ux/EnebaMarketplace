<?php

declare(strict_types=1);

require_once __DIR__ . '/src/Database.php';

Database::connect();

echo "SQLite database is ready.\n";
