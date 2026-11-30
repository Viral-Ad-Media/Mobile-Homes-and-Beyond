"use server";

import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, count, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { ROLES, type Role } from "@/lib/db/schema";
import { plainText } from "@/lib/sanitize.mjs";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const go = (p: string, m: string) => redirect(`${p}${p.includes("?") ? "&" : "?"}message=${encodeURIComponent(m)}`);
const asRole = (r: string): Role => (ROLES as readonly string[]).includes(r) ? (r as Role) : "subscriber";

async function setPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  const [acc] = await db().select().from(schema.account).where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, "credential")));
  if (acc) await db().update(schema.account).set({ password: hash, updatedAt: new Date() }).where(eq(schema.account.id, acc.id));
  else await db().insert(schema.account).values({ id: randomUUID(), accountId: userId, providerId: "credential", userId, password: hash });
}

async function adminCount(excludeId?: string) {
  const [{ n }] = await db()
    .select({ n: count() })
    .from(schema.user)
    .where(excludeId ? and(eq(schema.user.role, "administrator"), ne(schema.user.id, excludeId)) : eq(schema.user.role, "administrator"));
  return n;
}

/** Users → Add New */
export async function createUser(form: FormData) {
  await requireUser("edit_users");
  const email = str(form, "email").toLowerCase();
  const name = plainText(str(form, "name")) || email.split("@")[0];
  const password = str(form, "password");
  const role = asRole(str(form, "role"));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) go("/admin/users/new/", "Please enter a valid email address.");
  if (password.length < 10) go("/admin/users/new/", "Passwords must be at least 10 characters.");
  const exists = await db().select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email));
  if (exists.length) go("/admin/users/new/", "That email address is already registered.");
  const id = randomUUID();
  await db().insert(schema.user).values({ id, name, email, role, emailVerified: true });
  await setPassword(id, password);
  revalidatePath("/admin/users/");
  go("/admin/users/", `New user ${email} created.`);
}

/** Profile / Edit User */
export async function updateUser(form: FormData) {
  const me = await requireUser("read");
  const id = str(form, "id") || me.id;
  const self = id === me.id;
  if (!self) await requireUser("edit_users");
  const back = self ? "/admin/profile/" : `/admin/users/${id}/`;
  const values: Partial<typeof schema.user.$inferInsert> = { name: plainText(str(form, "name")), bio: plainText(str(form, "bio")), updatedAt: new Date() };
  const email = str(form, "email").toLowerCase();
  if (email) {
    const taken = await db().select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email));
    if (taken.length && taken[0].id !== id) go(back, "That email address is already used by another account.");
    values.email = email;
  }
  if (!self && form.has("role")) {
    const role = asRole(str(form, "role"));
    const [cur] = await db().select({ role: schema.user.role }).from(schema.user).where(eq(schema.user.id, id));
    if (cur?.role === "administrator" && role !== "administrator" && (await adminCount(id)) === 0) go(back, "The site needs at least one administrator.");
    values.role = role;
  }
  await db().update(schema.user).set(values).where(eq(schema.user.id, id));
  const pw = str(form, "password");
  if (pw) {
    if (pw.length < 10) go(back, "Passwords must be at least 10 characters.");
    if (pw !== str(form, "password2")) go(back, "The passwords don't match.");
    await setPassword(id, pw);
  }
  revalidatePath("/admin", "layout");
  go(back, self ? "Profile updated." : "User updated.");
}

/** Users list: delete (with reassignment of content) or change role in bulk */
export async function bulkUsers(form: FormData) {
  const me = await requireUser("edit_users");
  const ids = form.getAll("ids").map(String).filter(Boolean);
  const action = str(form, "bulk");
  if (!ids.length) go("/admin/users/", "Select at least one user.");
  if (action === "delete") {
    if (ids.includes(me.id)) go("/admin/users/", "You can't delete your own account.");
    const reassign = str(form, "reassign") || me.id;
    for (const id of ids) {
      await db().update(schema.entries).set({ authorId: reassign }).where(eq(schema.entries.authorId, id));
      await db().delete(schema.user).where(eq(schema.user.id, id));
    }
    if ((await adminCount()) === 0) await db().update(schema.user).set({ role: "administrator" }).where(eq(schema.user.id, me.id));
    go("/admin/users/", `${ids.length} user${ids.length > 1 ? "s" : ""} deleted.`);
  }
  if (action.startsWith("role:")) {
    const role = asRole(action.slice(5));
    for (const id of ids) {
      if (id === me.id && role !== "administrator") continue;
      await db().update(schema.user).set({ role }).where(eq(schema.user.id, id));
    }
    go("/admin/users/", "Changed roles.");
  }
  go("/admin/users/", "Nothing to do.");
}
