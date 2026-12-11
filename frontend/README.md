# GameMarket Frontend

This folder contains the GameMarket browser application, built with React, TypeScript, and Vite. The page components and API requests are in `src/App.tsx`; `src/main.tsx` mounts the React app; `src/index.css` contains global, component, and responsive styles.

## Requirements

- Node.js 20.19+ or 22.12+ for the locked Vite 8 toolchain.
- npm.
- The PHP API running locally at `http://127.0.0.1:8000` for live catalog and account features. Its URL can be changed with `VITE_API_BASE_URL`.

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

The app reads one API base URL from `VITE_API_BASE_URL` and builds all route URLs from it. If that variable is missing, it falls back to `http://127.0.0.1:8000/api`, preserving the existing local setup. `frontend/.env.example` shows the local value; copy it to `.env.local` only if you need to override the default. Do not put database credentials or other secrets in Vite environment variables because values prefixed with `VITE_` are included in browser code.

For user registration, login, order history, and checkout, keep the backend running and use the supported local frontend origin. See the root README for complete setup instructions and demo limitations.

## Render Static Site settings

Create a Render Static Site with **Root Directory** set to `frontend`:

- **Build Command:** `npm ci && npm run build`
- **Publish Directory:** `dist`
- **Build Environment Variable:** `VITE_API_BASE_URL=https://your-api.onrender.com/api`

Replace the example API host with the deployed backend URL. Vite reads this value at build time, so update it and rebuild the static site if the backend address changes. Configure the matching exact frontend URL as `FRONTEND_ORIGIN` on the backend service so login/session requests can use credentialed CORS.
