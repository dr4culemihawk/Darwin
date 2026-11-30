import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Newsreader } from "next/font/google";
import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});
const serif = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-serif",
  display: "swap",
});

const TITLE = "Darwin: trading strategies bred by evolution, tested on unseen data";
const DESC =
  "Claude writes candidate strategies from CoinMarketCap data, a strict backtester scores them, and a genetic algorithm breeds the survivors. The winner is then tested on months it never saw.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  metadataBase: new URL("https://darwin-foundry.vercel.app"),
  applicationName: "Darwin",
  keywords: ["CoinMarketCap", "trading strategy", "genetic algorithm", "backtest", "AI agent", "MCP", "BNB Chain"],
  openGraph: { title: TITLE, description: DESC, type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png" },
    ],
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#16181D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        {/*
          Scroll reveals only ever hide content when JS is actually running: the
          CSS gates on [data-js]. Without this, a crawler, a failed bundle or a
          text browser would get a blank page instead of a readable one.
        */}
        <script
          dangerouslySetInnerHTML={{ __html: "document.documentElement.setAttribute('data-js','')" }}
        />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
