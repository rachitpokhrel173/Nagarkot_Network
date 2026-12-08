import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { publicClient } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "न्युजलेटर सदस्यता हटाउनुहोस्", robots: { index: false } };

async function Result({ token }: { token: string }) {
  const valid = /^[0-9a-f-]{36}$/i.test(token);
  const { data } = valid ? ((await publicClient()?.rpc("newsletter_unsubscribe", { p_token: token })) ?? { data: false }) : { data: false };
  return data ? (
    <p className="rounded-md border border-green-200 bg-green-50 p-5 text-green-800">तपाईंको इमेल न्युजलेटर सूचीबाट हटाइयो। अब तपाईंलाई न्युजलेटर पठाइने छैन।</p>
  ) : (
    <p className="rounded-md border border-amber-200 bg-amber-50 p-5 text-amber-900">यो लिङ्क मिलेन वा पुरानो भयो। सदस्यता हटाउन nagarkotnetwork@gmail.com मा इमेल गर्नुहोस्।</p>
  );
}

export default function Unsubscribe({ searchParams }: PageProps<"/newsletter/unsubscribe">) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <h1 className="headline mb-6 text-3xl">न्युजलेटर</h1>
      <Suspense fallback={<p className="text-muted">…</p>}>
        {searchParams.then((sp) => <Result token={String(sp.token ?? "")} />)}
      </Suspense>
      <Link href="/" className="mt-8 inline-block font-semibold text-brand">← गृहपृष्ठ</Link>
    </div>
  );
}
