# MPL YouTube Broadcast Score (OBS Browser Source)

A separate, read-only lower-third score graphic for YouTube live streams. It is designed for an
OBS **Browser Source**: a 1920×1080 canvas with a transparent background and the scorebar anchored
at the bottom (about 1920×160). It has no navigation, no scrollbars, no loaders and no connection banners.

It reads the same public data as the LED screen and the viewer site, from the same endpoints and
socket events. It makes **no** write requests. Admin, Viewer, LED, Android, the server and the shared packages were not modified.

## Layout

| Section | Content |
|---|---|
| Tab | MPL logo · MAHESHWARI PREMIER LEAGUE · SEASON 21 · category · match no. |
| A | Batting team logo (monogram fallback) and short name, in the team colour |
| B | Striker (▶ marker, highlighted) and non-striker: name, runs (balls) |
| C | Innings label (+ TARGET, FREE HIT tag) · TEAM runs-wickets overs (max overs) · `CRR \| PROJECTED SCORE`, or when chasing `NEED x FROM y \| RRR` |
| D | Resting state: current bowler W-R (overs) and this over's balls. Event banners appear here: WICKET, SIX, FOUR, NO BALL (+ FREE HIT NEXT BALL), WIDE. Persistent states also appear here: INNINGS BREAK (+ target), MATCH WON (+ result) |
| E | Bowling team logo and short name |

Before the first ball, a pre-match bar shows TEAM A vs TEAM B and the toss.

Under the bar (pre-match and live), a 26 px **iKRA Studio credit ticker** scrolls continuously:
`BUILT BY iKRA STUDIO  ◆  CONTACT: <number>`. The contact number comes from `IKRA_CONTACT` in
`src/config/branding.js`. While that is `null`, only the credit scrolls and no placeholder digits ever go on air.
The ticker uses CSS only: the track holds two identical halves and slides by exactly -50 % in 38 s on a linear loop, so the loop is seamless.
It takes no props and is memoised, so score updates never restart it. With prefers-reduced-motion it stays static.

* Event banners only ever cover section D, never the score.
* Each event fires once. De-duplication uses the server's monotonic event version, so a banner never replays after a reconnect.
* A newer event replaces the current banner immediately, and an UNDO clears it.
* Projected score is not a server field. It is derived for display only, using the same formula as the commentary: `round(runs / legalBalls × maxOvers × ballsPerOver)`. It is shown only in an innings without a target.

## URLs and parameters

| | URL |
|---|---|
| Development | `http://localhost:4175/youtube-score/` |
| Production (after the deployment step below) | `https://broadcast.maheshwaripremierleague.ikrastudio.in/` or `https://maheshwaripremierleague.ikrastudio.in/youtube-score/` |

**One fixed URL for the whole tournament, automatic like the LED.** With no `matchId`, the graphic picks the
match the same way the LED does: the live match (any category), otherwise the match whose toss is done (READY).
It switches on every match-status change, normally within about 3 s, with a 30 s safety re-check. Before the first
toss nothing is drawn, so the frame stays transparent. A finished match (result panel) stays on air until the next
match's toss. Add `?matchId=<id>` only to pin one specific match.

| Parameter | Default | Meaning |
|---|---|---|
| `matchId` | (none = automatic) | Optional. Pins one match (24-hex id, as in the admin/viewer match URL). Leave it out for automatic mode. An invalid or unknown id shows MATCH NOT FOUND. |
| `eventMs` | 4500 | How long an event banner stays (1500–15000). A wicket stays 25 % longer. |
| `bottom` | 48 | Gap in px between the scorebar and the bottom of the 1080 frame (0–600). |

## OBS setup

1. Sources → **+** → **Browser** → name it "MPL Score".
2. **URL**: the fixed URL above, with no match id. Set it once for the whole tournament.
3. **Width 1920**, **Height 1080** (use these values even if your canvas is different; OBS scales the source).
4. **Use custom frame rate**: on, **30** (or 60 if your stream is 60 fps).
5. **Custom CSS**: leave the OBS default (`body { background-color: rgba(0,0,0,0); ... }`). Nothing more is needed.
6. Turn **off** "Shutdown source when not visible" so the socket stays connected between scenes.
7. Leave "Refresh browser when scene becomes active" off. Match changes are picked up automatically.
8. Place the source full-frame (Edit Transform → Fit to screen) on top of the camera feed.

Recommended: OBS Base and Output canvas 1920×1080 at 30 fps (60 fps also works; the animations are CSS-only and light).

## Environment variables

Copy `.env.example` to `.env` (git-ignored) only if the API is on a **different origin**.

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | empty (same origin) | API base, e.g. `https://scores.example.com` |
| `VITE_SOCKET_URL` | empty (falls back to `VITE_API_URL`, then same origin) | Socket.IO origin |
| `VITE_DEV_API` | `http://localhost:4000` | Dev/preview only: backend that the `/api` and `/socket.io` proxy forwards to |

If you serve it cross-origin, that origin must be added to the server's `CORS_ORIGINS`. That is a server `.env` change, so it is **not** done here.

## Commands

This folder deliberately has **no `package.json`**. Adding a workspace package changes the root
`package-lock.json`. Without that lockfile change, `npm ci` fails for every app (this was verified). The dependencies (react,
vite, `@cricket/client`, `@cricket/shared`) resolve from the root `node_modules`.

```bash
# from the repo root, once (already done for the other apps)
npm install

cd apps/youtube-score
npx vite --config vite.config.mjs                    # dev server  → http://localhost:4175/youtube-score/
npx vite build --config vite.config.mjs              # production  → apps/youtube-score/dist
npx vite preview --config vite.config.mjs            # serve dist  → http://localhost:4175/youtube-score/
```

The dev server proxies `/api` and `/socket.io` to `VITE_DEV_API` (default `http://localhost:4000`), so a locally running server needs no CORS change.

## Production deployment (not yet applied; needs your go-ahead)

Checked on 23 Dec 2026:

* The production site is `https://maheshwaripremierleague.ikrastudio.in`. It is configured as `VITE_API_URL` in `apps/viewer/.env.android`,
  resolves in DNS, and `/api/health` returns 200.
* `broadcast.maheshwaripremierleague.ikrastudio.in` has **no DNS record** (NXDOMAIN) and no nginx server block.
* `https://maheshwaripremierleague.ikrastudio.in/youtube-score/` currently returns the **viewer** website, because
  the Node server mounts the viewer SPA on `/`.
* The repo's `infrastructure/nginx.conf` is a template (`scores.example.com`), so the live server's nginx file must be edited on the server.

So **no broadcast URL works yet**. Choose one of these options.

### Option 1: your preferred URL `https://broadcast.maheshwaripremierleague.ikrastudio.in/`

1. DNS (at the provider of `ikrastudio.in`): add an **A record** for
   `broadcast.maheshwaripremierleague` pointing to the same IP as `maheshwaripremierleague.ikrastudio.in` (currently `16.179.66.227`).
   Alternatively, add a CNAME to `maheshwaripremierleague.ikrastudio.in`.
2. On the server, build it: `cd apps/youtube-score && npx vite build --config vite.config.mjs`.
3. Add a new site (it does not touch the existing server block):

```nginx
# /etc/nginx/sites-available/broadcast
server {
    listen 80;
    server_name broadcast.maheshwaripremierleague.ikrastudio.in;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 301 https://$host$request_uri; }
}

server {
    listen 443 ssl http2;
    server_name broadcast.maheshwaripremierleague.ikrastudio.in;
    ssl_certificate     /etc/letsencrypt/live/broadcast.maheshwaripremierleague.ikrastudio.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/broadcast.maheshwaripremierleague.ikrastudio.in/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    gzip on;
    gzip_types application/javascript text/css;

    set $yt /path/to/Cricket_Scoring/apps/youtube-score/dist;

    # the page itself, at the root: https://broadcast.../ (automatic) or /?matchId=... (pinned)
    location = / { root $yt; try_files /index.html =404; add_header Cache-Control "no-cache" always; }
    # the build references its files under /youtube-score/ (vite base); serve them from dist
    location /youtube-score/ { alias /path/to/Cricket_Scoring/apps/youtube-score/dist/; add_header Cache-Control "public, max-age=31536000, immutable" always; }

    # same-origin data: proxy to the existing Node server (no CORS / server change needed)
    location /socket.io/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    location / { return 404; }
}
```

4. Get the certificate once DNS resolves: `sudo certbot certonly --nginx -d broadcast.maheshwaripremierleague.ikrastudio.in`.
   To issue it before the 443 block exists, enable the port-80 block alone first.
5. `sudo ln -s /etc/nginx/sites-available/broadcast /etc/nginx/sites-enabled/ && sudo nginx -t && sudo systemctl reload nginx`.

### Option 2: a path on the existing domain `https://maheshwaripremierleague.ikrastudio.in/youtube-score/`

There is no DNS or certificate work. Build on the server, then add this
inside the existing HTTPS `server {}` block, **above** `location /`:

```nginx
location /youtube-score/ {
    alias /path/to/Cricket_Scoring/apps/youtube-score/dist/;
    try_files $uri $uri/ /youtube-score/index.html;
    add_header Cache-Control "no-cache" always;
}
location /youtube-score/assets/ {
    alias /path/to/Cricket_Scoring/apps/youtube-score/dist/assets/;
    add_header Cache-Control "public, max-age=31536000, immutable" always;
}
```

Then run `sudo nginx -t && sudo systemctl reload nginx`. API and socket calls stay same-origin, so no CORS or env change is needed.

Alternatively, without nginx: add `/youtube-score` to `mountStaticApps` in `server/src/app.js`. This is protected server code, so it is not done.

Optional convenience (needs approval, because it changes the root `package.json` and the lockfile): add root scripts
`"dev:youtube": "vite --config apps/youtube-score/vite.config.mjs"` and the matching `build:youtube`.

## Files

```
apps/youtube-score/
├── README.md
├── .env.example
├── index.html
├── vite.config.mjs
├── public/brand/mpl-logo-128.webp        (copy of the viewer's MPL logo)
└── src/
    ├── main.jsx, App.jsx
    ├── pages/ScoreOutput.jsx             URL params, 1920×1080 canvas scaling
    ├── config/branding.js                iKRA credit text + IKRA_CONTACT (number to be supplied)
    ├── services/api.js                   GET-only API client
    ├── services/socket.js                single shared Socket.IO connection (?debug=1 exposes it for tests)
    ├── hooks/useLiveMatch.js             pinned/followed match, REST fallback while disconnected
    ├── hooks/useMatchEvent.js            event classification, de-dup, auto-clear
    ├── components/BroadcastScorebar.jsx  layout, pre-match / not-found / states
    ├── components/TeamPanel.jsx, TeamLogo.jsx, BatsmanPanel.jsx, ScorePanel.jsx,
    │   BowlingPanel.jsx, MatchEventBanner.jsx, BrandTicker.jsx
    └── styles/broadcast.css
```
