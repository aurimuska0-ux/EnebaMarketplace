# GameMarket PHP Backend

This folder contains the PHP 8.5 JSON REST API. `public/index.php` is the front controller and handles API routes. `src/Database.php` opens the SQLite database, enables foreign keys, creates missing tables, and prepares idempotent demo data. `setup_database.php` runs that database preparation explicitly.

## Requirements

- PHP 8.5 CLI in WSL.
- PDO and PDO SQLite (`pdo_sqlite`) enabled. Check with:

  ```bash
  php -v
  php -m | grep -Ei 'PDO|pdo_sqlite'
  ```

No Composer dependencies are currently used; there is no `composer.json`.

## Prepare the database

From WSL, with the project checked out at `C:\Users\manta\EnebaMarketplace`:

```bash
cd /mnt/c/Users/manta/EnebaMarketplace/backend
php setup_database.php
```

This creates or updates `../database/gamemarket.sqlite`. It preserves existing data, creates missing schema, and inserts the configured demo banner/catalog/keys when absent. It does not reset orders or restore demo keys that were already assigned. The API also calls `Database::connect()` for database-backed requests, which runs the schema checks and demo preparation.

## Start the API server

Run this in a WSL terminal and leave it open:

```bash
cd /mnt/c/Users/manta/EnebaMarketplace/backend
php -S 0.0.0.0:8000 -t public public/index.php
```

The API base URL used by the current frontend is `http://127.0.0.1:8000/api`. The server binds to all WSL interfaces so the Windows browser can normally access it through WSL localhost forwarding.

Health check:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

Expected JSON: `{"status":"ok"}`.

## Routes

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/health` | Returns API health status. |
| `GET` | `/api/products?search={text}` | Lists products and optionally filters titles. Search supports partial matches and small spelling errors. |
| `POST` | `/api/products` | Creates a product from JSON fields `name`, `price`, and optional `description`, `platform`, `region`. No admin authorization is implemented. |
| `GET` | `/api/products/{id}/offers` | Lists seller offers for a product. |
| `POST` | `/api/products/{id}/offers` | Creates an offer from `seller_name`, `price`, `region`. No admin authorization is implemented. |
| `GET` | `/api/home/banner` | Returns the active banner or `[]`. |
| `GET` | `/api/home/best-sellers` | Returns up to six products ranked by sold units in `simulated_paid` orders. |
| `GET` | `/api/home/deals` | Returns up to six available offers sorted by price ascending. |
| `POST` | `/api/register` | Creates an account. Passwords are stored as hashes. |
| `POST` | `/api/login` | Verifies credentials and starts a PHP session. |
| `GET` | `/api/me` | Returns the session user; otherwise HTTP 401. |
| `GET` | `/api/orders` | Requires a valid session and returns only that user's orders, without digital keys. |
| `POST` | `/api/checkout` | Requires a valid session; JSON body contains `offer_ids`. Prices are read from SQLite. Success creates a `simulated_paid` order and returns purchased demo keys once. |

Unknown routes return HTTP 404. The API responds to supported CORS preflight `OPTIONS` requests. Its current allowlist is limited to `http://localhost:5173` and `http://127.0.0.1:5173`, with credentials enabled for PHP session cookies.

## Session and checkout notes

- Registration hashes passwords using PHP `password_hash()`; login uses `password_verify()`.
- Checkout obtains the user ID from the PHP session, not from the request body.
- Checkout verifies offer availability and unused key inventory, then writes the order, order items, and key assignments in one SQLite transaction.
- Product and offer creation are currently public routes. Keep this development API local; do not expose it publicly before adding authorization.
- The checkout status `simulated_paid` represents a learning demo only. There is no payment provider or real charge.

This PHP built-in server and the current CORS/session configuration are for local development, not production deployment.
