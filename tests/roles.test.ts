import { describe, expect, it } from "vitest";
import { assignableRoles, can, ROLES } from "@/lib/roles";

describe("permissions", () => {
  it("writers can write but not publish, delete or manage", () => {
    for (const r of ["journalist", "author"] as const) {
      expect(can(r, "news.create")).toBe(true);
      expect(can(r, "news.publish")).toBe(false);
      expect(can(r, "news.delete")).toBe(false);
      expect(can(r, "users.manage")).toBe(false);
      expect(can(r, "facebook.publish")).toBe(false);
    }
  });
  it("editors publish but cannot delete articles or manage users", () => {
    expect(can("editor", "news.publish")).toBe(true);
    expect(can("editor", "news.delete")).toBe(false);
    expect(can("editor", "users.manage")).toBe(false);
    expect(can("editor", "tags.manage")).toBe(false); // matches the database policy
  });
  it("social media managers only share and read", () => {
    expect(can("social_media", "facebook.publish")).toBe(true);
    expect(can("social_media", "news.create")).toBe(false);
    expect(can("social_media", "integrations.manage")).toBe(false);
  });
  it("only super admins manage admins and the Facebook connection", () => {
    expect(can("admin", "users.manage_admins")).toBe(false);
    expect(can("admin", "integrations.manage")).toBe(false);
    expect(can("super_admin", "integrations.manage")).toBe(true);
    expect(assignableRoles("admin")).not.toContain("admin");
    expect(assignableRoles("admin")).not.toContain("super_admin");
    expect(assignableRoles("super_admin")).toEqual(expect.arrayContaining([...ROLES]));
  });
  it("unknown or missing roles get nothing", () => {
    expect(can(null, "news.create")).toBe(false);
    expect(can(undefined, "news.create")).toBe(false);
  });
});
