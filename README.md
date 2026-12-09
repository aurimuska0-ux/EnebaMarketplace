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
- Database: SQLite through PDO SQLite (`pdo_sqlite`).
- No frontend proxy or extra runtime package is used for API requests.

## Project structure

```text
EnebaMarketplace/
├── backend/
│   ├── public/index.php       # REST API front controller
│   ├── src/Database.php      # SQLite connection, schema and demo seed data
│   ├── setup_database.php    # Creates/prepares the local database
│   └── README.md
├── database/
│   ├── gamemarket.sqlite     # Local database created by the setup script (ignored by Git)
│   └── README.md
├── frontend/
│   ├── src/App.tsx           # Marketplace UI and API calls
│   ├── src/main.tsx          # React entry point
│   ├── src/index.css         # Global and responsive styles
│   ├── package.json
│   └── README.md
└── README.md
```

## Requirements

- Windows with WSL available, or another environment that can run PHP and Node.js.
- PHP 8.5 CLI with PDO and the PDO SQLite extension enabled in WSL.
- Node.js compatible with the locked Vite version: Node.js 20.19+ or 22.12+.
- npm (included with Node.js).
- A browser.

The PHP server and frontend are developed as separate processes. The frontend currently calls `http://127.0.0.1:8000/api`, and the backend allows the local Vite origins `http://localhost:5173` and `http://127.0.0.1:5173`.

## Prepare the SQLite database (WSL)

Open a WSL terminal and move to the project’s backend directory. For this Windows checkout path, WSL normally mounts `C:` at `/mnt/c`:

```bash
cd /mnt/c/Users/manta/EnebaMarketplace/backend
php -v
php -m | grep -Ei 'PDO|pdo_sqlite'
php setup_database.php
```

The last command creates or updates `../database/gamemarket.sqlite`, creates missing tables, and inserts the initializer’s demo banner, catalog offers, and clearly fictional demo keys without intentionally duplicating them. It does not reset an existing database or replenish keys that have already been assigned. If a demo offer has no unused key, checkout rejects it until inventory is replenished. The setup script should be run from `backend/` as shown; `Database.php` resolves the database path relative to the project.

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
5. Continue to checkout and choose **Complete demo purchase**. The frontend sends offer IDs; the backend reads prices and available keys from SQLite, creates the order in a transaction, and returns the demo key once.
6. Open **My orders** to view the order summary. Digital keys are not displayed in order history.

This is not a real payment. The project does not contact a payment provider or charge money. Demo keys are fictional placeholders and cannot activate real games. A key can be assigned only once; repeating purchases requires another unused key for the offer.

## REST API

Base URL during local development: `http://127.0.0.1:8000/api`.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Backend health check. |
| `GET` | `/products` | List products; accepts the optional `search` query parameter. |
| `POST` | `/products` | Create a product (development endpoint; currently has no admin authentication). |
| `GET` | `/products/{id}/offers` | List seller offers for a product. |
| `POST` | `/products/{id}/offers` | Create an offer (development endpoint; currently has no admin authentication). |
| `GET` | `/home/banner` | Return the active homepage banner or an empty array. |
| `GET` | `/home/best-sellers` | Return up to six products ranked by units in `simulated_paid` orders. |
| `GET` | `/home/deals` | Return up to six available offers, ordered by offer price. |
| `POST` | `/register` | Create an account; stores a password hash, not the submitted password. |
| `POST` | `/login` | Verify credentials and start a PHP session. |
| `GET` | `/me` | Return the signed-in user or HTTP 401. |
| `GET` | `/orders` | Return the signed-in user’s order history (no keys); requires a session. |
| `POST` | `/checkout` | Complete a demo purchase; requires a session and a non-empty `offer_ids` array. |

The API uses JSON for request and response bodies where applicable. Checkout does not trust prices sent by the browser. The backend enables SQLite foreign-key enforcement and uses prepared statements for database input.

## Security and demo limitations

- This project is an educational prototype, not a production marketplace.
- Checkout is simulated, with no real payment processing.
- Demo digital keys are fictional and must never be treated as valid licenses.
- Product and offer creation endpoints are currently not protected by an admin role. Do not expose them on a public deployment as-is.
- CORS and frontend API URLs are configured for local development; production domains, HTTPS session settings, and deployment configuration have not been added.
- The SQLite database is local, ignored by Git, and contains mutable demo data. Do not publish a database containing real user data, orders, or keys.
- The PHP built-in server is not a production web server. Review authentication, CSRF protections, rate limiting, database backups and hosting persistence before any public deployment.
