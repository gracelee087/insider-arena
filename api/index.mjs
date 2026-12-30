// Vercel serverless entry. The live site is model-free, so this function wraps
// the same Hono app the local server uses (src/app.ts, compiled to dist/app.js
// by `npm run build`) as a Node request listener. No secrets, no model calls.
import { getRequestListener } from "@hono/node-server";
import { app } from "../dist/app.js";

export default getRequestListener(app.fetch);
