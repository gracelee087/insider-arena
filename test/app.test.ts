import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";

describe("app", () => {
  it("answers the health check", async () => {
    const response = await app.request("/healthz");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });
});
