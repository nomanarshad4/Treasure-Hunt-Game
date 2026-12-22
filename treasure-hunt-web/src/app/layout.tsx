import type { Metadata } from "next";
import { Press_Start_2P, JetBrains_Mono, Inter } from "next/font/google";
import "./globals.css";

const pressStart = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-arcade",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Treasure Hunt 8086 — Interactive Assembly Arcade Game",
  description:
    "Retro 8086 Assembly Treasure Hunt arcade game with live CPU register/flag inspector, virtual Port 199 LED display, Fog-of-War Torch, LIFO Undo, Patrolling Guard, Portals, and Bitwise Vault Locks.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${pressStart.variable} ${jetbrains.variable} ${inter.variable} dark`}
    >
      <body className="min-h-screen bg-[#070914] text-slate-100 antialiased selection:bg-amber-400/30 selection:text-amber-200">
        {children}
      </body>
    </html>
  );
}
