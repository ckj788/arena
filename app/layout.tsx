import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/react";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";
import "./exhibition.css";
import "./catalogue.css";
import SubmissionAccessProvider from "./components/SubmissionAccess";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const outfit = Outfit({
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-display",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: "Indie Clash — Discover and Duel Indie Products",
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "technology",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: "Indie Clash — Discover and Duel Indie Products",
    description: SITE_DESCRIPTION,
    url: "/",
    siteName: SITE_NAME,
    locale: "en_US",
    images: [
      {
        url: "/og-image-v2.png",
        width: 1200,
        height: 630,
        alt: "Indie Clash product launch arena",
      }
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Indie Clash — Discover and Duel Indie Products",
    description: SITE_DESCRIPTION,
    images: ["/og-image-v2.png?v=5686c83c"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${outfit.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <SubmissionAccessProvider>{children}</SubmissionAccessProvider>
        <Analytics />
        {process.env.VERCEL_ENV === "production" && (
          <>
            <Script id="google-tag-manager-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
                function gtag() { window.dataLayer.push(arguments); }
                gtag('js', new Date());`}
            </Script>
            <Script
              src="https://www.googletagmanager.com/gtm.js?id=GTM-KCDC443X"
              strategy="afterInteractive"
            />
          </>
        )}
      </body>
    </html>
  );
}
