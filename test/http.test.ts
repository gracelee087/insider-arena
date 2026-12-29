import { describe, expect, it, vi } from "vitest";
import { backoffMs, createHttpClient, HttpStatusError } from "../src/tools/http.js";
import { createLimiter } from "../src/tools/rateLimiter.js";

const limiter = createLimiter({ minIntervalMs: 0, maxConcurrent: 4 });
const url = "https://api.example.org/works/1";

function client(responses: Array<Response | Error>) {
  const fetchImpl = vi.fn(async () => {
    const next = responses.shift();
    if (next === undefined) throw new Error("no more responses");
    if (next instanceof Error) throw next;
    return next;
  });
  const sleep = vi.fn(async () => {});
  const http = createHttpClient({ limiter, fetchImpl: fetchImpl as typeof fetch, sleep });
  return { http, fetchImpl, sleep };
}

describe("backoffMs", () => {
  it("honours Retry-After in seconds", () => {
    expect(backoffMs(0, "3")).toBe(3000);
  });

  it("caps a long Retry-After", () => {
    expect(backoffMs(0, "600")).toBe(30_000);
  });

  it("falls back to exponential backoff", () => {
    expect(backoffMs(0, null)).toBe(500);
    expect(backoffMs(2, "not-a-number")).toBe(2000);
  });
});

describe("createHttpClient", () => {
  it("retries a 429 and waits as told", async () => {
    const { http, fetchImpl, sleep } = client([
      new Response("", { status: 429, headers: { "retry-after": "2" } }),
      new Response("{}", { status: 200 }),
    ]);
    const response = await http.get(url);
    expect(response.status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it("returns a 404 without retrying", async () => {
    const { http, fetchImpl } = client([new Response("", { status: 404 })]);
    expect((await http.get(url)).status).toBe(404);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("throws once the retries are used up", async () => {
    const { http, fetchImpl } = client([
      new Response("", { status: 503 }),
      new Response("", { status: 503 }),
      new Response("", { status: 503 }),
    ]);
    await expect(http.get(url)).rejects.toBeInstanceOf(HttpStatusError);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("retries a network failure", async () => {
    const { http, fetchImpl } = client([
      new TypeError("fetch failed"),
      new Response("{}", { status: 200 }),
    ]);
    expect((await http.get(url)).status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
