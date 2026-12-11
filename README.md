# GameMarket

GameMarket is a learning project for a digital game marketplace. Visitors can browse games, search by title, filter and sort the catalog, compare seller offers, add an available offer to a cart, and complete a simulated purchase. Registered users can view their order history.

## Features

- Product catalog with title search, platform, region and maximum-price filters, and sorting.
- Homepage banner, Best Sellers and Deals sections populated by the PHP API.
- Product details with seller offers and availability.
- Cart saved in browser `localStorage`.
- Registration and sign-in using PHP sessions.
- Checkout restricted to signed-in users. The backend assigns an unused demo digital key and records a `simulated_paid` order.
- Signed-in users can view their orders. Order history does not show keys.

## Technology

- Frontend: React 19, TypeScript, Vite 8, CSS.
- Backend: PHP 8.5, PDO, PHP sessions, JSON REST endpoints.
- Database: Neon PostgreSQL through PDO PostgreSQL (`pdo_pgsql`).
- No frontend proxy or extra runtime package is used for API requests.

## Project structure

```text
EnebaMarketplace/
├── backend/
│   ├── public/index.php       # REST API front controller
│   ├── src/Database.php      # Neon connection, schema and demo seed data
│   ├── setup_database.php    # Creates/prepares the Neon schema
│   ├── Dockerfile            # Render PHP/Apache image and pdo_pgsql setup
│   ├── apache-vhost.conf     # Public document root and API front-controller routing
│   ├── docker-entrypoint.sh  # Uses Render's PORT to configure Apache
│   └── README.md
├── database/
│   ├── gamemarket.sqlite     # Legacy local SQLite data; not used by the PostgreSQL backend
│   └── README.md
├── frontend/
│   ├── src/App.tsx           # Marketplace UI and API calls
│   ├── src/main.tsx          # React entry point
│   ├── src/index.css         # Global and responsive styles
│   ├── package.json
│   ├── .env.example          # Optional local Vite API URL example
│   └── README.md
└── README.md
```

## Requirements

- Windows with WSL available, or another environment that can run PHP and Node.js.
- PHP 8.5 CLI with PDO and the PDO PostgreSQL extension (`pdo_pgsql`) enabled in WSL.
- Node.js compatible with the locked Vite version: Node.js 20.19+ or 22.12+.
- npm (included with Node.js).
- A browser.

The PHP server and frontend are developed as separate processes. By default, the frontend calls `http://127.0.0.1:8000/api`; you can override this with the Vite `VITE_API_BASE_URL` environment variable. Locally, the backend allows the Vite origins `http://localhost:5173` and `http://127.0.0.1:5173`.

## Configure and prepare Neon PostgreSQL (WSL)

Open a WSL terminal and move to the project’s backend directory. For this Windows checkout path, WSL normally mounts `C:` at `/mnt/c`:

```bash
cd /mnt/c/Users/manta/EnebaMarketplace/backend
php -v
php -m | grep -Ei 'PDO|pdo_pgsql'
```

Put the Neon PostgreSQL connection URI in the project-root `.env` file as `DATABASE_URL`. Keep this secret local. The root `.gitignore` excludes `.env`.

Then prepare the remote schema:

```bash
cd /mnt/c/Users/manta/EnebaMarketplace/backend
php setup_database.php
```

The setup command creates missing PostgreSQL tables and inserts the configured demo banner, sample products/offers, and fictional keys if they are absent. It does not reset remote data or restore keys that were assigned by a purchase. The existing local SQLite file is left untouched and its users/orders are not automatically copied to Neon.

## Run the PHP backend (WSL)

Keep the WSL terminal open and run:

```bash
cd /mnt/c/Users/manta/EnebaMarketplace/backend
php -S 0.0.0.0:8000 -t public public/index.php
```

The PHP built-in server is for local development, not production hosting. Check the health endpoint from PowerShell or a browser:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

Expected response: `status: ok`.

## Run the React frontend (Windows PowerShell)

Open a second terminal:

```powershell
cd C:\Users\manta\EnebaMarketplace\frontend
npm ci
npm run dev
```

Open the local address printed by Vite, usually `http://localhost:5173`. The browser must also be able to reach the WSL backend at `http://127.0.0.1:8000`.

Useful frontend checks:

```powershell
npm run build
npm run lint
```

## Demo registration and purchase

1. Start the backend and frontend using the commands above.
2. In GameMarket, choose **Register** and create an account with a valid email address and a password of at least 8 characters.
3. Sign in if you are not signed in already. The PHP session cookie is used for protected requests.
4. Open a product, choose an available seller offer, and add it to the cart.
5. Continue to checkout and choose **Complete demo purchase**. The frontend sends offer IDs; the backend reads prices and available keys from Neon PostgreSQL, creates the order in a transaction, and returns the demo key once.
6. Open **My orders** to view the order summary. Digital keys are not displayed in order history.

This is not a real payment. The project does not contact a payment provider or charge money. Demo keys are fictional placeholders and cannot activate real games. A key can be assigned only once; repeating purchases requires another unused key for the offer.

## REST API

Base URL during local development: `http://127.0.0.1:8000/api`.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Backend health check. |
| `GET` | `/products` | List products; accepts the optional `search` query parameter. |
| `POST` | `/products` | Local development only; returns HTTP 403 in production (no admin authentication is implemented). |
| `GET` | `/products/{id}/offers` | List seller offers for a product. |
| `POST` | `/products/{id}/offers` | Local development only; returns HTTP 403 in production (no admin authentication is implemented). |
| `GET` | `/home/banner` | Return the active homepage banner or an empty array. |
| `GET` | `/home/best-sellers` | Return up to six products ranked by units in `simulated_paid` orders. |
| `GET` | `/home/deals` | Return up to six available offers, ordered by offer price. |
| `POST` | `/register` | Create an account; stores a password hash, not the submitted password. |
| `POST` | `/login` | Verify credentials and start a PHP session. |
| `GET` | `/me` | Return the signed-in user or HTTP 401. |
| `GET` | `/orders` | Return the signed-in user’s order history (no keys); requires a session. |
| `POST` | `/checkout` | Complete a demo purchase; requires a session and a non-empty `offer_ids` array. |

The API uses JSON for request and response bodies where applicable. Checkout does not trust prices sent by the browser. PostgreSQL enforces the declared foreign keys; backend queries use prepared statements.

## Deploy on Render (manual setup; these instructions do not deploy)

Deploy two separate Render services from this repository: a Docker Web Service for PHP and a Static Site for Vite. Configure the services in the Render Dashboard; do not put secrets in source files or Docker build arguments.

### PHP API Docker Web Service

Create a Web Service and choose **Docker** as the runtime. Set **Root Directory** to `backend` so the Docker build context contains only the backend. The Dockerfile installs PHP's `pdo_pgsql` extension, serves only `backend/public`, routes API paths to the PHP front controller, and reads Render's `PORT` at container startup.

Set these Render environment variables:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection URI, entered as a secret in the Render Dashboard. Never add it to this repository. |
| `APP_ENV` | `production`; disables the unauthenticated product and offer creation routes. |
| `FRONTEND_ORIGIN` | Exact public frontend origin, such as `https://your-store.onrender.com` with no trailing slash. |

Render supplies `PORT` for the Web Service. The API health check is `GET /api/health`; it should return `{"status":"ok"}`. The backend accepts only the configured `FRONTEND_ORIGIN` in production and fails closed if production mode is enabled without an origin. `APP_ENV=production` or a configured `FRONTEND_ORIGIN` disables the unauthenticated product and offer creation routes. Its PHP session cookie uses `SameSite=None; Secure` for the cross-origin HTTPS frontend. Local CORS origins remain available only when production mode is not enabled and `FRONTEND_ORIGIN` is absent.

### React/Vite Static Site

Create a Static Site from the same repository and set **Root Directory** to `frontend`.

| Setting | Value |
| --- | --- |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Build Environment Variable | `VITE_API_BASE_URL=https://your-api.onrender.com/api` |

Replace the example hostnames with the actual Render service URLs. Vite embeds `VITE_API_BASE_URL` into the frontend during the build, so changing it requires a new frontend build. It is a public API address, not a secret. After creating both services, set the frontend's exact HTTPS origin in the backend's `FRONTEND_ORIGIN` and update/rebuild the frontend if its backend URL changes.

### Important before making the services public

The product-creation and offer-creation routes have no admin authentication and return HTTP 403 in production; they remain enabled for local development. This project also has no real payment provider, CSRF-token system, rate limiting, or production operations setup. Checkout is simulated and demo keys are fictional. Add the needed protections before treating this as a public commercial marketplace.

PHP's default file-based sessions are local to the running container. A restart can sign users out, and multiple backend instances do not share session files; this setup is suitable for a single-instance demo, not reliable scaled authentication.

## Security and demo limitations

- This project is an educational prototype, not a production marketplace.
- Checkout is simulated, with no real payment processing.
- Demo digital keys are fictional and must never be treated as valid licenses.
- Product and offer creation endpoints have no admin authentication; they are disabled when production mode is configured (`APP_ENV=production` or `FRONTEND_ORIGIN` is set).
- CORS and frontend API URLs support Render configuration through `FRONTEND_ORIGIN` and `VITE_API_BASE_URL`; Render dashboard values still need to be set and the services deployed.
- The Neon connection URI is stored in the root `.env`, ignored by Git. Never print or publish it. Do not place it in frontend or backend source files.
- Existing SQLite data remains local and is not migrated. Neon contains only the schema and idempotent demo rows created by the setup routine unless records are added separately.
- The PHP built-in server is for local development only. Review authentication, CSRF protections, rate limiting, database backups and hosting persistence before any public deployment.

## AI Conversation Log
The full AI-assisted development conversation for this project is available here:
https://chatgpt.com/share/6b1c73f2-1cd8-83eb-8acf-60af2b308405
https://chatgpt.com/s/cx_6b1c75138d48819187d2a6003cdb6228