import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { count, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import type { Role } from "@/lib/db/schema";
import { can, type Cap } from "@/lib/admin/caps";
import { sendEmail } from "@/lib/email";

/**
 * Admin login for editing site content.
 *
 * There is no public sign-up. The only account that can be created is the
 * first one, and only with the email in ADMIN_EMAIL (see /admin/setup).
 */
function createAuth() {
  return betterAuth({
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_SITE_URL,
    database: drizzleAdapter(db(), {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      resetPasswordTokenExpiresIn: 60 * 60,
      // "Lost your password?" sends this email (needs RESEND_API_KEY, see lib/email.ts).
      sendResetPassword: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Password reset",
          text: `Someone asked to reset the password for ${user.email}.\n\nIf this was a mistake, ignore this email and nothing will happen.\n\nTo reset your password, visit:\n${url}\n\nThe link expires in one hour.`,
        });
      },
      revokeSessionsOnPasswordReset: true,
    },
    session: { expiresIn: 60 * 60 * 24 * 14 },
    rateLimit: { enabled: true, window: 60, max: 20 },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const [{ n }] = await db().select({ n: count() }).from(schema.user);
            if (n > 0) throw new APIError("FORBIDDEN", { message: "Sign-up is closed." });
            const allowed = process.env.ADMIN_EMAIL?.trim().toLowerCase();
            if (!allowed || user.email.toLowerCase() !== allowed)
              throw new APIError("FORBIDDEN", { message: "Only the ADMIN_EMAIL account can be created." });
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

let _auth: ReturnType<typeof createAuth> | null = null;
export function getAuth() {
  _auth ??= createAuth();
  return _auth;
}

export async function getSession() {
  return getAuth().api.getSession({ headers: await headers() });
}

export type AdminUser = { id: string; name: string; email: string; role: Role };

/** Signed-in user with their WordPress-style role, or null. */
export async function getCurrentUser(): Promise<AdminUser | null> {
  const session = await getSession();
  if (!session) return null;
  const [u] = await db()
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, role: schema.user.role })
    .from(schema.user)
    .where(eq(schema.user.id, session.user.id));
  return u ?? null;
}

/** Use at the top of every admin page and server action. Redirects when signed out or not allowed. */
export async function requireUser(cap: Cap = "read"): Promise<AdminUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login/");
  if (!can(user.role, cap)) redirect("/admin/?denied=1");
  return user;
}

/** Back-compat: any signed-in user who can edit posts. */
export async function requireAdmin() {
  return requireUser("edit_posts");
}

export async function hasAnyUser() {
  const [{ n }] = await db().select({ n: count() }).from(schema.user);
  return n > 0;
}
