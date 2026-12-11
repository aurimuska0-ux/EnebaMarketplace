# GameMarket Database

The PHP backend now uses the Neon PostgreSQL database configured by `DATABASE_URL` in the project-root `.env`. The PostgreSQL schema and demo initialization are in `backend/src/Database.php`; run `php setup_database.php` from `backend/` in WSL to prepare it.

## PostgreSQL schema

| Table | Purpose and main fields |
| --- | --- |
| `products` | Catalog entries: name, description, platform, region, base price, creation time. |
| `offers` | Seller listings: product link, seller name, price, region, availability. |
| `users` | Registered accounts: name, unique email, password hash, creation time. |
| `orders` | Purchases: nullable user link, total, status, creation time. Nullable `user_id` supports older guest/demo order records when data is present. |
| `order_items` | Product and seller details captured at purchase time. |
| `digital_keys` | Fictional demo inventory linked to offers and, when purchased, order items. |
| `banners` | Homepage title, subtitle, button text/target, active flag. |

The initializer uses PostgreSQL `BIGSERIAL` identifiers, foreign keys, uniqueness/check constraints, and `ON CONFLICT` for repeatable demo seeding. Checkout uses a transaction so validation failures do not leave partial orders or key assignments. Offer availability is refreshed from the count of unused keys.

## Existing local SQLite file

`database/gamemarket.sqlite` may remain on disk as a legacy local copy, but the PHP backend no longer reads or writes it. No local SQLite users, orders, products, offers, or key assignments are automatically migrated to Neon. The file remains excluded by root `.gitignore` together with SQLite journal files.

## Keep credentials private

The root `.env` file contains the Neon connection secret and is ignored by Git. Never commit it, print its contents in terminal output, or copy its value into application source code. Only the PHP backend should read `DATABASE_URL`.
