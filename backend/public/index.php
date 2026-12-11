<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/src/Database.php';

function productNameMatchesSearch(string $productName, string $searchTerm): bool
{
    $searchTerm = trim($searchTerm);
    if ($searchTerm === '') {
        return true;
    }

    if (stripos($productName, $searchTerm) !== false) {
        return true;
    }

    $normalizedSearch = strtolower($searchTerm);
    $normalizedName = strtolower($productName);
    $searchLength = strlen($normalizedSearch);
    $maximumDistance = $searchLength >= 7 ? 2 : ($searchLength >= 4 ? 1 : 0);

    if ($maximumDistance === 0) {
        return false;
    }

    if (levenshtein($normalizedName, $normalizedSearch) <= $maximumDistance) {
        return true;
    }

    foreach (preg_split('/\s+/', $normalizedName) as $word) {
        if ($word !== '' && levenshtein($word, $normalizedSearch) <= $maximumDistance) {
            return true;
        }
    }

    return false;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$offersRouteMatches = [];
$isProductOffersRoute = preg_match(
    '#^/api/products/([^/]+)/offers$#',
    $path,
    $offersRouteMatches
) === 1;

header('Content-Type: application/json; charset=utf-8');

$configuredFrontendOrigin = getenv('FRONTEND_ORIGIN');
$isProductionFrontendConfigured = is_string($configuredFrontendOrigin)
    && trim($configuredFrontendOrigin) !== '';
$configuredEnvironment = getenv('APP_ENV');
$isProduction = (is_string($configuredEnvironment)
    && strtolower(trim($configuredEnvironment)) === 'production')
    || $isProductionFrontendConfigured;

if ($isProductionFrontendConfigured) {
    // In production, allow only the exact frontend origin configured on Render.
    $allowedOrigins = [trim($configuredFrontendOrigin)];
} elseif ($isProduction) {
    // Fail closed if production is enabled but its frontend origin is missing.
    $allowedOrigins = [];
} else {
    // Without a production origin configured, keep the local Vite origins available.
    $allowedOrigins = [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    ];
}

if (in_array($origin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Allow-Credentials: true');
}

if (
    $method === 'OPTIONS'
    && (in_array($path, ['/api/health', '/api/products', '/api/home/best-sellers', '/api/home/deals', '/api/home/banner', '/api/register', '/api/login', '/api/me', '/api/orders', '/api/checkout'], true) || $isProductOffersRoute)
) {
    http_response_code(204);
    exit;
}

$startUserSession = static function () use ($isProduction): bool {
    if (session_status() === PHP_SESSION_ACTIVE) {
        return true;
    }

    $forwardedProtocol = strtolower(trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0]));
    $isHttps = $isProduction
        || $forwardedProtocol === 'https'
        || (isset($_SERVER['HTTPS'])
        && $_SERVER['HTTPS'] !== ''
        && strtolower((string) $_SERVER['HTTPS']) !== 'off');

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.use_trans_sid', '0');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        // Cross-origin frontend/backend requests need SameSite=None in production.
        // Locally, Lax keeps cookies usable over the plain-HTTP Vite development server.
        'samesite' => $isProduction ? 'None' : 'Lax',
    ]);

    return session_start();
};

if ($method === 'GET' && $path === '/api/health') {
    http_response_code(200);
    echo json_encode(['status' => 'ok']);
    exit;
}

if ($method === 'POST' && $path === '/api/register') {
    $sendRegistrationError = static function (int $status, string $message): void {
        http_response_code($status);
        echo json_encode(['error' => $message]);
        exit;
    };

    $requestBody = file_get_contents('php://input');
    if ($requestBody === false) {
        $sendRegistrationError(400, 'Request body could not be read.');
    }

    try {
        $input = json_decode($requestBody, false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        $sendRegistrationError(400, 'Request body must contain valid JSON.');
    }

    if (!is_object($input)) {
        $sendRegistrationError(400, 'Request body must be a JSON object.');
    }

    if (!property_exists($input, 'name') || !is_string($input->name) || trim($input->name) === '') {
        $sendRegistrationError(400, 'The name field is required and cannot be empty.');
    }

    if (!property_exists($input, 'email') || !is_string($input->email)) {
        $sendRegistrationError(400, 'A valid email address is required.');
    }

    $name = trim($input->name);
    $email = strtolower(trim($input->email));

    if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $sendRegistrationError(400, 'A valid email address is required.');
    }

    if (!property_exists($input, 'password') || !is_string($input->password)) {
        $sendRegistrationError(400, 'The password field is required.');
    }

    $passwordLength = strlen($input->password);
    if ($passwordLength < 8 || $passwordLength > 72) {
        $sendRegistrationError(400, 'Password must be between 8 and 72 bytes long.');
    }

    try {
        $passwordHash = password_hash($input->password, PASSWORD_DEFAULT);
        $pdo = Database::connect();
        $createdAt = date('Y-m-d H:i:s');
        $statement = $pdo->prepare(
            'INSERT INTO users (name, email, password_hash, created_at)
             VALUES (:name, :email, :password_hash, :created_at)
             RETURNING id'
        );
        $statement->execute([
            ':name' => $name,
            ':email' => $email,
            ':password_hash' => $passwordHash,
            ':created_at' => $createdAt,
        ]);
        $userId = (int) $statement->fetchColumn();
    } catch (PDOException $exception) {
        $sqlState = (string) ($exception->errorInfo[0] ?? $exception->getCode());
        if ($sqlState === '23505') {
            $sendRegistrationError(409, 'An account with this email address already exists.');
        }

        $sendRegistrationError(500, 'Registration could not be completed. Please try again.');
    } catch (Throwable $exception) {
        $sendRegistrationError(500, 'Registration could not be completed. Please try again.');
    }

    http_response_code(201);
    echo json_encode([
        'id' => $userId,
        'name' => $name,
        'email' => $email,
        'created_at' => $createdAt,
    ]);
    exit;
}

if ($method === 'POST' && $path === '/api/login') {
    $sendLoginError = static function (int $status, string $message): void {
        http_response_code($status);
        echo json_encode(['error' => $message]);
        exit;
    };

    $requestBody = file_get_contents('php://input');
    if ($requestBody === false) {
        $sendLoginError(400, 'Request body could not be read.');
    }

    try {
        $input = json_decode($requestBody, false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        $sendLoginError(400, 'Request body must contain valid JSON.');
    }

    if (
        !is_object($input)
        || !property_exists($input, 'email')
        || !is_string($input->email)
        || !property_exists($input, 'password')
        || !is_string($input->password)
    ) {
        $sendLoginError(400, 'Email and password are required.');
    }

    $email = strtolower(trim($input->email));
    $password = $input->password;
    if ($email === '' || $password === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $sendLoginError(401, 'Invalid email or password.');
    }

    try {
        $pdo = Database::connect();
        $statement = $pdo->prepare(
            'SELECT id, name, email, password_hash
             FROM users
             WHERE email = :email'
        );
        $statement->execute([':email' => $email]);
        $user = $statement->fetch(PDO::FETCH_ASSOC);
    } catch (Throwable $exception) {
        $sendLoginError(500, 'Login could not be completed. Please try again.');
    }

    if ($user === false || !password_verify($password, $user['password_hash'])) {
        $sendLoginError(401, 'Invalid email or password.');
    }

    if (!$startUserSession() || !session_regenerate_id(true)) {
        $sendLoginError(500, 'Login could not be completed. Please try again.');
    }

    $_SESSION['user_id'] = (int) $user['id'];

    http_response_code(200);
    echo json_encode([
        'id' => (int) $user['id'],
        'name' => $user['name'],
        'email' => $user['email'],
    ]);
    exit;
}

if ($method === 'GET' && $path === '/api/me') {
    // User-specific identity responses must not be reused from a browser or proxy cache.
    header('Cache-Control: no-store');

    $sendSessionError = static function (int $status, string $message): void {
        http_response_code($status);
        echo json_encode(['error' => $message]);
        exit;
    };

    if (!isset($_COOKIE[session_name()]) || $_COOKIE[session_name()] === '') {
        $sendSessionError(401, 'Not authenticated.');
    }

    if (!$startUserSession()) {
        $sendSessionError(500, 'Could not read the login session. Please try again.');
    }

    $userId = $_SESSION['user_id'] ?? null;
    if (!is_int($userId) || $userId < 1) {
        session_write_close();
        $sendSessionError(401, 'Not authenticated.');
    }

    try {
        $pdo = Database::connect();
        $statement = $pdo->prepare(
            'SELECT id, name, email
             FROM users
             WHERE id = :id'
        );
        $statement->execute([':id' => $userId]);
        $user = $statement->fetch(PDO::FETCH_ASSOC);
    } catch (Throwable $exception) {
        session_write_close();
        $sendSessionError(500, 'Could not read the login session. Please try again.');
    }

    if ($user === false) {
        $_SESSION = [];
        session_destroy();
        $sendSessionError(401, 'Not authenticated.');
    }

    session_write_close();
    http_response_code(200);
    echo json_encode([
        'id' => (int) $user['id'],
        'name' => $user['name'],
        'email' => $user['email'],
    ]);
    exit;
}

if ($method === 'GET' && $path === '/api/orders') {
    header('Cache-Control: no-store');

    $sendOrdersError = static function (int $status, string $message): void {
        http_response_code($status);
        echo json_encode(['error' => $message]);
        exit;
    };

    if (!isset($_COOKIE[session_name()]) || $_COOKIE[session_name()] === '') {
        $sendOrdersError(401, 'Authentication is required to view order history.');
    }

    if (!$startUserSession()) {
        $sendOrdersError(500, 'Could not read the login session. Please try again.');
    }

    $userId = $_SESSION['user_id'] ?? null;
    if (!is_int($userId) || $userId < 1) {
        session_write_close();
        $sendOrdersError(401, 'Authentication is required to view order history.');
    }

    session_write_close();

    try {
        $pdo = Database::connect();
        $userStatement = $pdo->prepare('SELECT id FROM users WHERE id = :id');
        $userStatement->execute([':id' => $userId]);
        if ($userStatement->fetchColumn() === false) {
            $sendOrdersError(401, 'Authentication is required to view order history.');
        }

        $ordersStatement = $pdo->prepare(
            'SELECT orders.id AS order_id, orders.total, orders.status, orders.created_at,
                    order_items.id AS item_id, order_items.offer_id, order_items.product_name,
                    order_items.seller_name, order_items.region, order_items.price AS item_price
             FROM orders
             LEFT JOIN order_items ON order_items.order_id = orders.id
             WHERE orders.user_id = :user_id
             ORDER BY orders.created_at DESC, orders.id DESC, order_items.id ASC'
        );
        $ordersStatement->execute([':user_id' => $userId]);

        $ordersById = [];
        foreach ($ordersStatement->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $orderId = (int) $row['order_id'];
            if (!isset($ordersById[$orderId])) {
                $ordersById[$orderId] = [
                    'id' => $orderId,
                    'total' => (float) $row['total'],
                    'status' => $row['status'],
                    'created_at' => $row['created_at'],
                    'items' => [],
                ];
            }

            if ($row['item_id'] !== null) {
                $ordersById[$orderId]['items'][] = [
                    'id' => (int) $row['item_id'],
                    'offer_id' => (int) $row['offer_id'],
                    'product_name' => $row['product_name'],
                    'seller_name' => $row['seller_name'],
                    'region' => $row['region'],
                    'price' => (float) $row['item_price'],
                ];
            }
        }
    } catch (Throwable $exception) {
        $sendOrdersError(500, 'Order history could not be loaded. Please try again.');
    }

    http_response_code(200);
    echo json_encode(array_values($ordersById));
    exit;
}

if ($method === 'GET' && $path === '/api/products') {
    $pdo = Database::connect();
    $statement = $pdo->prepare(
        'SELECT id, name, description, platform, region, price, created_at
         FROM products
         ORDER BY id ASC'
    );
    $statement->execute();

    $products = $statement->fetchAll(PDO::FETCH_ASSOC);
    $searchTerm = isset($_GET['search']) && is_string($_GET['search'])
        ? trim($_GET['search'])
        : '';

    if ($searchTerm !== '') {
        $products = array_values(array_filter(
            $products,
            static fn (array $product): bool => productNameMatchesSearch($product['name'], $searchTerm)
        ));
    }

    http_response_code(200);
    echo json_encode($products);
    exit;
}

if ($method === 'GET' && $path === '/api/home/best-sellers') {
    try {
        $pdo = Database::connect();
        $statement = $pdo->prepare(
            'SELECT products.id, products.name, products.platform, products.region,
                    products.price, COUNT(order_items.id) AS sold_units
             FROM order_items
             INNER JOIN orders ON orders.id = order_items.order_id
             INNER JOIN offers ON offers.id = order_items.offer_id
             INNER JOIN products ON products.id = offers.product_id
             WHERE orders.status = :status
             GROUP BY products.id, products.name, products.platform, products.region, products.price
             ORDER BY sold_units DESC, products.id ASC
             LIMIT :limit'
        );
        $statement->bindValue(':status', 'simulated_paid', PDO::PARAM_STR);
        $statement->bindValue(':limit', 6, PDO::PARAM_INT);
        $statement->execute();

        $bestSellers = array_map(
            static fn (array $product): array => [
                'id' => (int) $product['id'],
                'name' => $product['name'],
                'platform' => $product['platform'],
                'region' => $product['region'],
                'price' => (float) $product['price'],
                'sold_units' => (int) $product['sold_units'],
            ],
            $statement->fetchAll(PDO::FETCH_ASSOC)
        );
    } catch (Throwable $exception) {
        http_response_code(500);
        echo json_encode(['error' => 'Best sellers could not be loaded. Please try again.']);
        exit;
    }

    http_response_code(200);
    echo json_encode($bestSellers);
    exit;
}

if ($method === 'GET' && $path === '/api/home/deals') {
    try {
        $pdo = Database::connect();
        $statement = $pdo->prepare(
            'SELECT products.id, products.name, products.platform, products.region,
                    products.price AS product_price, offers.price AS offer_price,
                    offers.seller_name
             FROM offers
             INNER JOIN products ON products.id = offers.product_id
             WHERE offers.availability = :availability
             ORDER BY offers.price ASC, products.id ASC, offers.id ASC
             LIMIT :limit'
        );
        $statement->bindValue(':availability', 1, PDO::PARAM_INT);
        $statement->bindValue(':limit', 6, PDO::PARAM_INT);
        $statement->execute();

        $deals = array_map(
            static fn (array $deal): array => [
                'id' => (int) $deal['id'],
                'name' => $deal['name'],
                'platform' => $deal['platform'],
                'region' => $deal['region'],
                'product_price' => (float) $deal['product_price'],
                'offer_price' => (float) $deal['offer_price'],
                'seller_name' => $deal['seller_name'],
            ],
            $statement->fetchAll(PDO::FETCH_ASSOC)
        );
    } catch (Throwable $exception) {
        http_response_code(500);
        echo json_encode(['error' => 'Deals could not be loaded. Please try again.']);
        exit;
    }

    http_response_code(200);
    echo json_encode($deals);
    exit;
}

if ($method === 'GET' && $path === '/api/home/banner') {
    try {
        $pdo = Database::connect();
        $statement = $pdo->prepare(
            'SELECT id, title, subtitle, button_text, button_target, active
             FROM banners
             WHERE active = :active
             ORDER BY id ASC
             LIMIT :limit'
        );
        $statement->bindValue(':active', 1, PDO::PARAM_INT);
        $statement->bindValue(':limit', 1, PDO::PARAM_INT);
        $statement->execute();

        $banner = $statement->fetch(PDO::FETCH_ASSOC);
        if ($banner === false) {
            $banner = [];
        } else {
            $banner = [
                'id' => (int) $banner['id'],
                'title' => $banner['title'],
                'subtitle' => $banner['subtitle'],
                'button_text' => $banner['button_text'],
                'button_target' => $banner['button_target'],
                'active' => (bool) $banner['active'],
            ];
        }
    } catch (Throwable $exception) {
        http_response_code(500);
        echo json_encode(['error' => 'Homepage banner could not be loaded. Please try again.']);
        exit;
    }

    http_response_code(200);
    echo json_encode($banner);
    exit;
}

if ($method === 'POST' && $path === '/api/products') {
    if ($isProduction) {
        http_response_code(403);
        echo json_encode(['error' => 'Product creation is disabled in production.']);
        exit;
    }

    $sendBadRequest = static function (string $message): void {
        http_response_code(400);
        echo json_encode(['error' => $message]);
        exit;
    };

    $requestBody = file_get_contents('php://input');
    if ($requestBody === false) {
        $sendBadRequest('Request body could not be read.');
    }

    try {
        $input = json_decode($requestBody, false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        $sendBadRequest('Request body must contain valid JSON.');
    }

    if (!is_object($input)) {
        $sendBadRequest('Request body must be a JSON object.');
    }

    if (!property_exists($input, 'name') || !is_string($input->name) || trim($input->name) === '') {
        $sendBadRequest('The name field is required and cannot be empty.');
    }

    if (
        !property_exists($input, 'price')
        || (!is_int($input->price) && !is_float($input->price))
        || !is_finite((float) $input->price)
        || $input->price < 0
    ) {
        $sendBadRequest('The price field is required and must be a non-negative number.');
    }

    $optionalFields = ['description', 'platform', 'region'];
    $optionalValues = [];

    foreach ($optionalFields as $field) {
        $value = $input->$field ?? null;

        if ($value !== null && !is_string($value)) {
            $sendBadRequest("The $field field must be text or null.");
        }

        $optionalValues[$field] = $value;
    }

    $pdo = Database::connect();
    $createdAt = date('Y-m-d H:i:s');
    $statement = $pdo->prepare(
        'INSERT INTO products (name, description, platform, region, price, created_at)
         VALUES (:name, :description, :platform, :region, :price, :created_at)
         RETURNING id'
    );
    $statement->execute([
        ':name' => trim($input->name),
        ':description' => $optionalValues['description'],
        ':platform' => $optionalValues['platform'],
        ':region' => $optionalValues['region'],
        ':price' => $input->price,
        ':created_at' => $createdAt,
    ]);
    $productId = (int) $statement->fetchColumn();

    $product = [
        'id' => $productId,
        'name' => trim($input->name),
        'description' => $optionalValues['description'],
        'platform' => $optionalValues['platform'],
        'region' => $optionalValues['region'],
        'price' => (float) $input->price,
        'created_at' => $createdAt,
    ];

    http_response_code(201);
    echo json_encode($product);
    exit;
}

if ($method === 'GET' && $isProductOffersRoute) {
    $productId = filter_var($offersRouteMatches[1], FILTER_VALIDATE_INT);

    if ($productId === false || $productId < 1) {
        http_response_code(400);
        echo json_encode(['error' => 'Product ID must be a positive integer.']);
        exit;
    }

    $pdo = Database::connect();
    $productStatement = $pdo->prepare('SELECT id FROM products WHERE id = :id');
    $productStatement->execute([':id' => $productId]);

    if ($productStatement->fetchColumn() === false) {
        http_response_code(404);
        echo json_encode(['error' => 'Product not found.']);
        exit;
    }

    $offersStatement = $pdo->prepare(
        'SELECT id, product_id, seller_name, price, region, availability
         FROM offers
         WHERE product_id = :product_id
         ORDER BY availability DESC, price ASC'
    );
    $offersStatement->execute([':product_id' => $productId]);

    $offers = $offersStatement->fetchAll(PDO::FETCH_ASSOC);

    http_response_code(200);
    echo json_encode($offers);
    exit;
}

if ($method === 'POST' && $isProductOffersRoute) {
    if ($isProduction) {
        http_response_code(403);
        echo json_encode(['error' => 'Offer creation is disabled in production.']);
        exit;
    }

    $sendBadRequest = static function (string $message): void {
        http_response_code(400);
        echo json_encode(['error' => $message]);
        exit;
    };

    $productId = filter_var($offersRouteMatches[1], FILTER_VALIDATE_INT);

    if ($productId === false || $productId < 1) {
        $sendBadRequest('Product ID must be a positive integer.');
    }

    $pdo = Database::connect();
    $productStatement = $pdo->prepare('SELECT id FROM products WHERE id = :id');
    $productStatement->execute([':id' => $productId]);

    if ($productStatement->fetchColumn() === false) {
        http_response_code(404);
        echo json_encode(['error' => 'Product not found.']);
        exit;
    }

    $requestBody = file_get_contents('php://input');
    if ($requestBody === false) {
        $sendBadRequest('Request body could not be read.');
    }

    try {
        $input = json_decode($requestBody, false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        $sendBadRequest('Request body must contain valid JSON.');
    }

    if (!is_object($input)) {
        $sendBadRequest('Request body must be a JSON object.');
    }

    if (
        !property_exists($input, 'seller_name')
        || !is_string($input->seller_name)
        || trim($input->seller_name) === ''
    ) {
        $sendBadRequest('The seller_name field is required and cannot be empty.');
    }

    if (
        !property_exists($input, 'region')
        || !is_string($input->region)
        || trim($input->region) === ''
    ) {
        $sendBadRequest('The region field is required and cannot be empty.');
    }

    if (
        !property_exists($input, 'price')
        || (!is_int($input->price) && !is_float($input->price))
        || !is_finite((float) $input->price)
        || $input->price <= 0
    ) {
        $sendBadRequest('The price field must be a number greater than zero.');
    }

    $statement = $pdo->prepare(
        'INSERT INTO offers (product_id, seller_name, price, region)
         VALUES (:product_id, :seller_name, :price, :region)
         RETURNING id'
    );
    $statement->execute([
        ':product_id' => $productId,
        ':seller_name' => trim($input->seller_name),
        ':price' => $input->price,
        ':region' => trim($input->region),
    ]);
    $offerId = (int) $statement->fetchColumn();

    $offer = [
        'id' => $offerId,
        'product_id' => $productId,
        'seller_name' => trim($input->seller_name),
        'price' => (float) $input->price,
        'region' => trim($input->region),
        'availability' => 1,
    ];

    http_response_code(201);
    echo json_encode($offer);
    exit;
}

if ($method === 'POST' && $path === '/api/checkout') {
    $sendCheckoutError = static function (int $status, string $message): void {
        http_response_code($status);
        echo json_encode(['error' => $message]);
        exit;
    };

    if (!isset($_COOKIE[session_name()]) || $_COOKIE[session_name()] === '') {
        $sendCheckoutError(401, 'Please sign in before completing checkout.');
    }

    try {
        $pdo = Database::connect();
        if (!$startUserSession()) {
            $sendCheckoutError(500, 'Could not read the login session. Please try again.');
        }

        $sessionUserId = $_SESSION['user_id'] ?? null;
        if (!is_int($sessionUserId) || $sessionUserId < 1) {
            session_write_close();
            $sendCheckoutError(401, 'Please sign in before completing checkout.');
        }

        $userStatement = $pdo->prepare('SELECT id FROM users WHERE id = :id');
        $userStatement->execute([':id' => $sessionUserId]);
        if ($userStatement->fetchColumn() === false) {
            $_SESSION = [];
            session_destroy();
            $sendCheckoutError(401, 'Please sign in before completing checkout.');
        }

        // This ID comes only from the verified PHP session, never from request JSON.
        $checkoutUserId = $sessionUserId;
        session_write_close();
    } catch (Throwable $exception) {
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_write_close();
        }
        $sendCheckoutError(500, 'Checkout could not be started. Please try again.');
    }

    $requestBody = file_get_contents('php://input');
    if ($requestBody === false) {
        $sendCheckoutError(400, 'Request body could not be read.');
    }

    try {
        $input = json_decode($requestBody, false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        $sendCheckoutError(400, 'Request body must contain valid JSON.');
    }

    if (!is_object($input)) {
        $sendCheckoutError(400, 'Request body must be a JSON object.');
    }

    if (!property_exists($input, 'offer_ids') || !is_array($input->offer_ids) || count($input->offer_ids) === 0) {
        $sendCheckoutError(400, 'offer_ids must be a non-empty array.');
    }

    $offerIds = [];
    $seenOfferIds = [];

    foreach ($input->offer_ids as $offerId) {
        if (!is_int($offerId) || $offerId < 1) {
            $sendCheckoutError(400, 'Every offer ID must be a positive integer.');
        }

        if (isset($seenOfferIds[$offerId])) {
            $sendCheckoutError(400, 'The same offer cannot be checked out more than once.');
        }

        $seenOfferIds[$offerId] = true;
        $offerIds[] = $offerId;
    }

    $pdo->beginTransaction();

    $failCheckout = static function (int $status, string $message) use ($pdo): void {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        http_response_code($status);
        echo json_encode(['error' => $message]);
        exit;
    };

    try {
        $offerStatement = $pdo->prepare(
            'SELECT offers.id AS offer_id, offers.seller_name, offers.price,
                    offers.region, offers.availability, products.name AS product_name
             FROM offers
             INNER JOIN products ON products.id = offers.product_id
             WHERE offers.id = :offer_id'
        );
        $keyStatement = $pdo->prepare(
            'SELECT id, key_value
             FROM digital_keys
             WHERE offer_id = :offer_id AND order_item_id IS NULL
             ORDER BY id ASC
             LIMIT 1'
        );

        $checkoutItems = [];
        $total = 0.0;

        foreach ($offerIds as $offerId) {
            $offerStatement->execute([':offer_id' => $offerId]);
            $offer = $offerStatement->fetch(PDO::FETCH_ASSOC);

            if ($offer === false) {
                $failCheckout(404, "Offer $offerId was not found.");
            }

            if ((int) $offer['availability'] !== 1) {
                $failCheckout(409, "Offer $offerId is not available.");
            }

            $keyStatement->execute([':offer_id' => $offerId]);
            $digitalKey = $keyStatement->fetch(PDO::FETCH_ASSOC);

            if ($digitalKey === false) {
                $failCheckout(409, "Offer $offerId has no unused digital key.");
            }

            $offer['price'] = (float) $offer['price'];
            $checkoutItems[] = [
                'offer' => $offer,
                'digital_key' => $digitalKey,
            ];
            $total += $offer['price'];
        }

        $createdAt = date('Y-m-d H:i:s');
        $orderStatement = $pdo->prepare(
            'INSERT INTO orders (user_id, total, status, created_at)
             VALUES (:user_id, :total, :status, :created_at)
             RETURNING id'
        );
        $orderStatement->execute([
            ':user_id' => $checkoutUserId,
            ':total' => $total,
            ':status' => 'simulated_paid',
            ':created_at' => $createdAt,
        ]);
        $orderId = (int) $orderStatement->fetchColumn();

        $orderItemStatement = $pdo->prepare(
            'INSERT INTO order_items (order_id, offer_id, product_name, seller_name, region, price)
             VALUES (:order_id, :offer_id, :product_name, :seller_name, :region, :price)
             RETURNING id'
        );
        $assignKeyStatement = $pdo->prepare(
            'UPDATE digital_keys
             SET order_item_id = :order_item_id
             WHERE id = :key_id AND order_item_id IS NULL'
        );
        $remainingKeyStatement = $pdo->prepare(
            'SELECT COUNT(*) FROM digital_keys
             WHERE offer_id = :offer_id AND order_item_id IS NULL'
        );
        $markOfferUnavailableStatement = $pdo->prepare(
            'UPDATE offers SET availability = 0 WHERE id = :offer_id'
        );

        $purchasedItems = [];

        foreach ($checkoutItems as $checkoutItem) {
            $offer = $checkoutItem['offer'];
            $digitalKey = $checkoutItem['digital_key'];

            $orderItemStatement->execute([
                ':order_id' => $orderId,
                ':offer_id' => $offer['offer_id'],
                ':product_name' => $offer['product_name'],
                ':seller_name' => $offer['seller_name'],
                ':region' => $offer['region'],
                ':price' => $offer['price'],
            ]);
            $orderItemId = (int) $orderItemStatement->fetchColumn();

            $assignKeyStatement->execute([
                ':order_item_id' => $orderItemId,
                ':key_id' => $digitalKey['id'],
            ]);

            if ($assignKeyStatement->rowCount() !== 1) {
                $failCheckout(409, 'A digital key was just purchased by another checkout. Please try again.');
            }

            $remainingKeyStatement->execute([':offer_id' => $offer['offer_id']]);
            if ((int) $remainingKeyStatement->fetchColumn() === 0) {
                $markOfferUnavailableStatement->execute([':offer_id' => $offer['offer_id']]);
            }

            $purchasedItems[] = [
                'product_name' => $offer['product_name'],
                'seller_name' => $offer['seller_name'],
                'region' => $offer['region'],
                'price' => $offer['price'],
                'digital_key' => $digitalKey['key_value'],
            ];
        }

        $pdo->commit();

        http_response_code(201);
        echo json_encode([
            'order_id' => $orderId,
            'total' => $total,
            'status' => 'simulated_paid',
            'items' => $purchasedItems,
        ]);
        exit;
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        http_response_code(500);
        echo json_encode(['error' => 'Checkout failed. Please try again.']);
        exit;
    }
}

http_response_code(404);
echo json_encode(['error' => 'Not found']);
