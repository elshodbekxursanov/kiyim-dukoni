# VELORA — frontend handoff

Premium fashion e-commerce. Two React + TypeScript + Vite apps talking to a Django REST API (`/api/v1`).

- `miniapp/` — customer site / Telegram Mini App (HashRouter). Phone + desktop responsive. Entry: `src/App.tsx`, pages `src/pages1.tsx` (Home, Catalog, Product), `pages2.tsx` (Wishlist, Cart, Checkout), `pages3.tsx` (Orders, Profile), shared UI `src/ui.tsx`, state `src/store.tsx`, API client `src/api.ts`, texts `src/i18n.ts` (uz/ru), styles `src/styles.css`.
- `admin/` — web admin panel (login, dashboard, orders, products, inventory, CRUD).

## Run
```
cd miniapp && npm install && npm run dev      # http://localhost:5173
cd admin   && npm install && npm run dev      # http://localhost:5174
```
Both proxy/expect the API at `http://localhost:8000` (`VITE_API_URL`). Backend: Django in `backend/` (`python manage.py runserver 8000`). Full repo: https://github.com/elshodbekxursanov/kiyim-dukoni

## Design direction
Calm, mature, editorial luxury (ivory #faf7f0, charcoal #1d1d1b, gold #a8884a; Cormorant Garamond headings, Manrope body; sharp 2px corners, uppercase letter-spaced labels). Must stay premium, NOT playful/childish.

## Rules
- Do not change API endpoints or response shapes; frontend only.
- Keep mobile layout (<640px) working in Telegram WebView; desktop >=1000px uses top navigation and 4-column grid.
- Product images are real model photos (portrait, ~4:5); keep `object-fit: cover`.
- Keep `npx tsc --noEmit` and `npm run build` passing.
