# CoreSpec Hardware Store — AI-Enhanced PC Parts E-Commerce Platform

Full-stack PC hardware and laptop e-commerce platform for **IT PROFEL 1 (ITPE101)** at **St. Peter's College, Iligan City**.

## Stack
- **Frontend:** React + Vite (`frontend/`)
- **Backend:** Node.js + Express REST API `/api/v1` (`backend/`)
- **Database & Storage:** Supabase (PostgreSQL + `product-images` bucket)
- **Payments:** Maya Checkout Sandbox (hosted checkout + HMAC-SHA256 webhooks + RRN reconciliation)
- **AI:** Google Gemini API (`gemini-3.5-flash-lite`) with DB grounding and keyword fallback

## Local Setup
1. **Backend:** `cd backend && cp .env.example .env && npm install && npm run seed && node server.js`
   - API: `http://localhost:5000/api/v1` | Swagger UI: `http://localhost:5000/api-docs`
2. **Frontend:** `cd frontend && cp .env.example .env && npm install && npm run dev`
   - Storefront: `http://localhost:5173`
3. **Tests:** `cd backend && npm test`

## API Versioning
All routes run under `/api/v1`. Additive updates stay in `v1`; breaking contract changes will use `/api/v2` while keeping `/api/v1` active during deprecation.