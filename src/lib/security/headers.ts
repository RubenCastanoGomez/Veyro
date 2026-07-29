const MAP_IMAGE_ORIGINS = [
  "https://*.openstreetmap.org",
  "https://services.arcgisonline.com",
  "https://*.basemaps.cartocdn.com"
] as const;

function getOrigin(value: string | undefined) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.origin
      : null;
  } catch {
    return null;
  }
}

function unique(values: Array<string | null>) {
  return [
    ...new Set(values.filter((value): value is string => Boolean(value)))
  ];
}

export function buildContentSecurityPolicy({
  isDevelopment,
  supabaseUrl
}: {
  isDevelopment: boolean;
  supabaseUrl?: string;
}) {
  const supabaseOrigin = getOrigin(supabaseUrl);
  const supabaseWebSocketOrigin =
    supabaseOrigin?.replace(/^http/, "ws") ?? null;
  const directives = [
    ["default-src", "'self'"],
    [
      "script-src",
      "'self'",
      "'unsafe-inline'",
      isDevelopment ? "'unsafe-eval'" : null
    ],
    ["style-src", "'self'", "'unsafe-inline'"],
    ["img-src", "'self'", "data:", "blob:", ...MAP_IMAGE_ORIGINS],
    ["font-src", "'self'", "data:"],
    [
      "connect-src",
      ...unique(["'self'", supabaseOrigin, supabaseWebSocketOrigin])
    ],
    ["worker-src", "'self'", "blob:"],
    ["manifest-src", "'self'"],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'"],
    ["frame-ancestors", "'none'"],
    ...(isDevelopment ? [] : [["upgrade-insecure-requests"]])
  ];

  return directives
    .map((directive) => directive.filter(Boolean).join(" "))
    .join("; ");
}

export function getSecurityHeaders({
  isDevelopment = process.env.NODE_ENV === "development",
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
}: {
  isDevelopment?: boolean;
  supabaseUrl?: string;
} = {}) {
  const headers = [
    {
      key: "Content-Security-Policy",
      value: buildContentSecurityPolicy({ isDevelopment, supabaseUrl })
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
    {
      key: "Permissions-Policy",
      value:
        "camera=(), microphone=(), geolocation=(self), payment=(), usb=(), browsing-topics=()"
    },
    { key: "Referrer-Policy", value: "no-referrer" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" }
  ];

  if (!isDevelopment) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000"
    });
  }

  return headers;
}
