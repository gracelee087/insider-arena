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
    const html = await response.text();
    expect(html).toContain("Insider Arena");
    for (const id of ["match", "placement", "judges", "team", "public", "method"]) {
      expect(html, id).toContain(`<section class="block" id="${id}">`);
    }
  });

  it("serves page scripts that parse", async () => {
    const html = await (await app.request("/")).text();
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
    expect(scripts).toHaveLength(2);
    for (const source of scripts) expect(() => new Function(source)).not.toThrow();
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
    const body = (await response.json()) as { cells: unknown[]; placement: { guards: unknown[]; byReshaping: unknown[] } };
    expect(body.cells.length).toBeGreaterThan(0);
    expect(body.placement.guards).toHaveLength(3);
    expect(body.placement.byReshaping).toHaveLength(5);
  });

  it("returns the saved model results without calling a model", async () => {
    const response = await app.request("/api/model-results");
    expect(response.status).toBe(200);
    const body = (await response.json()) as { calibration: { rows: unknown[] } | null; carrier: unknown; team: unknown };
    expect(body).toHaveProperty("calibration");
    expect(body).toHaveProperty("carrier");
    expect(body).toHaveProperty("team");
  });
});
