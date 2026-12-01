# AI Integration
- Uses gemini-3.5-flash-lite exclusively from POST /api/v1/ai/discover (GEMINI_API_KEY in ackend/.env).
- Grounded on live Supabase products records; unknown IDs are discarded.
- Wraps input in <user_query> delimiters, caps prompts at 300 chars, rate-limits requests, and falls back to keyword search on outage.