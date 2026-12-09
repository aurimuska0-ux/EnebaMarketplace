# GameMarket Database

GameMarket uses SQLite through PHP PDO SQLite. The runtime database file is `database/gamemarket.sqlite`. It is created automatically by `backend/setup_database.php` or by a database-backed API request through `Database::connect()`.

## Initialize the local database

Run the following in WSL for this Windows project path:

```bash
cd /mnt/c/Users/manta/EnebaMarketplace/backend
php setup_database.php
```

The script creates any missing tables and adds configured demo rows when absent. It does not wipe or reset existing records. In particular, it does not restore a digital key after checkout has assigned that key. The current schema, migration for `orders.user_id`, database path, and demo initialization are defined in `backend/src/Database.php`.

## Tables and relationships

| Table | Purpose and main fields |
| --- | --- |
| `products` | Catalog entries: name, description, platform, region, base price, creation time. |
| `offers` | Seller listings for products: seller name, offer price, region, and availability flag (`0` or `1`). Each offer references a product and is deleted with its product. |
| `users` | Registered accounts: name, unique email, password hash, creation time. Plain-text passwords are not stored. |
| `orders` | Purchases: nullable `user_id`, total, status, creation time. The nullable user link preserves older guest/demo records. |
| `order_items` | Product and seller details captured at purchase time: order, offer, product name, seller, region, price. Items belong to an order. |
| `digital_keys` | Fictional demo inventory: offer, unique key value, and nullable order item assignment. A key is consumed by assigning it to an order item. |
| `banners` | Homepage banner title, subtitle, button text/target, and active flag. |

Foreign keys are enabled on each PDO connection. Checkout uses a transaction so an unsuccessful validation does not leave a partial order or key assignment. Offer availability is recalculated from unassigned keys when the database is connected: an offer is marked available when at least one unused key remains.

## Local data and safety

The root `.gitignore` excludes `database/*.sqlite`, `database/*.sqlite3`, and SQLite journal files. The database is local mutable state and should not be committed or published, especially if it contains user accounts, order history, or key assignments. The demo catalog keys are fictional placeholders, not real game activation codes.

For inspection, use DB Browser for SQLite or the `sqlite3` CLI if installed. Do not edit the database while the backend is actively using it; stop the server first and keep a backup before manual changes. To preserve order history and key assignments, do not delete the database as a way to reset demo stock.
