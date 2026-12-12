import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://xyro.fitness";

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/dashboard",
          "/members",
          "/payments",
          "/leads",
          "/attendance",
          "/classes",
          "/workouts",
          "/trainers",
          "/plans",
          "/settings",
          "/admin",
          "/member",
          "/trainer",
          "/change-password",
          "/verify-email",
          "/verify-otp",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
