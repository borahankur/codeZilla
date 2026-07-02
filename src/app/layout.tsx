import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import ConvexClientProvider from "@/components/providers/ConvexClientProvider";
import Footer from "@/components/Footer";
import { Toaster } from "react-hot-toast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "codeZilla",
    template: "%s | codeZilla",
  },
  description: "A fast, browser-based code editor. Write, run, and share code snippets in 10+ languages — no setup required.",
  keywords: ["code editor", "online compiler", "code snippets", "programming", "javascript", "python", "cpp"],
  authors: [{ name: "codeZilla" }],
  openGraph: {
    type: "website",
    siteName: "codeZilla",
    title: "codeZilla — Online Code Editor",
    description: "Write, run, and share code snippets in 10+ languages directly in your browser.",
  },
  twitter: {
    card: "summary_large_image",
    title: "codeZilla — Online Code Editor",
    description: "Write, run, and share code snippets in 10+ languages directly in your browser.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body
          className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-gradient-to-b from-gray-950 to-gray-900 text-gray-100 flex flex-col`}
        >
          <ConvexClientProvider>
            {children}
          </ConvexClientProvider>

          <Footer />
          <Toaster />

        </body>
      </html>
    </ClerkProvider>
  );
}
