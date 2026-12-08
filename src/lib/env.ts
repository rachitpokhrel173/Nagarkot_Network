// Public (browser-safe) configuration. Server-only secrets live in lib/server-env.ts.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Real organisational details only. Nothing here is invented. */
export const SITE = {
  name: "नगरकोट नेटवर्क",
  nameEn: "Nagarkot Network",
  tagline: "स्थानीय • राष्ट्रिय समाचार",
  description: "नगरकोट, भक्तपुर र देशभरका स्थानीय तथा राष्ट्रिय समाचार, राजनीति, अर्थ, शिक्षा, प्रविधि र खेलकुद।",
  phone: "9861466642",
  email: "nagarkotnetwork@gmail.com",
  facebook: "https://www.facebook.com/profile.php?id=100093968808553",
  whatsapp: "https://wa.me/9779861466642",
  // Optional extra social profiles: set them in the environment when they exist
  youtube: process.env.NEXT_PUBLIC_YOUTUBE_URL || "",
  instagram: process.env.NEXT_PUBLIC_INSTAGRAM_URL || "",
  editor: "सुमन दुलाल",
  chairman: "प्रदिप न्यौपाने",
  registrations: ["सूचना विभाग दर्ता: ४०४३-२०७९/८०", "प्रेस काउन्सिल दर्ता: ४१६३-२०८०/८१"],
};

/** Public storage bucket for article images (already used by the live site). */
export const MEDIA_BUCKET = "news-images";
