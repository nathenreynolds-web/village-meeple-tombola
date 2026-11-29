# Village Meeple Tombola Night

A mobile-first, real-time multiplayer **Italian Tombola** web app themed for **Village Meeple Board Game Café** (Springfield, MO) and fundraising for **Boys & Girls Clubs of Springfield, MO** — complete with QR code joining, dual-card phone layout (1 or 2 color-coded 3×9 *cartelle* fitting on screen simultaneously), custom wooden meeple markers, automatic prize verification, a classic 6-block 1–90 *Tabellone*, a Big-Screen TV mode, and all 90 **La Smorfia Napoletana** callouts.

## Features
- **Village Meeple × Boys & Girls Clubs of Springfield Theme:** Royal purple, Meeple gold, hexagonal tabletop pattern, custom Village Meeple crest & wooden meeple markers, plus Boys & Girls Clubs fundraiser banners on every screen and TV display.
- **Phone-Hosted Control (*Il Bancario*):** Create a room from your phone, display the instant QR code for guests to scan, shake the *panariello*, and draw tiles 1–90.
- **Zero-Scroll Dual-Card Mobile Play:** Guests choose **1 or 2 cards** (default max 2, adjustable 1–4 in Host Settings), color-coded in Village Meeple Purple & Club Blue so both cards fit comfortably on a phone screen at once without scrolling — with zero duplicate numbers across cards.
- **Complete *La Smorfia Napoletana* (1–90):** Every drawn number shows its traditional Neapolitan phrase, standard Italian, and English translation. Tap any number on the *Tabellone* to inspect its meaning.
- **Verified Prize Tiers & Tie Window:** Automatic verification for **Ambo** (2 in a row), **Terno** (3), **Quaterna** (4), **Cinquina** (5), and **Tombola** (all 15), including tie-claim support when two players hit the same prize on the exact same draw.
- **Big-Screen Café TV View:** Open the **TV Board** link from the QR modal on a café TV or laptop to show the live 1–90 *Tabellone*, fundraiser banner, and QR code while calling numbers from your phone.
- **Mobile Reconnection:** Automatic WebSocket reconnect + saved session tokens so locked screens or Wi-Fi/5G switches never lose your cards or marks.

---

## Run Locally (Laptop + Home Wi-Fi)

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3000` in your browser and tap **Host Game**. The QR code automatically uses your computer's local Wi-Fi IP so phones on the same Wi-Fi can scan and join immediately!

For live hot-reload development:
```bash
npm run dev
```

Run tests:
```bash
npm test
```

---

## Deploy Free to the Cloud (Works on Any Work Wi-Fi or Cellular!)

Hosting online avoids corporate Wi-Fi client isolation and lets you host from your iPhone or Android anywhere with zero laptop required.

### Option A: Render (Free tier, easiest — includes `render.yaml`)
1. Push this folder to a GitHub repository.
2. Go to [render.com](https://render.com) → **New +** → **Blueprint** (or **Web Service**).
3. Connect your GitHub repo — Render automatically detects `render.yaml` (`npm ci && npm run build`, `npm start`, health check `/api/health`).
4. Once live, bookmark `https://<your-app>.onrender.com` on your phone!

> **Tip:** Render's free tier spins down after ~15 minutes of inactivity and takes ~30 seconds to wake up on the first visit, so open the URL on your phone a minute before gathering everyone around!

### Option B: Fly.io / Railway / Any Docker Host
This repo includes a production multi-stage `Dockerfile` exposing port `3000`:
- **Railway:** Connect GitHub repo → auto-detects `Dockerfile` or `package.json` → deploy.
- **Fly.io:** Run `fly launch` in this directory → follow the prompts to deploy.
