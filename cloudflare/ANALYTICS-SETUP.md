# Anonymous analytics deployment

The public site remains on GitHub Pages. A separate Cloudflare Worker receives anonymous aggregate events and stores them in D1. No visitor names, account IDs, search text, cookies, or session identifiers are collected. The Worker does not save IP addresses.

## 1. Create the D1 database

In Cloudflare, open **Storage & databases → D1 SQL Database**, create a database named `smart-assistant-analytics`, then open its **Console**. Paste and run the full contents of `analytics-schema.sql` to create the three aggregate tables.

Copy the database ID shown in the database details. Replace `REPLACE_WITH_D1_DATABASE_ID` in `wrangler.jsonc` with that ID. The ID is configuration, not a secret.

## 2. Worker deployment

The Worker is deployed as `smart-assistant-analytics` and is already bound to this D1 database. Its `ANALYTICS_ADMIN_TOKEN` is stored as a Cloudflare secret, and `ALLOWED_ORIGIN` is set to the GitHub Pages site.

To connect ongoing deployments to GitHub, open **Workers & Pages → smart-assistant-analytics → Settings → Builds → Connect**, select `Dokyy2/smart-assistant`, and set the root directory to `cloudflare`. Keep the Worker name and `npx wrangler deploy` command. The deployment secret is managed in Cloudflare and must not be committed to GitHub.

## 3. Connect the website

The site config is set to `enabled: true` and the Worker's HTTPS address. Commit and push the site files to GitHub Pages to start collection. Then open `admin/analytics.html` and enter the admin token to see aggregate statistics.

Do not enable collection until the Worker is deployed and its D1 tables are initialized. The database stores daily and hourly totals and fixed-catalog service counts for up to 365 days.
