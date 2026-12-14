import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata = {
  title: {
    default:  "SORELO — Banking, made more intelligent.",
    template: "%s | SORELO",
  },
  description:
    "Manage your money, grow your wealth and invest with confidence — all in one powerful platform.",
  keywords: "digital banking, international banking, investments, money transfers, SORELO",
  openGraph: {
    title:       "SORELO — Banking, made more intelligent.",
    description: "Manage your money, grow your wealth and invest with confidence — all in one powerful platform.",
    type:        "website",
    siteName:    "SORELO",
  },
  twitter: {
    card:        "summary_large_image",
    title:       "SORELO — Banking, made more intelligent.",
    description: "Manage your money, grow your wealth and invest with confidence — all in one powerful platform.",
  },
};

export const viewport = {
  themeColor: "#14283D",
  width:      "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full`}>
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#14283D" />
      </head>
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
