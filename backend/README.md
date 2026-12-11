# GameMarket PHP Backend

This folder contains the PHP 8.5 JSON REST API. `public/index.php` is the front controller and handles API routes. `src/Database.php` reads Neon PostgreSQL from the `DATABASE_URL` process environment (or the project-root `.env` file for local development), creates the PostgreSQL schema, and inserts idempotent demo data. `setup_database.php` prepares the database explicitly. `Dockerfile`, `apache-vhost.conf`, and `docker-entrypoint.sh` configure the Render Docker Web Service.

## Requirements

- PHP 8.5 CLI in WSL.
- PDO and PDO PostgreSQL (`pdo_pgsql`) enabled.
- A valid Neon PostgreSQL URI configured as `DATABASE_URL` in the project-root `.env`.

Check PHP and the driver without printing the secret:

```bash
php -v
php -m | grep -Ei 'PDO|pdo_pgsql'
```

No Composer dependencies are currently used; there is no `composer.json`.

## Prepare the Neon schema

For the Windows project path `C:\Users\manta\EnebaMarketplace`, run in WSL:

```bash
cd /mnt/c/Users/manta/EnebaMarketplace/backend
php setup_database.php
```

The setup uses `DATABASE_URL` locally and prints only a generic result. It creates missing tables and adds configured demo rows when absent; it does not reset remote data. The existing `database/gamemarket.sqlite` file is not used or modified, and no existing local users, orders, or keys are copied to Neon.

## Start the API server

Run this in a WSL terminal and leave it open:

```bash
cd /mnt/c/Users/manta/EnebaMarketplace/backend
php -S 0.0.0.0:8000 -t public public/index.php
```

The frontend defaults to `http://127.0.0.1:8000/api`; `VITE_API_BASE_URL` can override that value.

Health check:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

Expected JSON: `{"status":"ok"}`.

## Routes

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/health` | Returns API health status. |
| `GET` | `/api/products?search={text}` | Lists products and optionally filters titles; partial and small typo matches are supported. |
| `POST` | `/api/products` | Local development only; HTTP 403 in production because admin authorization is not implemented. |
| `GET` | `/api/products/{id}/offers` | Lists seller offers for a product. |
| `POST` | `/api/products/{id}/offers` | Local development only; HTTP 403 in production because admin authorization is not implemented. |
| `GET` | `/api/home/banner` | Returns the active banner or `[]`. |
| `GET` | `/api/home/best-sellers` | Returns up to six products ranked by sold units in `simulated_paid` orders. |
| `GET` | `/api/home/deals` | Returns up to six available offers sorted by price ascending. |
| `POST` | `/api/register` | Creates an account and stores a password hash. |
| `POST` | `/api/login` | Verifies credentials and starts a PHP session. |
| `GET` | `/api/me` | Returns the session user; otherwise HTTP 401. |
| `GET` | `/api/orders` | Requires a valid session and returns only that user's orders, without digital keys. |
| `POST` | `/api/checkout` | Requires a session and JSON `offer_ids`; prices come from Neon, and success returns fictional keys once. |

Unknown routes return HTTP 404. Supported CORS preflight `OPTIONS` requests are handled. When `FRONTEND_ORIGIN` is set, the API permits only that exact origin and includes credentialed CORS headers. When neither production marker (`APP_ENV=production` or `FRONTEND_ORIGIN`) is set, the local origins `http://localhost:5173` and `http://127.0.0.1:5173` are permitted. Production mode without `FRONTEND_ORIGIN` allows no browser origins.

## Sessions and checkout

- Registration uses `password_hash()` and login uses `password_verify()`.
- Checkout obtains the user ID from the PHP session, not the request body.
- Checkout checks availability and unused keys, then creates the order, order items, and key assignments in one PostgreSQL transaction.
- Product and offer creation routes have no admin authentication. They remain available for local development, but return HTTP 403 when `APP_ENV=production` or `FRONTEND_ORIGIN` is configured.
- `simulated_paid` is only a learning demo. There is no payment provider or real charge.

## Connection-secret safety

- Keep the Neon URI only in the project-root `.env` as `DATABASE_URL`; root `.gitignore` excludes `.env` and `.env.*`.
- Do not print the URI, paste it into source files, or commit it.
- Setup errors intentionally use generic terminal text so they do not disclose connection details.

## Deploy the backend to Render

Create a Render Web Service using the Docker runtime and set its **Root Directory** to `backend`. This makes `backend/` the Docker build context. The Dockerfile installs `pdo_pgsql`, and Apache serves `public/` as the document root. Unmatched paths are sent to `public/index.php` so the existing REST routes continue to work. Apache's single `Listen` directive is written to `ports.conf` by the entrypoint; the virtual host only selects the same dynamic port.

The container entrypoint reads Render's `PORT` environment variable (defaulting to `10000` for local containers), configures Apache to listen on that port, and binds Apache to all interfaces. Render terminates HTTPS before traffic reaches the container. Configure these environment variables in the Render Dashboard:

- `DATABASE_URL`: the Neon PostgreSQL URI. Add it as a secret environment variable; do not put it in this folder, the Dockerfile, or build arguments.
- `APP_ENV`: set to `production` to disable the unauthenticated product and offer creation endpoints.
- `FRONTEND_ORIGIN`: the exact deployed frontend origin, for example `https://your-store.onrender.com` without a trailing slash.

With `FRONTEND_ORIGIN` configured, CORS allows only that exact origin. In production mode without `FRONTEND_ORIGIN`, browser origins are denied. The session cookie is configured as `HttpOnly`, `Secure`, and `SameSite=None` when `APP_ENV=production` or `FRONTEND_ORIGIN` is set, allowing credentialed requests across the deployed HTTPS frontend/backend origins. Local Vite origins and `SameSite=Lax` are used only when neither production marker is set.

Render health check path: `/api/health`.

Product and offer creation routes have no admin authentication and return HTTP 403 when `APP_ENV=production` or `FRONTEND_ORIGIN` is configured. Without either production marker, they remain available for local development. Do not treat this educational API as ready for unrestricted commercial use.

PHP's default file-based sessions live inside the running container. Users may need to sign in again after a restart, and multiple service instances do not share session files. A shared session store would be needed before scaling authentication.
