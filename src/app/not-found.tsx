import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="headline text-3xl">पृष्ठ भेटिएन</h1>
      <p className="text-muted mt-3">यो समाचार हटाइएको वा सारिएको हुन सक्छ।</p>
      <Link href="/" className="inline-block mt-6 bg-brand text-white px-5 py-2.5 rounded-lg font-semibold">गृहपृष्ठमा जानुहोस्</Link>
    </div>
  );
}
