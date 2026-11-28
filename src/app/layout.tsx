import type { Metadata } from "next";
import { Caveat, Geist_Mono, Nunito, Patrick_Hand } from "next/font/google";
import "./globals.css";

const ui = Nunito({ variable: "--font-ui", subsets: ["latin"] });
const code = Geist_Mono({ variable: "--font-code", subsets: ["latin"] });
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: ["600", "700"] });
const patrick = Patrick_Hand({ variable: "--font-patrick", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "SHIMI · Pedagogical Decision Engine",
  description: "De lo que ocurre en el aula a lo que debería ocurrir después. El docente decide; la IA propone.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${ui.variable} ${code.variable} ${caveat.variable} ${patrick.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
