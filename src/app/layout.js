import { Funnel_Display, Funnel_Sans, Poppins } from "next/font/google";
import "./globals.css";
import "./layout.styles.css";
import "./marker.css"; // the "Marker" theme: colours + slide-up sheets
import "./fold.css"; // fold phones: the very narrow outer screen, the open inner one
import Script from "next/script";
import { StoreProvider } from "@/context/StoreContext";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import { ToastProvider } from "@/context/ToastContext";
import RegisterSW from "@/components/RegisterSW";
// import SplashScreen from "@/components/UI/SplashScreen"; // splash paused
import GlobalHaptics from "@/components/UI/GlobalHaptics";
import ClickFeedback from "@/components/UI/ClickFeedback";
import ArrowSlide from "@/components/UI/ArrowSlide";
import CodResume from "@/components/UI/CodResume";
import ImageShimmer from "@/components/ImageShimmer";
import PhonePasteFix from "@/components/PhonePasteFix";
import ShareSheetHost from "@/components/UI/ShareSheet";
import AppInstallSheet from "@/components/AppInstall";
import { PwaPushAsk } from "@/components/UI/PushPrompt";
import OfferPricing from "@/components/OfferPricing";
import GiftOfferPrompt from "@/components/GiftOfferPrompt";
import { Suspense } from "react";
import { IconSprite } from "@/components/UI/Ico";
import RainEffect from "@/components/UI/RainEffect";
import { PLProvider } from "@/context/PLContext";

/* "Marker" theme fonts, for every page. Declared only here: a second declaration
   makes the browser download the same files twice. */
const markerDisplay = Funnel_Display({
  subsets: ["latin", "latin-ext"], // latin-ext carries the ₹ sign
  weight: ["500", "600", "700", "800"],
  variable: "--lab-display",
  display: "swap",
});
const markerSans = Funnel_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--lab-sans",
  display: "swap",
});

/* Font */
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"], // self-hosted; the old Google Fonts @import is gone
  variable: "--font-poppins",
  display: "swap", // Critical - prevents FOIT
  preload: false, // the store now reads in Funnel; six Poppins files up front only slowed the first load
  fallback: ["system-ui", "Arial", "sans-serif"],
});

// Paths that are admin-only, analytics, pixels, and indexing all disabled here
const ADMIN_PATHS = ["/manage-orders"];

/* SEO Metadata - Essential Only */
export const metadata = {
  // Served host is thebookx.in (www.thebookx.in 301-redirects to it), so the
  // canonical/OG host must match it to avoid canonicals pointing at a redirect.
  metadataBase: new URL("https://thebookx.in"),

  title: {
    default:
      "Buy Books Online in India at Low Prices from ₹1 | TheBookX",
    template: "%s | TheBookX",
  },

  description:
    "Buy books online in India from ₹1 at TheBookX. Shop bestsellers, novels and self-help with free delivery above ₹249, Cash on Delivery and 7-day replacement.",

  keywords: [
    "buy books online",
    "online bookstore india",
    "cheap books online",
    "TheBookX",
    "books at ₹1",
    "novels online",
    "self help books",
    "best online bookstore",
  ],

  authors: [{ name: "TheBookX" }],
  creator: "TheBookX",
  publisher: "TheBookX",

  // Default to indexable, the page-level layout for /manage-orders overrides
  // this with its own robots: { index: false } metadata.
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
    },
  },

  alternates: {
    canonical: "/",
  },

  icons: {
    icon: "/favicon.ico",
    apple: "/icon-black-192.png",
  },

  openGraph: {
    title: "TheBookX | Books Starting at Just ₹1 | Free Shipping",
    description:
      "Shop 300+ books at the lowest prices, starting at just ₹1. Free delivery from ₹249 across India. Trusted by 50,000+ readers. Limited time ₹1 book sale!",
    url: "https://thebookx.in",
    siteName: "TheBookX",
    locale: "en_IN",
    type: "website",
    // Share image is provided by the dynamic app/opengraph-image.js route
    // (a real branded 1200×630 card), replacing the old favicon-as-OG bug.
  },

  twitter: {
    card: "summary_large_image",
    title: "TheBookX | Buy Books Online in India at the Lowest Prices",
    description: "Books starting at just ₹1. Free delivery from ₹249 across India.",
    // Twitter image provided by app/twitter-image.js
  },

  verification: {
    google: "u4Bz9-pLiBEDSAFF2DOuto-U0EuFlseOPGTp5fQPT3w",
  },
};

export default function RootLayout({ children }) {
  // Inline guard string, evaluated at the top of each analytics script
  // so admin paths skip tracking entirely. Kept as a small string so it
  // can be reused in every <Script> block without duplication.
  const ADMIN_GUARD = `
    (function() {
      var p = window.location.pathname || "";
      var admin = ${JSON.stringify(ADMIN_PATHS)};
      for (var i = 0; i < admin.length; i++) {
        if (p === admin[i] || p.indexOf(admin[i] + "/") === 0) return true;
      }
      return false;
    })()
  `;

  return (
    <html lang="en">
      <head>
        {/* Launch splash shows once per device: hide it before paint on repeat visits. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('tbx_splash_seen')==='1'){var s=document.createElement('style');s.id='tbx-splash-off';s.textContent='.splash{display:none!important}';document.head.appendChild(s)}}catch(e){}",
          }}
        />
        <link
          rel="manifest"
          href={process.env.SITE_ROLE === "admin" ? "/admin-manifest.json" : "/manifest.json"}
        />
        <meta name="application-name" content="TheBookX" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="TheBookX" />

        {/* Organization + WebSite structured data (brand entity for SEO) */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": "https://thebookx.in/#organization",
                  name: "TheBookX",
                  alternateName: "TheBookX — Online Bookstore India",
                  url: "https://thebookx.in",
                  logo: {
                    "@type": "ImageObject",
                    url: "https://thebookx.in/intro-image.jpeg",
                  },
                  description:
                    "TheBookX is India's trusted online bookstore offering bestselling books at the lowest prices, starting at ₹1, with free delivery from ₹249 and Cash on Delivery.",
                  contactPoint: {
                    "@type": "ContactPoint",
                    contactType: "customer support",
                    telephone: "+91-7710892108",
                    areaServed: "IN",
                    availableLanguage: ["English", "Hindi"],
                  },
                },
                {
                  "@type": "WebSite",
                  "@id": "https://thebookx.in/#website",
                  url: "https://thebookx.in",
                  name: "TheBookX",
                  publisher: { "@id": "https://thebookx.in/#organization" },
                  inLanguage: "en-IN",
                  potentialAction: {
                    "@type": "SearchAction",
                    target: {
                      "@type": "EntryPoint",
                      urlTemplate:
                        "https://thebookx.in/books?q={search_term_string}",
                    },
                    "query-input": "required name=search_term_string",
                  },
                },
              ],
            }),
          }}
        />

        {/* Analytics libraries download after the page is usable: on the first
            tap / scroll / key, or 3.5 s after load. Events fired before that
            are queued by the gtag / fbq stubs, so nothing is lost. */}
        <Script id="tbx-later" strategy="afterInteractive">
          {`
            (function () {
              var q = [], done = false;
              function run() {
                if (done) return; done = true;
                ["pointerdown","keydown","scroll","touchstart"].forEach(function (ev) { removeEventListener(ev, run, true); });
                q.forEach(function (f) { try { f(); } catch (e) {} });
                q = null;
              }
              window.__tbxLater = function (f) { done ? f() : q.push(f); };
              ["pointerdown","keydown","scroll","touchstart"].forEach(function (ev) { addEventListener(ev, run, { capture: true, passive: true, once: true }); });
              function arm() { setTimeout(run, 3500); }
              document.readyState === "complete" ? arm() : addEventListener("load", arm, { once: true });
            })();
          `}
        </Script>

        {/* Google Analytics, skipped on admin paths.
            gtag stub is defined synchronously so events fired before the
            library finishes loading are queued into dataLayer (not dropped). */}
        <Script id="ga-init" strategy="afterInteractive">
          {`
            var GA_PROD_HOSTS = ["thebookx.in", "www.thebookx.in"];
            var GA_IS_PROD = GA_PROD_HOSTS.indexOf(window.location.hostname)!== -1;
            if (!${ADMIN_GUARD} && GA_IS_PROD) {
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              // Landing page view is sent here; later in-app navigations are
              // sent by GA's enhanced measurement (browser history changes).
              gtag('config', 'G-VZX7GSTR9Z');
              // Load GA on the first tap/scroll, or as soon as the browser is
              // idle after load (max ~1.2 s), so short visits are counted too.
              (function () {
                var loaded = false;
                function loadGa() {
                  if (loaded) return; loaded = true;
                  var s = document.createElement('script');
                  s.async = true;
                  s.src = 'https://www.googletagmanager.com/gtag/js?id=G-VZX7GSTR9Z';
                  document.head.appendChild(s);
                }
                (window.__tbxLater || function (f) { f(); })(loadGa);
                function idle() {
                  (window.requestIdleCallback || function (f) { setTimeout(f, 300); })(loadGa, { timeout: 1200 });
                }
                document.readyState === 'complete' ? idle() : addEventListener('load', idle, { once: true });
              })();
            }
          `}
        </Script>

        {/* Meta Pixel Code, skipped on admin paths */}
        <Script id="meta-pixel" strategy="afterInteractive">
          {`
            if (!${ADMIN_GUARD}) {
!function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];(window.__tbxLater||function(f){f()})(function(){t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)})}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', '1050460933362185');
              fbq('track', 'PageView');
            }
          `}
        </Script>
        <noscript>
          <img
            height="1"
            width="1"
            style={{ display: "none" }}
            src="https://www.facebook.com/tr?id=1050460933362185&ev=PageView&noscript=1"
            alt="Meta Pixel"
          />
        </noscript>
      </head>
      <body
        className={`${poppins.variable} ${markerDisplay.variable} ${markerSans.variable}`}
        style={{ width: "100%", margin: "0 auto" }}
      >
        <IconSprite />
        <ToastProvider>
          <StoreProvider>
            <PLProvider>
              {/* Launch splash paused for now — re-add <SplashScreen /> to bring it back. */}
              <RegisterSW />
              <GlobalHaptics />
              {/* Tap feedback: top bar on navigation + spinner on busy buttons */}
              <Suspense fallback={null}>
                <ClickFeedback />
                <ArrowSlide />
          <ImageShimmer />
              </Suspense>
              {/* Pasted phone numbers (+91 / 0 / spaces) → clean 10 digits, in every number box */}
              <PhonePasteFix />
              <ShareSheetHost />
              <AppInstallSheet />
              {/* Installed app (store only): ask for order alerts. */}
              {process.env.SITE_ROLE !== "admin" && <PwaPushAsk />}
              {/* First visit (home / book page): free delivery + bookmarks gift */}
              {process.env.SITE_ROLE !== "admin" && <GiftOfferPrompt />}
              {/* A COD request waiting for our yes / no */}
              {process.env.SITE_ROLE !== "admin" && <CodResume />}
              <AnalyticsTracker />
              {/* Monsoon rain effect — temporarily disabled. Re-enable by
                  uncommenting the line below. */}
              {/* <RainEffect /> */}
              <div className="app-shell">
                <OfferPricing>{children}</OfferPricing>
              </div>
            </PLProvider>
          </StoreProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
