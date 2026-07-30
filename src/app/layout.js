import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuctionProvider } from "@/context/AuctionContext";
import TanstackProvider from "@/providers/tanstack-provider";
import Header from "@/components/Header";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Auction System - Premium Real-Time Auctions",
  description: "A premium real-time auction platform featuring auto-bidding, sniper protection, and billing commissions.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  const theme = localStorage.getItem('theme') || 
                                (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
                  document.documentElement.setAttribute('data-theme', theme);
                } catch (e) {}
              })()
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <TanstackProvider>
          <AuctionProvider>
            <Header />
            <main className="main-content">
              {children}
            </main>
            <footer className="footer">
              <div className="container">
                <p>&copy; {new Date().getFullYear()} Auction System Prototype. All rights reserved. Subject to a 10% buyer commission + 15% VAT on commission.</p>
              </div>
            </footer>
          </AuctionProvider>
        </TanstackProvider>
      </body>
    </html>
  );
}
