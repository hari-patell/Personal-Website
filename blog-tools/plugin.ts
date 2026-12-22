import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import type { Post } from '../src/types';
import { CARD_HEIGHT, CARD_WIDTH, renderCard } from './card';
import { escapeHtml, renderMarkdown, smartPunctuation } from './markdown';
import { fileSlug, parsePostFile } from './post-file';

const SITE_URL = 'https://haripatell.com';
const POSTS_DIR = path.resolve('content/blog');
const VIRTUAL_ID = 'virtual:posts';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

const CARD_FILE = 'preview.png';
const BLOG_DESCRIPTION = 'Writing by Hari Patel';

/** Turns one Markdown file into a post. Throws on bad input so a broken post fails the build. */
function loadPost(file: string): Post {
  try {
    const slug = fileSlug(file);
    if (!slug) throw new Error('file name becomes the URL, so it needs some letters or numbers');
    const { title, date, description, draft, body } = parsePostFile(
      fs.readFileSync(path.join(POSTS_DIR, file), 'utf8'),
    );
    return {
      slug,
      title: smartPunctuation(title),
      date,
      description: smartPunctuation(description),
      draft,
      ...renderMarkdown(body),
    };
  } catch (error) {
    throw new Error(`content/blog/${file}: ${(error as Error).message}`);
  }
}

function loadPosts(includeDrafts: boolean): Post[] {
  if (!fs.existsSync(POSTS_DIR)) return [];
  const posts = fs
    .readdirSync(POSTS_DIR)
    .filter((file) => file.endsWith('.md'))
    .map(loadPost);
  const slugs = new Set<string>();
  for (const { slug } of posts) {
    if (slugs.has(slug)) throw new Error(`content/blog: two posts would both be at /blog/${slug}`);
    slugs.add(slug);
  }
  return posts
    .filter((post) => includeDrafts || !post.draft)
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

/** Copies the built index.html with its title and link-preview tags swapped out. */
function renderPage(
  template: string,
  page: { title: string; description: string; url: string; type: string; image?: string },
): string {
  const title = escapeHtml(page.title);
  let html = template.replace(/<title>.*?<\/title>/, () => `<title>${title}</title>`);
  const tags: Record<string, string> = {
    description: escapeHtml(page.description),
    'og:url': page.url,
    'og:type': page.type,
    'og:title': title,
    'og:description': escapeHtml(page.description),
    'twitter:url': page.url,
    'twitter:title': title,
    'twitter:description': escapeHtml(page.description),
  };
  if (page.image) {
    tags['og:image'] = page.image;
    tags['twitter:image'] = page.image;
  }
  for (const [name, content] of Object.entries(tags)) {
    const tag = new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*(")`);
    if (!tag.test(html)) throw new Error(`index.html has no "${name}" meta tag`);
    html = html.replace(tag, (_, before, after) => before + content + after);
  }
  if (page.image) {
    const details = { width: CARD_WIDTH, height: CARD_HEIGHT, alt: title };
    const extra = Object.entries(details)
      .map(([name, content]) => `\n  <meta property="og:image:${name}" content="${content}">`)
      .join('');
    html = html.replace(/<meta property="og:image" [^>]*>/, (tag) => tag + extra);
  }
  return html;
}

/**
 * Compiles content/blog/*.md into the `virtual:posts` module and, on build,
 * writes a static page for the blog and for every post. Drafts only exist in dev.
 */
export default function blog(): Plugin {
  let isBuild = false;
  let outDir = 'dist';

  return {
    name: 'blog',
    configResolved(config) {
      isBuild = config.command === 'build';
      outDir = path.resolve(config.root, config.build.outDir);
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },
    load(id) {
      if (id === RESOLVED_ID) return `export default ${JSON.stringify(loadPosts(!isBuild))}`;
    },
    configureServer(server) {
      server.watcher.add(POSTS_DIR);
      server.watcher.on('all', (_event, file) => {
        if (path.dirname(file) !== POSTS_DIR || !file.endsWith('.md')) return;
        const module = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (module) server.moduleGraph.invalidateModule(module);
        // Not a plain full reload, which would also reload the editor as it saves
        server.ws.send({ type: 'custom', event: 'blog:changed' });
      });
      // Lets you look at a post's card, drafts included, at /blog/<post>/preview.png
      server.middlewares.use(async (req, res, next) => {
        const slug = /^\/blog\/([^/]+)\/preview\.png(?:\?|$)/.exec(req.url ?? '')?.[1];
        if (!slug) return next();
        try {
          const post = loadPosts(true).find((p) => p.slug === slug);
          if (!post) return next();
          res.setHeader('Content-Type', 'image/png');
          res.end(await renderCard(post));
        } catch (error) {
          next(error);
        }
      });
    },
    async writeBundle() {
      const template = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
      const write = (route: string, html: string) => {
        const dir = path.join(outDir, route);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), html);
      };

      write('blog', renderPage(template, {
        title: 'Blog | Hari Patel',
        description: BLOG_DESCRIPTION,
        url: `${SITE_URL}/blog`,
        type: 'website',
      }));
      for (const post of loadPosts(false)) {
        write(`blog/${post.slug}`, renderPage(template, {
          title: `${post.title} | Hari Patel`,
          description: post.description || BLOG_DESCRIPTION,
          url: `${SITE_URL}/blog/${post.slug}`,
          type: 'article',
          image: `${SITE_URL}/blog/${post.slug}/${CARD_FILE}`,
        }));
        fs.writeFileSync(path.join(outDir, 'blog', post.slug, CARD_FILE), await renderCard(post));
      }
    },
  };
}
