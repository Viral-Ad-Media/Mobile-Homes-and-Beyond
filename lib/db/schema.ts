// Drizzle mirror of db/schema.sql. Keep the two in sync.
import { boolean, integer, jsonb, numeric, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const STATUSES = ["published", "future", "pending", "draft", "private", "trash"] as const;
export type Status = (typeof STATUSES)[number];
export const ROLES = ["administrator", "editor", "author", "contributor", "subscriber"] as const;
export type Role = (typeof ROLES)[number];

export const categories = pgTable("categories", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  parent: text("parent"),
});

export const tags = pgTable("tags", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
});

export const entries = pgTable("entries", {
  id: serial("id").primaryKey(),
  type: text("type", { enum: ["post", "page"] }).notNull(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  status: text("status", { enum: STATUSES }).notNull().default("published"),
  publishedAt: ts("published_at"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  featuredImage: text("featured_image"),
  excerpt: text("excerpt").notNull().default(""),
  html: text("html").notNull().default(""),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  focusKeyword: text("focus_keyword").notNull().default(""),
  seoScore: integer("seo_score"),
  featuredImageAlt: text("featured_image_alt"),
  showToc: boolean("show_toc").notNull().default(true),
  authorId: text("author_id"),
  canonicalUrl: text("canonical_url"),
  robotsNoindex: boolean("robots_noindex").notNull().default(false),
});

export const entryCategories = pgTable(
  "entry_categories",
  {
    entryId: integer("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
    categorySlug: text("category_slug").notNull().references(() => categories.slug, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.entryId, t.categorySlug] })],
);

export const entryTags = pgTable(
  "entry_tags",
  {
    entryId: integer("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
    tagSlug: text("tag_slug").notNull().references(() => tags.slug, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.entryId, t.tagSlug] })],
);

export const revisions = pgTable("revisions", {
  id: serial("id").primaryKey(),
  entryId: integer("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["revision", "autosave"] }).notNull().default("revision"),
  authorId: text("author_id"),
  title: text("title").notNull(),
  html: text("html").notNull().default(""),
  excerpt: text("excerpt").notNull().default(""),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  focusKeyword: text("focus_keyword").notNull().default(""),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const media = pgTable("media", {
  id: serial("id").primaryKey(),
  url: text("url").notNull().unique(),
  filename: text("filename").notNull(),
  mime: text("mime").notNull().default("image/jpeg"),
  size: integer("size"),
  width: integer("width"),
  height: integer("height"),
  alt: text("alt").notNull().default(""),
  title: text("title").notNull().default(""),
  caption: text("caption").notNull().default(""),
  authorId: text("author_id"),
  uploadedAt: ts("uploaded_at").notNull().defaultNow(),
});

export const affiliateProducts = pgTable("affiliate_products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  image: text("image").notNull().default(""),
  price: text("price").notNull().default(""),
  rating: numeric("rating", { precision: 2, scale: 1 }),
  badge: text("badge").notNull().default(""),
  description: text("description").notNull().default(""),
  pros: text("pros").notNull().default(""),
  buttonText: text("button_text").notNull().default("Check price on Amazon"),
  layout: text("layout").notNull().default("horizontal"),
  accent: text("accent").notNull().default(""),
  featured: boolean("featured").notNull().default(false),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const redirects = pgTable("redirects", {
  id: serial("id").primaryKey(),
  source: text("source").notNull().unique(),
  destination: text("destination").notNull(),
  code: integer("code").notNull().default(301),
  hits: integer("hits").notNull().default(0),
  lastHitAt: ts("last_hit_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const options = pgTable("options", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});

// Better Auth core tables
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  role: text("role", { enum: ROLES }).notNull().default("administrator"),
  bio: text("bio").notNull().default(""),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: ts("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: ts("access_token_expires_at"),
  refreshTokenExpiresAt: ts("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});
