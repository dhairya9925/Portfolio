import type { Metadata } from "next";
import { Playfair_Display, DM_Mono, Space_Grotesk } from "next/font/google";
import "@/styles/globals.css";
import "@/styles/editorial.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Dhairya's Portfolio",
  description: "A portfolio site by Dhairya",
  authors: [{ name: "Dhairya" }],
  openGraph: {
    title: "Dhairya",
    description: "A portfolio site by Dhairya",
    type: "website",
    images: ["/icon.jpg"],
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function FrontendLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${dmMono.variable} ${spaceGrotesk.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}

