import type { Metadata } from "next";
import { Lilita_One, Fredoka, JetBrains_Mono, Barlow_Condensed, Anton } from "next/font/google";
import "./globals.css";

const lilitaOne = Lilita_One({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-game",
});

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-sans",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: "900",
  style: "italic",
  variable: "--font-ribbon",
});

const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-headline",
});

export const metadata: Metadata = {
  title: "Treasure Hunt 8086 — Adventure Maze & Vault Game",
  description:
    "2D Adventure Treasure Hunt 8086 Assembly game with wooden & stone game UI, live 8086 CPU register/flag inspector, virtual Port 199 LED, Fog-of-War Torch, LIFO Undo, Patrolling Guard, Portals, 100 mode-specific logic-gate cipher locks, and a mixed-base / 8086-trace Guardian Vault.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${lilitaOne.variable} ${fredoka.variable} ${jetbrains.variable} ${barlowCondensed.variable} ${anton.variable}`}
    >
      <body className="min-h-screen bg-[#331E14] text-[#FFF8E7] antialiased selection:bg-[#FFB81C]/40 selection:text-[#3A1905]">
        {children}
      </body>
    </html>
  );
}
