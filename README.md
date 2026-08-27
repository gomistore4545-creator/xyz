# Prestige Wear

Luxury watch e-commerce storefront + admin panel. Built with **Vite** (plain
HTML/CSS/JS — no React, no framework beyond Vite itself) and backed by
[Supabase](https://supabase.com) (Postgres) for products and orders. Ready to
deploy on Vercel.

## Tech stack

- **Vite** — dev server + production bundler (fast reloads, minification, cache-busting)
- Plain HTML/CSS/JS — the existing design, layout, animations, and behavior
  are preserved exactly as-is; Vite is only used for bundling/serving, not to
  introduce a UI framework
- **Supabase** — Postgres database for `products` and `orders` (client-side JS SDK)
- **EmailJS** (optional) — order notification emails

## Project structure

```
prestige-wear/
├── index.html            # Entry HTML (Vite entry point)
├── src/
│   ├── main.js            # All app logic: products, cart, checkout, orders, admin panel, Supabase calls
│   └── style.css          # All styles
├── public/                # Static files served as-is at the site root
│   ├── favicon.svg
│   ├── og-image.png        # Social share preview image
│   ├── robots.txt
│   └── assets/             # Product/hero images
├── package.json
├── vite.config.js
├── vercel.json
├── .gitignore
├── .env.example
└── README.md
```

## Local development

```bash
npm install
npm run dev
```

Opens the site at `http://localhost:3000` with hot reload.

## Production build

```bash
npm run build      # outputs to dist/
npm run preview    # serve the built dist/ folder locally to sanity-check it
```

## Configuration (Supabase / EmailJS)

Config values live directly at the top of `src/main.js`:

```js
const SUPABASE_URL = '...';
const SUPABASE_ANON_KEY = '...';
const EMAILJS_PUBLIC_KEY = '...';
const EMAILJS_SERVICE_ID = '...';
const EMAILJS_TEMPLATE_ID = '...';
```

The Supabase `anon` key is a public/publishable key — it's meant to be
exposed in client-side code. Actual data access is controlled by Row Level
Security (RLS) policies on the `products` and `orders` tables in Supabase,
not by hiding this key. See `.env.example` for a documented list of these
values if you ever point the site at a different Supabase project — no
Vercel dashboard environment variables need to be configured for this app
to work, since there's no server-side code reading them.

To send order notification emails, sign up at https://www.emailjs.com and
replace the three `EMAILJS_*` placeholders in `src/main.js`. Until then,
order emails are silently skipped (orders still save to Supabase normally).

## Admin panel

Click the admin icon in the site header. Default password: `prestige123`
— change it in `src/main.js` by searching for `ADMIN_PASSWORD`.

## Deploying to GitHub

1. Create a new repository on [github.com](https://github.com/new) (e.g. `prestige-wear`).
2. From inside this project folder:
   ```bash
   git init
   git add .
   git commit -m "Initial commit — Prestige Wear (Vite)"
   git branch -M main
   git remote add origin https://github.com/<your-username>/prestige-wear.git
   git push -u origin main
   ```
   (Or use GitHub's "Upload files" web UI and drag in this whole folder's contents —
   just make sure `node_modules/` and `dist/` are NOT uploaded; `.gitignore` already excludes them.)

## Deploying to Vercel

1. Go to https://vercel.com/new and import the GitHub repository you just created.
2. Vercel auto-detects Vite from `package.json`. Settings to confirm:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** `npm install`
3. Click **Deploy**. No environment variables need to be added in the Vercel
   dashboard — see the Configuration section above for why.
4. Your site will be live at `https://<project-name>.vercel.app`.

## Connecting a custom domain

1. In the Vercel dashboard, open your project → **Settings → Domains**.
2. Enter your domain (e.g. `prestigewear.com`) and click **Add**.
3. Vercel shows the DNS records to add (usually an `A` record to Vercel's IP,
   or a `CNAME` for a subdomain) — add these at your domain registrar (GoDaddy,
   Namecheap, etc.).
4. Wait for DNS to propagate (a few minutes to a few hours) — Vercel will
   auto-issue an SSL certificate once it verifies the domain.

## Notes

- All product/order data lives in Supabase, not in the browser — so changes
  made from the admin panel are visible to every visitor, on every device.
- Product images uploaded via the admin panel are stored as base64 data
  directly in the `products.image` column (separate from the static hero
  images in `public/assets/`).
