import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { ShopSW } from "./ShopSW";
import { Splash } from "./Splash";
import { LangProvider } from "./i18n";
import "./shop.css";

export const metadata: Metadata = {
  title: "Carelink — اطلب من صيدليتك",
  description: "اطلب أدويتك ومستلزماتك من الصيدليات الشريكة وتوصيل إلى البيت",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Carelink", statusBarStyle: "default" },
  icons: { icon: "/icons/v2/icon-192.png", apple: "/icons/v2/apple-180.png" },
};

export const viewport: Viewport = {
  themeColor: "#93545F",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** Google Analytics for the customer shop only (owner, 10 Dec 2026). Set GA_MEASUREMENT_ID (G-…, GT-… or the GTM-… Google tag id) in Railway; nothing loads without it. */
const GA = (process.env.GA_MEASUREMENT_ID ?? "").trim();

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shop-ui min-h-[100dvh] bg-[#FBF6F3] text-[#3A3436]">
      {/^(G|GT|GTM)-[A-Z0-9]+$/.test(GA) && (
        <>
          <Script src={GA.startsWith("GTM-") ? `https://www.googletagmanager.com/gtm.js?id=${GA}` : `https://www.googletagmanager.com/gtag/js?id=${GA}`} strategy="afterInteractive" />
          <Script id="ga" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());${GA.startsWith("GTM-") ? "" : `gtag('config','${GA}',{anonymize_ip:true});`}addEventListener('error',function(e){gtag('event','exception',{description:String(e.message||'error').slice(0,150),fatal:false})});addEventListener('unhandledrejection',function(e){gtag('event','exception',{description:String((e.reason&&e.reason.message)||e.reason||'rejection').slice(0,150),fatal:false})});`}</Script>
        </>
      )}
      <LangProvider>
      <ShopSW />
      <Splash />
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col">{children}</div>
      </LangProvider>
    </div>
  );
}
