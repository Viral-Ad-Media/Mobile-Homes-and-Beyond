import Link from "next/link";
import { Category, Entry, excerptOf, formatDate } from "@/lib/content";
import { readingMinutes } from "@/lib/enhance";

type Variant = "default" | "feature" | "compact";

export default function PostCard({
  post,
  categories,
  variant = "default",
  priority = false,
}: {
  post: Entry;
  categories: Category[];
  variant?: Variant;
  priority?: boolean;
}) {
  const cat = categories.find((c) => c.slug === post.categories[0]);
  const href = `/${post.slug}/`;
  const minutes = readingMinutes(post.html);
  return (
    <article className={`card card--${variant}`}>
      <Link
        href={href}
        className="card-media"
        tabIndex={-1}
        aria-hidden="true"
        style={post.featuredImage ? ({ "--img": `url("${post.featuredImage}")` } as React.CSSProperties) : undefined}
      >
        {post.featuredImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.featuredImage} alt="" loading={priority ? "eager" : "lazy"} />
        ) : (
          <span className="card-media-fallback">MHB</span>
        )}
      </Link>
      <div className="card-body">
        {cat && (
          <Link href={`/${cat.slug}/`} className="card-cat">
            {cat.name}
          </Link>
        )}
        <h3>
          <Link href={href}>{post.title}</Link>
        </h3>
        {variant !== "compact" && <p>{excerptOf(post, variant === "feature" ? 34 : 20)}</p>}
        <div className="card-meta">
          <time dateTime={post.date ?? undefined}>{formatDate(post.date)}</time>
          <span aria-hidden="true">·</span>
          <span>{minutes} min read</span>
        </div>
      </div>
    </article>
  );
}
