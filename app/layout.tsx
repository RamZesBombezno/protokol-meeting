import type { Metadata } from "next";
import "@fontsource-variable/golos-text";
import "@fontsource-variable/literata";
import "./globals.css";

export const metadata: Metadata = {
  title: "Протокол — итоги встречи",
  description:
    "Разберите расшифровку встречи. Проверьте решения, поручения и сроки по исходным репликам.",
  icons: { icon: "/favicon.svg" },
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
