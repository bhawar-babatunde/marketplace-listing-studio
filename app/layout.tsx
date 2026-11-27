import type { Metadata } from "next";
import "./globals.css";
import { AppShellProvider } from "@/components/layout/app-shell-context";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { Sidebar } from "@/components/layout/sidebar";
import { TopBar } from "@/components/layout/topbar";
import { SearchModal } from "@/components/layout/search-modal";

export const metadata: Metadata = {
  title: "Listing Studio",
  description: "Local Amazon Listing Studio powered by Gemini API",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('listing_studio_theme') || 'light';
                  document.documentElement.setAttribute('data-theme', theme);
                  if (theme === 'night') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="bg-background text-foreground antialiased min-h-screen selection:bg-primary/20 selection:text-primary transition-colors duration-200">
        <ThemeProvider>
          <AppShellProvider>
            <div className="flex min-h-screen bg-background">
              {/* Left Sidebar */}
              <Sidebar />

              {/* Main Area */}
              <div className="flex-1 flex flex-col min-w-0">
                <TopBar />
                <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
                  {children}
                </main>
              </div>
            </div>
            {/* Global Search Palette */}
            <SearchModal />
          </AppShellProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
