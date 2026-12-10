"use client";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { createStaffUser, grantAccess, sendResetLinkTo, updateStaff } from "@/app/admin/_actions/users";
import type { Role } from "@/lib/roles";
import { ConfirmButton, Notice, Spinner, useAction } from "./ui";

export type StaffRow = {
  id: string; full_name: string; slug: string | null; role: Role; designation: string | null; is_active: boolean; show_on_team: boolean;
  created_at: string; email: string | null; last_sign_in: string | null;
};

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "short", year: "numeric" }) : "Never");

export function UserManager({ rows, meId, assignable, roleLabels, orphans, serviceRole }: {
  rows: StaffRow[]; meId: string; assignable: Role[]; roleLabels: Record<Role, string>; orphans: { id: string; email: string }[]; serviceRole: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const { pending, result, run } = useAction();

  return (
    <div className="space-y-4">
      <Notice result={result} sticky={result?.ok === false} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={() => setAdding((a) => !a)} disabled={!serviceRole} title={serviceRole ? undefined : "Needs SUPABASE_SERVICE_ROLE_KEY"}>
          <UserPlus className="h-4 w-4" /> Add team member
        </button>
        {!serviceRole && <p className="text-sm text-muted">Creating logins needs SUPABASE_SERVICE_ROLE_KEY on the server.</p>}
      </div>
      {adding && <NewUserForm assignable={assignable} roleLabels={roleLabels} onDone={() => setAdding(false)} />}

      <div className="card overflow-x-auto">
        <table className="table min-w-[640px]">
          <thead><tr><th>Name</th><th>Role</th><th>Last sign-in</th><th>Team page</th><th>Status</th><th /></tr></thead>
          <tbody>
            {rows.map((u) => {
              const manageable = assignable.includes(u.role) && u.id !== meId;
              return (
                <tr key={u.id} className={u.is_active ? undefined : "opacity-60"}>
                  <td>
                    <div className="font-semibold">{u.full_name || "—"}{u.id === meId && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}</div>
                    <div className="text-xs text-muted">{u.email ?? ""}{u.designation ? ` · ${u.designation}` : ""}</div>
                  </td>
                  <td>
                    {manageable ? (
                      <select
                        aria-label={`Role of ${u.full_name}`}
                        className="input h-9 w-auto py-1 text-sm"
                        value={u.role}
                        disabled={pending}
                        onChange={(e) => run(() => updateStaff(u.id, { role: e.target.value as Role }))}
                      >
                        {assignable.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
                      </select>
                    ) : (
                      <span className="text-sm">{roleLabels[u.role]}</span>
                    )}
                  </td>
                  <td className="text-xs text-muted">{fmt(u.last_sign_in)}</td>
                  <td>
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={u.show_on_team} disabled={pending || !(assignable.includes(u.role) || u.id === meId)} onChange={(e) => run(() => updateStaff(u.id, { show_on_team: e.target.checked }))} />
                      Show
                    </label>
                  </td>
                  <td>{u.is_active ? <span className="badge bg-emerald-100 text-emerald-800">Active</span> : <span className="badge bg-slate-100 text-slate-600">Deactivated</span>}</td>
                  <td className="whitespace-nowrap text-right">
                    {manageable && (
                      <>
                        {serviceRole && u.email && <button type="button" className="btn-ghost btn-sm" disabled={pending} onClick={() => run(() => sendResetLinkTo(u.id))}>Send reset link</button>}
                        {u.is_active ? (
                          <ConfirmButton className="btn-ghost btn-sm text-red-700" question={`Deactivate ${u.full_name}? They are signed out immediately.`} confirmLabel="Deactivate" onConfirm={() => run(() => updateStaff(u.id, { is_active: false }))}>Deactivate</ConfirmButton>
                        ) : (
                          <button type="button" className="btn btn-sm" disabled={pending} onClick={() => run(() => updateStaff(u.id, { is_active: true }))}>Reactivate</button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {orphans.length > 0 && (
        <div className="card p-5">
          <h2 className="mb-1 font-bold">Logins without newsroom access</h2>
          <p className="mb-3 text-sm text-muted">These accounts exist in Supabase Auth but have no role, so they cannot open the admin.</p>
          <ul className="space-y-2">
            {orphans.map((o) => <OrphanRow key={o.id} o={o} assignable={assignable} roleLabels={roleLabels} />)}
          </ul>
        </div>
      )}
    </div>
  );
}

function OrphanRow({ o, assignable, roleLabels }: { o: { id: string; email: string }; assignable: Role[]; roleLabels: Record<Role, string> }) {
  const [role, setRole] = useState<Role>(assignable.includes("journalist") ? "journalist" : assignable[assignable.length - 1]);
  const [name, setName] = useState("");
  const { pending, result, run } = useAction();
  return (
    <li className="flex flex-wrap items-center gap-2 text-sm">
      <span className="min-w-[200px] font-medium">{o.email}</span>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="input h-9 w-48 py-1" aria-label="Full name" />
      <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="input h-9 w-auto py-1" aria-label="Role">
        {assignable.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
      </select>
      <button type="button" className="btn btn-sm" disabled={pending || name.trim().length < 2} onClick={() => run(() => grantAccess(o.id, role, name))}>Give access</button>
      {result && !result.ok && <span className="text-xs text-red-700">{result.message}</span>}
    </li>
  );
}

function NewUserForm({ assignable, roleLabels, onDone }: { assignable: Role[]; roleLabels: Record<Role, string>; onDone: () => void }) {
  const [f, setF] = useState({ full_name: "", email: "", role: (assignable.includes("journalist") ? "journalist" : assignable[0]) as Role, password: "" });
  const { pending, result, run } = useAction();
  const suggest = () => {
    const a = new Uint32Array(4);
    crypto.getRandomValues(a);
    setF((x) => ({ ...x, password: [...a].map((n) => n.toString(36)).join("").slice(0, 16) }));
  };
  return (
    <form
      className="card grid gap-3 p-5 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => createStaffUser(f), { onOk: onDone });
      }}
    >
      <div className="md:col-span-2"><Notice result={result} sticky /></div>
      <label className="block"><span className="label">Full name *</span><input required value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} className="input" maxLength={100} /></label>
      <label className="block"><span className="label">Email *</span><input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="input" autoComplete="off" /></label>
      <label className="block"><span className="label">Role *</span>
        <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })} className="input">
          {assignable.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
        </select>
      </label>
      <label className="block"><span className="label">Temporary password * <button type="button" className="ml-1 text-xs font-normal underline" onClick={suggest}>Suggest one</button></span>
        <input required minLength={10} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className="input font-mono" autoComplete="new-password" />
        <span className="hint">Share it privately (not in a group chat). They should change it in “My profile” after signing in.</span>
      </label>
      <div className="flex gap-2 md:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? <Spinner /> : null} Create account</button>
        <button type="button" className="btn-ghost" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
