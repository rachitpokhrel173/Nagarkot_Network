import Link from "next/link";
import { SearchBox } from "@/components/site/SearchBox";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <div className="headline text-6xl text-brand">४०४</div>
      <h1 className="headline mt-2 text-3xl">पृष्ठ भेटिएन</h1>
      <p className="mt-3 text-muted">यो समाचार हटाइएको, सारिएको वा लिङ्क गलत हुन सक्छ।</p>
      <div className="mt-8 text-left"><SearchBox /></div>
      <Link href="/" className="mt-8 inline-block rounded-md bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark">गृहपृष्ठमा जानुहोस्</Link>
    </div>
  );
}
