/* Two deployments from this one repo:
   • store (default)    → thebookx.in on Netlify.
   • admin (SITE_ROLE=admin) → admin.thebookx.in on Vercel: only Manage Orders
     (+ the /api routes it calls). Every other page redirects to the store.
   Manage Orders changes often; splitting it means those pushes don't redeploy
   the storefront (see scripts/netlify-ignore-store.sh).
   The store always sends /manage-orders to the admin site (ADMIN_SITE_URL,
   default https://admin.thebookx.in in production builds; "off" disables). */
const SITE_ROLE = process.env.SITE_ROLE === "admin" ? "admin" : "store";
const ADMIN_SITE_URL =
  process.env.ADMIN_SITE_URL === "off"
    ? ""
    : (
        process.env.ADMIN_SITE_URL ||
        // Local dev keeps /manage-orders on localhost for testing.
        (process.env.NODE_ENV === "production" ? "https://admin.thebookx.in" : "")
      ).replace(/\/+$/, "");
const STORE_URL = (process.env.STORE_SITE_URL || "https://thebookx.in").replace(/\/+$/, "");

// tracking.thebookx.in is another domain on the same Vercel project: its
// root shows /track (rewrite below) and Manage Orders stays on admin.
const TRACK_HOST = process.env.TRACK_HOST || "tracking.thebookx.in";
const ADMIN_REDIRECTS = [
  {
    source: "/manage-orders/:path*",
    has: [{ type: "host", value: TRACK_HOST }],
    destination: "https://admin.thebookx.in/manage-orders/:path*",
    permanent: false,
  },
  {
    source: "/",
    missing: [{ type: "host", value: TRACK_HOST }],
    destination: "/manage-orders",
    permanent: false,
  },
  // Any page except Manage Orders, tracking, /go share links, API routes, Next
  // assets and static files (anything with a dot, e.g. /books/x.jpeg covers) →
  // same path on the store.
  {
    source: "/:path((?!manage-orders|track|go/|api/|_next/|.*\\.).+)",
    destination: `${STORE_URL}/:path`,
    permanent: false,
  },
];
const ADMIN_REWRITES = [{ source: "/", has: [{ type: "host", value: TRACK_HOST }], destination: "/track" }];

/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: false,

  async rewrites() {
    return SITE_ROLE === "admin" ? { beforeFiles: ADMIN_REWRITES } : [];
  },

  async redirects() {
    if (SITE_ROLE === "admin") return ADMIN_REDIRECTS;
    return [
      ...(ADMIN_SITE_URL
        ? [
            { source: "/manage-orders", destination: `${ADMIN_SITE_URL}/manage-orders`, permanent: false },
            { source: "/manage-orders/:path*", destination: `${ADMIN_SITE_URL}/manage-orders/:path*`, permanent: false },
          ]
        : []),
      // Box-set category URLs → the dedicated box sets page.
      { source: "/category/set", destination: "/book-sets", permanent: true },
      { source: "/books/we-are-there-for-other", destination: "/books/we-are-there-for-each-other", permanent: true },
      // Duplicate Wimpy Kid set (bk-717, hidden) → the Series Set.
      { source: "/books/diary-of-a-wimpy-kid-15-book-set", destination: "/books/diary-of-a-wimpy-kid-series-set", permanent: true },
      // Powerless Saga set went from 5 books to 4 (Fearful removed) → new URL.
      { source: "/books/the-powerless-saga-5-book-set-powerless-reckless-powerful-fearless-fearful", destination: "/books/the-powerless-saga-4-book-set-powerless-reckless-powerful-fearless", permanent: true },
      { source: "/category/boxset", destination: "/book-sets", permanent: true },
      // Retired Art of Clarity combo pages → the matching 2-book combo (or /combos).
      { source: "/combos/the-art-of-clarity-and-blue-ocean-strategy-combo", destination: "/combos/the-hard-thing-about-hard-things-and-blue-ocean-strategy-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-the-hard-thing-about-hard-things-combo", destination: "/combos/the-hard-thing-about-hard-things-and-blue-ocean-strategy-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-diary-of-a-ceo-combo", destination: "/combos/diary-of-a-ceo-and-the-almanack-of-naval-ravikant-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-the-almanack-of-naval-ravikant-combo", destination: "/combos/diary-of-a-ceo-and-the-almanack-of-naval-ravikant-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-do-epic-shit-combo", destination: "/combos/do-epic-shit-and-get-epic-shit-done-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-get-epic-shit-done-combo", destination: "/combos/do-epic-shit-and-get-epic-shit-done-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-make-epic-money-combo", destination: "/combos/do-epic-shit-and-get-epic-shit-done-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-surrounded-by-idiots-combo", destination: "/combos/never-split-the-difference-and-surrounded-by-idiots-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-the-48-laws-of-power-combo", destination: "/combos/the-48-laws-of-power-and-the-laws-of-human-nature-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-the-laws-of-human-nature-combo", destination: "/combos/the-48-laws-of-power-and-the-laws-of-human-nature-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-the-5-types-of-wealth-combo", destination: "/combos/the-art-of-spending-money-and-the-5-types-of-wealth-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-zero-to-one-combo", destination: "/combos/zero-to-one-and-the-lean-startup-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-the-lean-startup-combo", destination: "/combos/zero-to-one-and-the-lean-startup-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-thinking-fast-and-slow-combo", destination: "/combos/thinking-fast-and-slow-and-mindset-combo", permanent: true },
      { source: "/combos/the-art-of-clarity-and-everything-i-know-about-love-combo", destination: "/combos", permanent: true },
      { source: "/combos/the-art-of-clarity-and-the-first-90-days-combo", destination: "/combos", permanent: true },
      { source: "/combos/the-art-of-clarity-and-the-let-them-theory-combo", destination: "/combos", permanent: true },
      // Recover the intuitive (but previously 404ing) blog aliases.
      {
        source: "/blog",
        destination: "/blogs",
        permanent: true,
      },
      // Canonicalise legacy/short page URLs to the real routes.
      { source: "/about", destination: "/about-us", permanent: true },
      { source: "/contact", destination: "/contact-us", permanent: true },
      { source: "/refunds", destination: "/refund", permanent: true },
      { source: "/cart", destination: "/bag", permanent: true },
      {
        source: "/blog/:slug*",
        destination: "/blogs/:slug*",
        permanent: true,
      },
      {
        source: "/books/bk-002",
        destination: "/books/the-art-of-clarity",
        permanent: true,
      },
      {
        source: "/author/murthy-thevar/",
        destination: "/author/murthy-thevar",
        permanent: true,
      },
      {
        source: "/authors/:path*",
        destination: "/author/:path*",
        permanent: true,
      },
    ];
  },

  // Keep the server bundle small. The combo share-image route reads covers
  // from public/books with a runtime path, which makes Next.js trace ALL of
  // public/ (~180 MB) into the server function — over Netlify's 250 MB limit.
  // Nothing on the server reads these other folders; they're still served as
  // normal static files.
  outputFileTracingExcludes: {
    "*": [
      "public/review/**",
      "public/blogs/**",
      "public/sounds/**",
      "public/**/*.mp4",
      "public/_promo-*.html",
      "public/intro-image.jpeg",
      "public/unlock-offer.jpeg",
      "tmp/**",
      "exports/**",
      "tools/**",
      "**/*.bak",
    ],
  },

  images: {
    // Optimised by Netlify Image CDN on deploy (sharp locally): covers are
    // resized per screen and sent as AVIF/WebP.
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 414, 640, 768, 1080, 1280, 1920],
    imageSizes: [32, 48, 64, 96, 128, 160, 240, 320],
    minimumCacheTTL: 31536000, // 1 year cache
    dangerouslyAllowSVG: true,
  },

  // Add headers for SEO and image crawling
  async headers() {
    // Admin site: never indexed.
    if (SITE_ROLE === "admin") {
      return [
        {
          source: "/:path*",
          headers: [
            { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "X-Frame-Options", value: "DENY" },
          ],
        },
      ];
    }
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "index, follow",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
        ],
      },
      {
        source: "/review/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow",
          },
        ],
      },
      {
        source: "/author/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow, max-image-preview:large",
          },
        ],
      },
      {
        source: "/books/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow, max-image-preview:large",
          },
        ],
      },
      {
        source: "/:path*.jpeg",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow",
          },
        ],
      },
      {
        source: "/:path*.jpg",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow",
          },
        ],
      },
      {
        source: "/:path*.png",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow",
          },
        ],
      },
      {
        source: "/:path*.webp",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow",
          },
        ],
      },
      {
        source: "/:path*.mp4",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
          {
            key: "X-Robots-Tag",
            value: "index, follow",
          },
        ],
      },
    ];
  },

  compiler: {
    removeConsole: true,
  },

  experimental: {
    optimizeCss: true,
    optimizePackageImports: ["lucide-react", "framer-motion", "react-icons"],
  },

  // Increase timeout for page generation
  staticPageGenerationTimeout: 120,

  onDemandEntries: {
    maxInactiveAge: 25 * 1000,
    pagesBufferLength: 2,
  },

  // (swcMinify removed — it's enabled by default and invalid as a key in Next 16)
  poweredByHeader: false,
  compress: true,
  reactStrictMode: true,
  // Phone testing over Wi-Fi: DEV_PHONE_HOST=<this Mac's address> npx next dev
  ...(process.env.DEV_PHONE_HOST ? { allowedDevOrigins: [process.env.DEV_PHONE_HOST] } : {}),

  // Skip trailing slash redirect to avoid loops
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
