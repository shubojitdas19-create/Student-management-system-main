import type { Metadata } from "next";
import {
  DEFAULT_INSTITUTE_LOGO,
  DEFAULT_INSTITUTE_NAME,
} from "@/lib/brand-settings";
import "./globals.css";

export const metadata: Metadata = {
  title: `${DEFAULT_INSTITUTE_NAME} — Institute Management Portal`,
  description: `Student, admissions, attendance, fees and institute management portal for ${DEFAULT_INSTITUTE_NAME}.`,
  icons: {
    icon: DEFAULT_INSTITUTE_LOGO,
    apple: DEFAULT_INSTITUTE_LOGO,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
