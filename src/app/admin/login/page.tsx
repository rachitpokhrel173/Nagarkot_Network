import Image from "next/image";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/LoginForm";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center">
          <Image src="/logo.png" alt="" width={72} height={72} className="h-16 w-16 object-contain" />
          <h1 className="headline mt-2 text-2xl">नगरकोट<span className="text-brand">•</span>नेटवर्क</h1>
          <p className="text-sm text-muted">Newsroom sign in</p>
        </div>
        {!isSupabaseConfigured && (
          <p className="mb-4 rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-900">Supabase environment variables are missing. See README → Setup.</p>
        )}
        <Suspense fallback={<LoginForm />}>
          {searchParams.then((sp) => (
            <LoginForm next={typeof sp.next === "string" ? sp.next : undefined} linkError={sp.error === "link"} />
          ))}
        </Suspense>
      </div>
    </div>
  );
}
