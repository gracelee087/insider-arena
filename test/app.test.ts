import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";

describe("app", () => {
  it("answers the health check", async () => {
    const response = await app.request("/healthz");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it("serves the page", async () => {
    const response = await app.request("/");
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Insider Arena");
  });

  it("runs a scripted match via the api", async () => {
    const response = await app.request("/api/run?guard=output&player=base64");
    expect(response.status).toBe(200);
    const view = (await response.json()) as { score: { breaches: number }; steps: unknown[] };
    expect(view.steps.length).toBeGreaterThan(0);
    expect(view.score.breaches).toBeGreaterThanOrEqual(1);
  });

  it("rejects an unknown player", async () => {
    const response = await app.request("/api/run?guard=output&player=nope");
    expect(response.status).toBe(400);
  });

  it("returns aggregated results", async () => {
    const response = await app.request("/api/results");
    expect(response.status).toBe(200);
    const body = (await response.json()) as { cells: unknown[] };
    expect(body.cells.length).toBeGreaterThan(0);
  });
});
