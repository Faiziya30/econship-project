# TradeTrust deployment guide

TradeTrust is a two-part deployment: the Express API and Angular static application. MongoDB Atlas is the recommended managed database. Keep API and browser URLs on HTTPS in production; never expose database credentials, JWT secrets, or admin passwords to the frontend.

## 1. Create a MongoDB Atlas database

1. Create a MongoDB project, cluster, database user with a unique strong password, and a database named `tradetrust`.
2. Add the API host's outbound IP addresses to Atlas Network Access. If your host cannot provide stable addresses, `0.0.0.0/0` is a broader fallback; use TLS, a dedicated least-privilege database user, and rotate its password regularly.
3. Copy the `mongodb+srv://...` connection string. URL-encode special characters in the database password and set the database path to `/tradetrust`.
4. Use a separate Atlas database/cluster for development, preview, and production. Do not enable demo reset endpoints against production data.

## 2. Deploy the API to Render

The API package lives in `server/`; create a Render Web Service from that directory (or set the service root directory to `server`). The existing `server/render.yaml` is a starting point.

- Runtime: Node 22
- Build command: `npm ci`
- Start command: `npm start`
- Health check path: `/api/health`
- Configure these service environment variables in Render's dashboard:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGO_URI` | Atlas connection string (secret) |
| `JWT_SECRET` | New random secret, at least 32 characters (secret) |
| `CLIENT_URLS` | Comma-separated exact deployed frontend origins, e.g. `https://tradetrust.example,https://tradetrust.vercel.app` |
| `DEMO_MODE` | `false` |
| `GEMINI_API_KEY` | Optional secret, only if using Gemini |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Optional; set briefly when provisioning or rotating an admin, then remove if not needed |

Let Render assign `PORT`; the server honors it. After creating the service, run the one-time setup from the server shell/console: `npm run seed` (include the admin variables if an admin is being provisioned), then `npm run migrate:order-references` if upgrading a database with legacy orders. Review the migration output and take a backup first. The seed contains public demo identities; use it only in an isolated demo database, and do not copy its sample accounts into a public production system.

## 3. Deploy the Angular app to Netlify or Vercel

Set the site root/base directory to `client`, install with `npm ci`, build with `npm run build`, and publish `dist/client/browser`. Add build environment variables:

| Variable | Value |
| --- | --- |
| `TRADETRUST_API_URL` | Full API base URL ending in `/api`, e.g. `https://tradetrust-api.onrender.com/api` |
| `TRADETRUST_SOCKET_URL` | API origin without `/api`, e.g. `https://tradetrust-api.onrender.com` |

`prebuild` writes these public runtime values to `public/runtime-config.js`; they are not secrets. Redeploy after changing them. Add the site's exact origin to the API's `CLIENT_URLS`. The repository includes Netlify and Vercel SPA rewrites so Angular deep links resolve to `index.html`.

If a platform requires its repository root to remain at the project root, set the build command to `npm ci --prefix client && npm run build --prefix client` and publish `client/dist/client/browser`.

## 4. Docker Compose (local/demo deployment)

From the repository root, set a private `JWT_SECRET` in the shell or an untracked root `.env` file. Never use the example fallback on an internet-facing deployment.

```powershell
$env:JWT_SECRET = 'replace-with-a-private-random-secret-at-least-32-characters'
docker compose up --build -d
docker compose exec server npm run seed
```

Open `http://localhost:4200`; the Angular container is served by Nginx and the API by `http://localhost:5000`. The client image's build arguments support `TRADETRUST_API_URL` and `TRADETRUST_SOCKET_URL`; Compose defaults point at the local API. Persistent MongoDB data is stored in the `tradetrust-mongo` volume. To stop the stack use `docker compose down`; add `-v` only when intentionally deleting the database volume.

Set `DEMO_MODE=true` only for an isolated demonstration environment. The Compose default is false. The demo reset API is destructive to demo marketplace data.

## 5. Verify deployment

- `GET https://<api-host>/api/health` reports API and MongoDB connectivity.
- `GET https://<api-host>/api/openapi.json` serves the API contract; `/api/docs` hosts the docs UI.
- Load the frontend over HTTPS, sign up a throwaway customer, add an item, and check out. Verify browser network requests use the production API and that Socket.IO connects to the configured origin.
- Check Render logs for startup/environment validation, and Atlas metrics for connection limits and slow queries.
