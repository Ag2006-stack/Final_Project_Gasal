# Database Design
- Tables: users (email UNIQUE), products (NUMERIC(12,2) price), cart_items ((user_id, product_id) composite key), coupons (code PK), orders (idempotency_key UNIQUE), and order_items (product_id FK).
- Seed command: cd backend && npm run seed (20 products, 5+ categories, 1 admin, 2 customers, 3 coupons).