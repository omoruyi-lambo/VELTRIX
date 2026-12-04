import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata = {
  title: "VELTRIX — Banking, made more intelligent.",
  description:
    "Manage your money, grow your wealth and invest with confidence — all in one powerful platform.",
  keywords: "digital banking, international banking, investments, money transfers, VELTRIX",
  openGraph: {
    title: "VELTRIX — Banking, made more intelligent.",
    description:
      "Manage your money, grow your wealth and invest with confidence — all in one powerful platform.",
    type: "website",
  },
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
      </head>
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
