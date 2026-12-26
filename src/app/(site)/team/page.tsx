import type { Metadata } from "next";
import Image from "next/image";
import { photoThumb } from "@/lib/photo";
import Link from "next/link";
import { getTeam } from "@/lib/queries";
import { authorPath } from "@/lib/format";
import { SITE, SITE_URL } from "@/lib/env";
import { ROLE_LABEL, type Role } from "@/lib/roles";

export const metadata: Metadata = {
  title: "हाम्रो टिम",
  description: `${SITE.name} को सम्पादकीय र समाचार टोली।`,
  alternates: { canonical: `${SITE_URL}/team` },
};

export default async function Team() {
  const team = await getTeam();
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <header className="max-w-3xl border-b border-line pb-6">
        <div className="text-sm font-bold uppercase tracking-wider text-brand">Our team</div>
        <h1 className="headline mt-1 text-[2.4rem]">हाम्रो टिम</h1>
        <p className="mt-2 text-[1.08rem] text-body">प्रधान सम्पादक: <strong>{SITE.editor}</strong> · अध्यक्ष: <strong>{SITE.chairman}</strong></p>
      </header>
      {team.length === 0 ? (
        <p className="py-10 text-muted">टोलीको विवरण चाँडै।</p>
      ) : (
        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {team.map((m) => {
            const card = (
              <>
                {m.avatar_url ? (
                  <Image src={photoThumb(m.avatar_url)} alt={m.full_name} width={160} height={160} unoptimized={!/supabase\.co/.test(m.avatar_url)} className="mx-auto h-32 w-32 rounded-full object-cover" />
                ) : (
                  <span className="mx-auto grid h-32 w-32 place-items-center rounded-full bg-brand-soft text-4xl font-bold text-brand" aria-hidden>{m.full_name.slice(0, 1)}</span>
                )}
                <div className="headline mt-4 text-lg group-hover:text-brand">{m.full_name}</div>
                <div className="text-sm font-semibold text-brand">{m.designation || ROLE_LABEL[m.role as Role]}</div>
                {m.bio && <p className="mt-2 text-sm text-muted line-clamp-3">{m.bio}</p>}
              </>
            );
            return (
              <li key={m.id} className="rounded-md border border-line p-6 text-center">
                {m.slug ? <Link href={authorPath(m.slug)} className="group block">{card}</Link> : card}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
