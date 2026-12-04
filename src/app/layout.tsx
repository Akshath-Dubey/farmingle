import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import { CartProvider } from "@/components/CartProvider";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

const body = Inter({ variable: "--font-sans-body", subsets: ["latin"] });
const display = Fraunces({ variable: "--font-display-face", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Farmingle: fresh from the farm", template: "%s · Farmingle" },
  description: "Order fresh groceries directly from local farmers. No middlemen, fairer prices.",
};

// Every page reads live data from the database.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${body.variable} ${display.variable} flex min-h-screen flex-col font-sans antialiased`}>
        <CartProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="mt-16 border-t border-soil-200 bg-white py-8 text-sm text-stone-500">
            <div className="container-page flex flex-col justify-between gap-2 sm:flex-row">
              <p>
                <span className="font-display font-semibold text-leaf-700">Farmingle</span>: farmer to consumer,
                no middlemen.
              </p>
              <p>Payments are cash on delivery. Built with Next.js and PostgreSQL.</p>
            </div>
          </footer>
        </CartProvider>
      </body>
    </html>
  );
}
