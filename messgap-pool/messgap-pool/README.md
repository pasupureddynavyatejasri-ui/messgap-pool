# MessGap Pool

Shared hostel group-ordering rooms. Friends on different phones join one room with a code, pick items from several restaurants, and the host places one pooled order. Delivery and platform fees are split in proportion to each person's food amount, and every bill shows what that student saved versus ordering alone.

No dependencies. Needs Node 18 or newer.

## Run locally
    node server.js
Open http://localhost:3000 (other devices on your Wi-Fi: http://YOUR-LAPTOP-IP:3000).

## Deploy free on Render
1. Create a GitHub repo and upload everything in this folder (server.js, package.json, render.yaml, public/).
2. On render.com: New > Web Service > connect the repo.
3. Runtime: Node. Build command: leave blank (or `echo ok`). Start command: `node server.js`. Instance type: Free.
   (Or choose New > Blueprint and Render will read render.yaml.)
4. Open the URL Render gives you and submit it to Swiggy.

## Things to know
- Free Render services sleep after about 15 minutes without visitors. The first visit afterwards can take up to a minute. Open your link yourself just before judges are likely to look, or ping /healthz every 10 minutes with a free uptime monitor.
- Rooms live in server memory. A restart or redeploy clears them, and rooms older than 24 hours are removed. This is fine for a demo.
- The "Try a ready-made demo room" button gives a judge a working room with three friends in one click.
- Fee assumptions (change in public/index.html, the FEES line): delivery 40, platform fee 7, extra restaurant 15, extra doorstep drop 8.
- The 12-item menu ids must match the list in server.js (IDS) if you edit the menu.
