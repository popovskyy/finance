import { NextResponse, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/auth";
import { handle } from "@/lib/http";
import { getPortfolio, getPortfolioHistory } from "@/lib/portfolio-service";

const MIN_KEY_LENGTH = 32;
const MAX_MOVERS = 12;

const round = (value: number) => Math.round(value * 100) / 100;
const roundPct = (value: number | null) => (value === null ? null : round(value));

/**
 * Read-only summary for the phone widget. The proxy lets this route through, so
 * it checks its own key: WIDGET_KEY, separate from APP_PASSWORD. With the key
 * unset the route stays closed.
 */
export const GET = handle(async (request: NextRequest) => {
  const key = process.env.WIDGET_KEY ?? "";
  const given = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (key.length < MIN_KEY_LENGTH || !safeEqual(given, key)) {
    return NextResponse.json({ error: "unauthorized", code: "unauthorized" }, { status: 401 });
  }

  const [portfolio, history] = await Promise.all([getPortfolio(), getPortfolioHistory("1M")]);

  const movers = portfolio.holdings
    .filter((h) => !h.marketClosed && h.pnl["1D"].abs !== 0)
    .sort((a, b) => Math.abs(b.pnl["1D"].abs) - Math.abs(a.pnl["1D"].abs))
    .slice(0, MAX_MOVERS)
    .map((h) => ({ symbol: h.symbol, abs: round(h.pnl["1D"].abs), pct: roundPct(h.pnl["1D"].pct) }));

  return NextResponse.json(
    {
      asOf: portfolio.asOf,
      currency: portfolio.baseCurrency,
      netWorth: round(portfolio.netWorth),
      day: { abs: round(portfolio.pnl["1D"].abs), pct: roundPct(portfolio.pnl["1D"].pct) },
      history: history.map((p) => ({ date: p.date, value: round(p.value) })),
      movers,
      stale: portfolio.stale,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
