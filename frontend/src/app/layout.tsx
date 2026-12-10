import type { Metadata } from "next";
import { ThemeProvider } from "@/features/theme/ThemeProvider";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import "./globals.css";

export const metadata: Metadata = {
  title: "Renon Team Dashboard",
  description: "Team task and goal dashboard",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try { const root = document.documentElement; if (localStorage.getItem("renon-sidebar-collapsed") === "true") root.dataset.sidebarCollapsed = "true"; let theme = localStorage.getItem("renon-theme"); if (theme !== "light" && theme !== "dark" && theme !== "system") theme = "system"; const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches); root.classList.toggle("dark", dark); root.style.colorScheme = dark ? "dark" : "light"; } catch {}`,
          }}
        />
      </head>
      <body>
        <ThemeProvider>
          <ThemeToggle />
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
