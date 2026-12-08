import { parseSignedRequest } from "@/lib/facebook/signed-request";
import { removeFacebookUserData } from "@/lib/facebook/deletion";

/** Meta "Deauthorize callback URL": a user removed the app → disable the Page connection they made. */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const payload = parseSignedRequest(String(form?.get("signed_request") ?? ""));
  if (!payload?.user_id) return new Response("Invalid signed_request", { status: 400 });
  await removeFacebookUserData(String(payload.user_id), "deauthorize");
  return new Response("OK");
}
