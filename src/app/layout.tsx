import type { Metadata } from "next";
import Script from "next/script";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import { siteConfig } from "@/config/site";
import { ThemeProvider } from "@/components/theme/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${siteConfig.brandName} | NCET Online Mock Examination Platform`,
    template: `%s | ${siteConfig.brandName}`,
  },
  description: siteConfig.description,
};

const themeInitScript = `(function(){try{var p=localStorage.getItem('ncet-theme')||'system';var lp=localStorage.getItem('ncet-light-palette')||'classic-navy';var dp=localStorage.getItem('ncet-dark-palette')||'graphite';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.dataset.lightPalette=lp;r.dataset.darkPalette=dp;if(d){r.classList.add('dark');}else{r.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Script id="theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
