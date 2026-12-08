"use client";
import { useActionState, useState } from "react";
import { ImagePlus } from "lucide-react";
import { changePassword, updateOwnProfile, type FormState } from "@/app/admin/_actions/users";
import { authorPath } from "@/lib/format";
import { MediaPicker } from "./MediaPicker";
import { Notice, Spinner, Toggle, useAction } from "./ui";

export type ProfileData = {
  full_name: string; slug: string | null; designation: string | null; bio: string | null; avatar_url: string | null;
  facebook_url: string | null; twitter_url: string | null; website_url: string | null; show_on_team: boolean;
};

export function ProfileForm({ initial }: { initial: ProfileData }) {
  const [p, setP] = useState(initial);
  const [picker, setPicker] = useState(false);
  const { pending, result, run } = useAction();
  const set = <K extends keyof ProfileData>(k: K, v: ProfileData[K]) => setP((x) => ({ ...x, [k]: v }));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() =>
          updateOwnProfile({
            full_name: p.full_name, slug: p.slug ?? "", designation: p.designation ?? "", bio: p.bio ?? "", avatar_url: p.avatar_url ?? "",
            facebook_url: p.facebook_url ?? "", twitter_url: p.twitter_url ?? "", website_url: p.website_url ?? "", show_on_team: p.show_on_team,
          }),
        );
      }}
    >
      <Notice result={result} />
      <div className="flex items-center gap-4">
        {p.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.avatar_url} alt="" className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <span className="grid h-20 w-20 place-items-center rounded-full bg-surface text-2xl font-bold text-muted">{p.full_name.slice(0, 1)}</span>
        )}
        <div className="flex gap-2">
          <button type="button" className="btn btn-sm" onClick={() => setPicker(true)}><ImagePlus className="h-4 w-4" /> {p.avatar_url ? "Change photo" : "Add photo"}</button>
          {p.avatar_url && <button type="button" className="btn-ghost btn-sm" onClick={() => set("avatar_url", null)}>Remove</button>}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">Full name *</span><input required value={p.full_name} onChange={(e) => set("full_name", e.target.value)} className="input" maxLength={100} /></label>
        <label className="block"><span className="label">Designation</span><input value={p.designation ?? ""} onChange={(e) => set("designation", e.target.value)} className="input" maxLength={100} placeholder="e.g. संवाददाता" /></label>
      </div>
      <label className="block">
        <span className="label">Profile address *</span>
        <input required value={p.slug ?? ""} onChange={(e) => set("slug", e.target.value.toLowerCase())} className="input font-mono text-sm" maxLength={60} />
        <span className="hint">{p.slug ? authorPath(p.slug) : "/author/…"}</span>
      </label>
      <label className="block"><span className="label">Short bio</span><textarea rows={4} value={p.bio ?? ""} onChange={(e) => set("bio", e.target.value)} className="input" maxLength={1500} /></label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block"><span className="label">Facebook</span><input value={p.facebook_url ?? ""} onChange={(e) => set("facebook_url", e.target.value)} className="input" placeholder="https://facebook.com/…" /></label>
        <label className="block"><span className="label">X / Twitter</span><input value={p.twitter_url ?? ""} onChange={(e) => set("twitter_url", e.target.value)} className="input" placeholder="https://x.com/…" /></label>
        <label className="block"><span className="label">Website</span><input value={p.website_url ?? ""} onChange={(e) => set("website_url", e.target.value)} className="input" placeholder="https://…" /></label>
      </div>
      <Toggle label="Show me on the Team page" checked={p.show_on_team} onChange={(v) => set("show_on_team", v)} />
      <button className="btn-primary" disabled={pending}>{pending ? <Spinner /> : null} Save profile</button>
      <MediaPicker open={picker} onClose={() => setPicker(false)} title="Profile photo" onSelect={(m) => set("avatar_url", m.url)} />
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, null);
  return (
    <form action={action} className="space-y-3">
      <Notice result={state} />
      <label className="block"><span className="label">New password</span><input name="password" type="password" required minLength={10} maxLength={72} autoComplete="new-password" className="input" /></label>
      <label className="block"><span className="label">Repeat new password</span><input name="confirm" type="password" required minLength={10} maxLength={72} autoComplete="new-password" className="input" /></label>
      <p className="hint">At least 10 characters. A short sentence is easy to remember and hard to guess.</p>
      <button className="btn-primary" disabled={pending}>{pending ? <Spinner /> : null} Change password</button>
    </form>
  );
}
