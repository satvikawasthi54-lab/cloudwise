import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "CloudWise — Service-Model & Cost Advisor | ABES Cloud Hackathon 2026",
  description:
    "Interactive cloud advisor recommending IaaS, PaaS, or SaaS and deployment models with 30-day cost breakdowns, elasticity simulation, break-even analysis, and mixed reserved/on-demand optimization.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col font-sans antialiased">
        <Navbar />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <p>
              <strong className="text-slate-700">CloudWise</strong> · Cloud
              Hackathon 2026 (Problem 2) · Fundamental Cloud Computing (25VA302)
            </p>
            <p>
              All prices come from the fictional ABES Cloud rate card. Costs are
              simulated; nothing is charged.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
