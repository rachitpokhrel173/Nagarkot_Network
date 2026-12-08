import { parseSignedRequest } from "@/lib/facebook/signed-request";
import { removeFacebookUserData } from "@/lib/facebook/deletion";
import { SITE_URL } from "@/lib/env";

/** Meta "Data deletion request URL": delete this user's Facebook data, return a status link + code. */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const payload = parseSignedRequest(String(form?.get("signed_request") ?? ""));
  if (!payload?.user_id) return Response.json({ error: "Invalid signed_request" }, { status: 400 });
  const code = await removeFacebookUserData(String(payload.user_id), "data_deletion");
  return Response.json({ url: `${SITE_URL}/data-deletion?code=${code}`, confirmation_code: code });
}
