import { useEffect } from 'react'
import { ArrowLeft } from 'lucide-react'
import posts from 'virtual:posts'
import { Post } from '../types'
import SectionHeader from './SectionHeader'

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })

const linkClasses =
  'inline-flex items-center gap-2 inscription text-stone-500 dark:text-cream-300 hover:text-aegean dark:hover:text-aegean-light transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-aegean'

/** Renders /blog when there's no slug, otherwise that post. */
export default function Blog({ slug }: { slug: string }) {
  const post = posts.find((p) => p.slug === slug)
  const title = post?.title ?? (slug ? 'Post not found' : 'Blog')

  useEffect(() => {
    document.title = `${title} | Hari Patel`
  }, [title])

  if (post) return <PostPage post={post} />

  if (slug) {
    return (
      <div className="text-center">
        <SectionHeader title="Not found" subtitle="There's no post at this address." />
        <BackLink />
      </div>
    )
  }

  return (
    <>
      <SectionHeader title="Blog" />
      {posts.length === 0 && (
        <p className="text-center text-stone-500 dark:text-cream-300 font-light">No posts yet.</p>
      )}
      <div className="space-y-12">
        {posts.map((p) => (
          <PostSummary key={p.slug} post={p} />
        ))}
      </div>
    </>
  )
}

function PostMeta({ post }: { post: Post }) {
  return (
    <p className="inscription text-stone-500 dark:text-cream-400">
      <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.minutes} min read
      {post.draft && <span className="text-aegean dark:text-aegean-light"> · Draft</span>}
    </p>
  )
}

function PostSummary({ post }: { post: Post }) {
  return (
    <article className="border-t border-stone-300/70 dark:border-stone-700 pt-6">
      <PostMeta post={post} />
      <h2 className="mt-3 font-serif text-3xl font-medium leading-tight">
        <a
          href={`/blog/${post.slug}`}
          className="text-stone-900 dark:text-cream-100 hover:text-aegean dark:hover:text-aegean-light transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-aegean"
        >
          {post.title}
        </a>
      </h2>
      {post.description && (
        <p className="mt-3 text-stone-600 dark:text-cream-200 leading-relaxed font-light">
          {post.description}
        </p>
      )}
    </article>
  )
}

function PostPage({ post }: { post: Post }) {
  return (
    <article>
      <header className="mb-12">
        <PostMeta post={post} />
        <h1 className="mt-4 font-serif text-4xl sm:text-5xl font-medium text-stone-900 dark:text-cream-100 tracking-tight leading-tight break-words">
          {post.title}
        </h1>
      </header>
      {/* Compiled at build time from Markdown files in this repo, so it's trusted */}
      <div className="post-body" dangerouslySetInnerHTML={{ __html: post.html }} />
      <div className="mt-16">
        <BackLink />
      </div>
    </article>
  )
}

function BackLink() {
  return (
    <a href="/blog" className={linkClasses}>
      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> All posts
    </a>
  )
}
