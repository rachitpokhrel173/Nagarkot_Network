import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { currentStaff } from "@/lib/auth";
import { can } from "@/lib/roles";
import { randomToken } from "@/lib/crypto";
import { loginDialogUrl } from "@/lib/facebook/oauth";
import { metaConfigProblems } from "@/lib/server-env";

const STATE_COOKIE = "nn_fb_oauth_state";
const SETTINGS = "/admin/settings/social-media";

/** Step 1: send the administrator to Facebook Login for Business (with a one-time CSRF state). */
export async function GET(request: NextRequest) {
  const { staff } = await currentStaff();
  if (!staff) return NextResponse.redirect(new URL("/admin/login", request.url));
  if (staff.mustChangePassword) return NextResponse.redirect(new URL("/admin/profile?first=1", request.url));
  if (!can(staff.role, "integrations.manage")) return NextResponse.redirect(new URL(`${SETTINGS}?fb=forbidden`, request.url));
  if (metaConfigProblems().length) return NextResponse.redirect(new URL(`${SETTINGS}?fb=config`, request.url));

  const state = randomToken(24);
  (await cookies()).set(STATE_COOKIE, `${state}.${staff.id}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/facebook",
    maxAge: 600,
  });
  return NextResponse.redirect(loginDialogUrl(state));
}
