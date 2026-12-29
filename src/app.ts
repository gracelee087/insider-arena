import { Hono } from "hono";

export const app = new Hono();

app.get("/healthz", (c) => c.json({ ok: true }));

app.get("/", (c) =>
  c.text("citation-support-checker: skeleton only. The pipeline is not implemented yet."),
);
