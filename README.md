# Ambra Ristorante

The restaurant, menu, prices, seating and availability times are examples. The restaurant is a modeled space in Three.js, with a generated lake panorama and sample dish photos. Walk using WASD, turn using left and right, or drag the view and tap the floor. Touch devices have a movement pad. The four area shortcuts move smoothly with WebGL and jump to the view in reduced motion or software mode.

## Run locally

Use Node 22.13 or later and npm. From this folder run the following commands in order. Apply the SQL file only once per local database.

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_high_sabra.sql
npm run dev
```

Open the local address printed in your terminal. Development uses a single simulated manager identity on the local database. Keep the dev server private. The production build requires the hosting platform's authenticated identity. This is a server-backed project. Opening a file directly or uploading only the static assets will not run the application.

## First use and deployment

On the private hosted site, use **Admin** then **Link my account** before inviting anyone or changing visibility. The first signed-in account that completes setup becomes the manager. Local setup has no effect on the hosted database.

**Admin** lets you add, change or remove dishes, upload photos and view incoming table requests. Changes appear on the guest menu immediately in the same session and on a five-second polling interval in other visible tabs. Dish photos are two-dimensional. Prices are whole rupees. Requests use India time. They do not check capacity or send confirmations. Staff must contact guests to confirm bookings. Only use real guest details after configuring your own privacy and retention practices.

This edition uses Sites with Vinext, Cloudflare D1 (DB), R2 (BUCKET) and trusted Sites identity headers. Porting to another host requires equivalent storage and authentication. Never trust client-supplied identity headers. The ZIP includes the schema and sample menu, excluding live data, uploaded photos and account credentials.

## Source map

- app/tour.js builds the 3D room and controls movement.
- app/software.js renders the same scene without WebGL.
- app/three.js is the bundled Three.js 0.169.0 module.
- app/page.tsx and app/globals.css define the interface.
- app/menu.ts contains initial dishes. The API overlays database changes.
- app/api/house/route.ts handles reservations, manager permissions, photos and menu updates.
- db/schema.ts and drizzle contain the database structure.
- public contains image assets, local fonts and third-party licenses.
