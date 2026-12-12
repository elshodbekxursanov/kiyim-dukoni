# VELORA — Telegram Mini App + Admin + Backend

TZ (`Premium_Fashion_Telegram_Mini_App_TZ.docx`) asosidagi MVP. Modulli monolit, API-first.

| Papka | Nima | Texnologiya |
|---|---|---|
| `backend/` | REST API, ombor, buyurtma, to'lov, audit | Django 6 + DRF, PostgreSQL (dev: SQLite) |
| `miniapp/` | Mijoz interfeysi (Telegram Mini App) | React + TS + Vite |
| `admin/` | Web admin panel (RBAC) | React + TS + Vite |
| `bot/` | `/start`, Mini App tugmasi | aiogram 3 |

## Lokal ishga tushirish (Windows / PowerShell)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py seed_demo      # demo katalog, ombor, xodimlar
.venv\Scripts\python manage.py seed_demo_orders   # demo mijozlar va 20 ta buyurtma
.venv\Scripts\python manage.py runserver 8000
```
```powershell
cd miniapp; npm install; npm run dev    # http://localhost:5173
cd admin;   npm install; npm run dev    # http://localhost:5174
```
Brauzerda (Telegramsiz) Mini App `dev:<id>` orqali kiradi — faqat `ALLOW_DEV_AUTH=true` (DEBUG da default). Productionda o'chiriladi.

**Demo xodimlar (faqat dev, `seed_demo`):** `admin / Admin12345!` (super_admin), `operator / Operator12345!`, `manager / Manager12345!`, `warehouse / Warehouse12345!`, `analyst / Analyst12345!`. Productionda o'zgartiring/o'chiring.

Testlar: `backend\.venv\Scripts\python backend\manage.py test apps` (19 ta). API hujjati: `http://localhost:8000/api/docs/`.

## Bot
`TELEGRAM_BOT_TOKEN` va `MINIAPP_URL` (HTTPS) ni `.env` ga yozing, `python bot/bot.py`. Backend xabarnomalarni o'zi yuboradi (`TELEGRAM_BOT_TOKEN` bo'lsa).

## Production
`cp .env.example .env`, to'ldiring, `docker compose up -d --build`. Telegram faqat HTTPS qabul qiladi — oldiga TLS (Nginx/Caddy) qo'ying. `expire-orders` xizmati to'lanmagan onlayn buyurtmalar zaxirasini bo'shatadi.

## TZ bo'yicha holat
Bajarilgan: Telegram `initData` HMAC tekshiruvi (+auth_date), katalog/filtr/qidiruv/sahifalash, variantlar (rang×o'lcham) va ombor (rezerv → sotuv, `select_for_update`, manfiy qoldiq CHECK constraint), serverda narx/chegirma/yetkazish hisobi, idempotent buyurtma (`Idempotency-Key`), state-machine statuslar + tarix, naqd/onlayn to'lov oqimi (imzo+summa tekshiruvi, idempotent callback), promokodlar, bannerlar, wishlist, savatcha (serverda), CRM segmentlari, RBAC (6 rol), audit jurnali, CSV eksport, dashboard, uz/ru, Telegram xabarnomalar, Docker/CI-tayyor tuzilma.

**Hali qilinmagan / sizning qarorlaringizni kutadi:**
- **Click/Payme haqiqiy protokollari.** `payments/callback/<provider>/` — normallashtirilgan yadro (HMAC-SHA256 imzo). Haqiqiy Click SHOP-API / Payme JSON-RPC adapterlari merchant hujjati va credential kerak. Dev da `PAYMENTS_MOCK` to'lovni simulyatsiya qiladi.
- Celery/Redis o'rniga hozircha `on_commit` + management command (`expire_unpaid_orders`). Yuklama oshganda Celery qo'shiladi.
- S3 saqlash: rasmlar hozir `MEDIA_ROOT` ga yoziladi (S3 uchun `django-storages`).
- 2FA, Figma fayllari, ERD diagrammasi, reviews moduli, Telegram theme moslashuvi, e2e brauzer testlari — keyingi bosqich.
- Brend nomi VELORA — vaqtinchalik.
- Windows Application Control `rollup` native binarini bloklagani uchun `package.json` da `rollup → @rollup/wasm-node` override bor (sekinroq, lekin hamma joyda ishlaydi).
