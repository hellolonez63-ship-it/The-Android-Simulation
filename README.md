# The Android Simulation — Pixel 8 Pro Simulator

A super high-quality Android phone simulator in the browser: realistic Pixel 8 Pro hardware, Material You dynamic colors, spring-physics gestures, 18 working apps, and a full **3D model viewer** (Three.js).

## Run locally

The site is static — serve the `public/` folder with any static server:

```bash
cd public
python3 -m http.server 8000
# open http://localhost:8000
```

Or with Node: `npx serve public`

## Deploy to Cloudflare Workers

This project is set up for [Cloudflare Workers with Static Assets](https://developers.cloudflare.com/workers/static-assets/).

**Prerequisites:** Node.js 18+ and a Cloudflare account. Sign in once with `npx wrangler login` (opens Cloudflare authentication in your browser).

```bash
npm install        # installs Wrangler
npm run dev        # local Worker + static-assets preview
npm run deploy     # deploy; Wrangler prints your workers.dev URL
```

How it works:
- `wrangler.toml` — Worker config; `[assets]` points at `./public`
- `worker.js` — tiny Worker that serves the static assets (`env.ASSETS.fetch`)
- `public/` — the actual site (`index.html`, `style.css`, `app.js`, `viewer3d.js`)

> Alternative: you can also deploy via **Cloudflare Pages** (connect the Git repo, set build output directory to `public`, no build command).

## PC / laptop support

- **Physical keyboard** — type directly in chats/inputs (the on-screen keyboard only appears on touch devices)
- **Shortcuts:** `Esc` back · `Home` go home · `V` 3D view · `S` screenshot · `P` power · `F` fullscreen
- **Right-click** on the phone = Back
- **Fullscreen** button in the side panel
- **Auto-fit scaling** — the phone always fits your viewport
- Mouse drag gestures work everywhere (shade, drawer, unlock)

## Features

- 📱 Pixel 8 Pro / Galaxy S24 / Nothing Phone (2) hardware skins
- 🧊 3D model viewer — orbit/zoom, 4 colorways, exploded view (Tensor G3 + battery), part labels, live screen mirroring
- ✨ Material You — wallpaper changes recolor the whole system
- 📲 18 apps: Phone (live calls), Messages, Camera (saves to Photos), Clock, Calculator, Settings, Chrome, Gmail, Maps, Weather, Music, Files, Play Store, Keep, Drive, YouTube, Calendar
- 🔔 Notification shade + Quick Settings, volume HUD, power menu, recents, screenshots

## Project structure

```
.
├── wrangler.toml      # Cloudflare Workers config
├── worker.js          # static-assets worker
├── package.json       # wrangler devDependency + scripts
└── public/
    ├── index.html     # phone frame + screens markup
    ├── style.css      # Material You styling + animations
    ├── app.js         # simulator engine + all app logic
    └── viewer3d.js    # Three.js 3D model viewer (ES module)
```
