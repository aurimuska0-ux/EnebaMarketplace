# GameMarket Frontend

This folder contains the GameMarket browser application, built with React, TypeScript, and Vite. The page components and API requests are in `src/App.tsx`; `src/main.tsx` mounts the React app; `src/index.css` contains global, component, and responsive styles.

## Requirements

- Node.js 20.19+ or 22.12+ for the locked Vite 8 toolchain.
- npm.
- The PHP API running at `http://127.0.0.1:8000` for live catalog and account features.

## Install and run

From Windows PowerShell:

```powershell
cd C:\Users\manta\EnebaMarketplace\frontend
npm ci
npm run dev
```

Open the address printed by Vite, normally `http://localhost:5173`. Start the PHP backend separately; setup and launch instructions are in the root and `backend/README.md` files.

## Available scripts

```powershell
npm run dev      # Start the local Vite development server
npm run build    # Type-check and create a production frontend build in dist/
npm run lint     # Run ESLint
npm run preview  # Preview an existing production build locally
```

There is no automated frontend test script configured in `package.json`.

## Current application behavior

- The Store loads products from `GET http://127.0.0.1:8000/api/products`; search text is sent as the `search` query parameter.
- Platform, region, maximum-price, and sort controls filter/sort the loaded Store results. The same search, filters, and sort selection also apply to Deals results.
- The homepage loads its banner, Best Sellers, and Deals sections from their respective backend routes.
- Product details load seller offers from `/api/products/{id}/offers`.
- Cart contents are persisted in browser `localStorage`. Passwords and PHP session state are not stored there; session restoration uses `GET /api/me` with credentials.
- Checkout sends offer IDs to the backend with credentials. The backend returns a fictional demo key after a successful simulated purchase; the frontend clears the cart only after a successful response and does not store keys in `localStorage`.
- My orders requires a logged-in session and displays order details without digital keys.

## Local API connection

The API base URLs are currently constants in `src/App.tsx`, including `http://127.0.0.1:8000/api`. No Vite proxy or environment-based API URL is configured. The backend CORS allowlist currently permits `http://localhost:5173` and `http://127.0.0.1:5173` and allows credentials for PHP sessions. If the frontend is opened from a different origin, browser API requests may be blocked.

For user registration, login, order history, and checkout, keep the backend running and use the supported local frontend origin. See the root README for complete setup instructions and demo limitations.
