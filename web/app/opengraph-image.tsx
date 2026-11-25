import { ImageResponse } from "next/og";
import { data } from "@/lib/data";

export const runtime = "edge";
export const alt = "Darwin: trading strategies bred by evolution, tested on months they never saw";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  const h = data.history;
  const fmax = Math.max(...h.map((g) => g.best_fitness)) * 1.08 || 1;
  const W = 410;
  const H = 300;
  const pts = h.map((g, i) => `${((W * i) / Math.max(1, h.length - 1)).toFixed(1)},${(H - (H * Math.max(0, g.best_fitness)) / fmax).toFixed(1)}`);
  const means = h.map((g, i) => ({
    x: (W * i) / Math.max(1, h.length - 1),
    y: H - (H * Math.max(0.01, g.mean_fitness)) / fmax,
  }));
  const last = pts[pts.length - 1].split(",").map(Number);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: "72px",
          background: "#16181D",
          color: "#ECE8E1",
          fontFamily: "serif",
          gap: 56,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 560 }}>
          <div style={{ fontSize: 34, letterSpacing: -0.5 }}>Darwin</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ fontSize: 64, lineHeight: 1.05, letterSpacing: -1.5 }}>
              It doesn&apos;t prompt a strategy. It breeds one.
            </div>
            <div style={{ fontSize: 26, color: "#8C93A0", fontFamily: "sans-serif", lineHeight: 1.4 }}>
              Evolved on live CoinMarketCap data, then tested on months it never saw.
            </div>
          </div>
          <div style={{ fontSize: 20, color: "#8C93A0", fontFamily: "sans-serif" }}>Build with CMC, Round 2</div>
        </div>

        <div style={{ display: "flex", alignItems: "center" }}>
          <svg width={W + 20} height={H + 20} viewBox={`-10 -10 ${W + 20} ${H + 20}`}>
            {means.map((m, i) => (
              <circle key={i} cx={m.x} cy={m.y} r={6} fill="#8C93A0" fillOpacity={0.5} />
            ))}
            <polyline points={pts.join(" ")} fill="none" stroke="#F0B90B" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={last[0]} cy={last[1]} r={11} fill="#F0B90B" />
          </svg>
        </div>
      </div>
    ),
    { ...size },
  );
}
