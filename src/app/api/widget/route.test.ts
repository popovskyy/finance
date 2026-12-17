import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const day = (abs: number) => ({ "1D": { abs, pct: abs / 10 } });

vi.mock("@/lib/portfolio-service", () => ({
  getPortfolio: async () => ({
    asOf: "2026-01-02T10:00:00.000Z",
    baseCurrency: "USD",
    netWorth: 1234.567,
    pnl: day(-5.555),
    holdings: [
      { symbol: "AAA", marketClosed: false, pnl: day(3) },
      { symbol: "BBB", marketClosed: false, pnl: day(-9) },
      { symbol: "CCC", marketClosed: true, pnl: day(50) },
    ],
    stale: false,
  }),
  getPortfolioHistory: async () => [{ date: "2026-01-01", value: 1000.004 }],
}));

const { GET } = await import("./route");

const KEY = "k".repeat(40);
const call = (token?: string) =>
  GET(new NextRequest("http://localhost/api/widget", { headers: token ? { authorization: `Bearer ${token}` } : {} }));

describe("GET /api/widget", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("stays closed without a configured key", async () => {
    vi.stubEnv("WIDGET_KEY", "");
    expect((await call()).status).toBe(401);
    expect((await call("")).status).toBe(401);
  });

  it("rejects a missing, short or wrong key", async () => {
    vi.stubEnv("WIDGET_KEY", KEY);
    expect((await call()).status).toBe(401);
    expect((await call("wrong")).status).toBe(401);
    vi.stubEnv("WIDGET_KEY", "short");
    expect((await call("short")).status).toBe(401);
  });

  it("returns the summary with the biggest movers first", async () => {
    vi.stubEnv("WIDGET_KEY", KEY);
    const response = await call(KEY);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.netWorth).toBe(1234.57);
    expect(body.movers.map((m: { symbol: string }) => m.symbol)).toEqual(["BBB", "AAA"]);
    expect(body.history).toEqual([{ date: "2026-01-01", value: 1000 }]);
  });
});
