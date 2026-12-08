"use client";
import { useState } from "react";
import { saveFacebookSettings } from "@/app/admin/_actions/facebook";
import { buildFacebookMessage, type FacebookSettings } from "@/lib/facebook/message";
import { Notice, Spinner, useAction } from "./ui";

export function FacebookDefaultsForm({ initial }: { initial: FacebookSettings }) {
  const [s, setS] = useState(initial);
  const { pending, result, run } = useAction();
  const sample = buildFacebookMessage({ title: "नमुना शीर्षक", excerpt: "समाचारको छोटो सारांश यहाँ देखिन्छ।", slug: "sample", id: 1 }, s);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveFacebookSettings(s)); }}>
      <Notice result={result} />
      <label className="block"><span className="label">Opening line <span className="font-normal text-muted">(optional)</span></span>
        <input value={s.intro} onChange={(e) => setS({ ...s, intro: e.target.value })} className="input" maxLength={500} placeholder="e.g. 🔴 ताजा समाचार" />
      </label>
      <label className="block"><span className="label">Hashtags</span>
        <input value={s.hashtags} onChange={(e) => setS({ ...s, hashtags: e.target.value })} className="input" maxLength={300} />
      </label>
      <fieldset className="text-sm">
        <legend className="label">Default post type</legend>
        <label className="mr-4 inline-flex items-center gap-2"><input type="radio" checked={s.default_post_type === "link"} onChange={() => setS({ ...s, default_post_type: "link" })} /> Link with preview card</label>
        <label className="inline-flex items-center gap-2"><input type="radio" checked={s.default_post_type === "photo"} onChange={() => setS({ ...s, default_post_type: "photo" })} /> Photo post</label>
      </fieldset>
      <div>
        <span className="label">Preview</span>
        <pre className="whitespace-pre-wrap rounded-lg bg-surface p-3 font-sans text-sm">{sample}</pre>
      </div>
      <button className="btn-primary" disabled={pending}>{pending ? <Spinner /> : null} Save defaults</button>
    </form>
  );
}
