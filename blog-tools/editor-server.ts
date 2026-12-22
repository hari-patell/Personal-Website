import { createHash } from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { Plugin } from 'vite';
import { fileSlug, parsePostFile, slugify } from './post-file';

const POSTS_DIR = path.resolve('content/blog');
const IMAGES_DIR = path.resolve('public/blog');
const MAX_BYTES = 30 * 1024 * 1024;

const IMAGE_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const versionOf = (content: string) => createHash('sha1').update(content).digest('hex');

const listFiles = () =>
  fs.existsSync(POSTS_DIR) ? fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.md')) : [];

/** Resolves an existing post, refusing anything that isn't directly in content/blog. */
function postPath(file: string): string {
  if (!listFiles().includes(file)) throw new RequestError(404, `There's no post called ${file}`);
  return path.join(POSTS_DIR, file);
}

/** Finds a free name by adding -2, -3 and so on. */
function freeName(base: string, isTaken: (name: string) => boolean): string {
  let name = base;
  for (let n = 2; isTaken(name); n++) name = `${base}-${n}`;
  return name;
}

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new RequestError(413, 'That file is over 30 MB');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function listPosts() {
  return listFiles()
    .map((file) => {
      const slug = fileSlug(file);
      try {
        const source = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
        const { title, date, draft } = parsePostFile(source);
        return { file, slug, title, date, draft };
      } catch (error) {
        return { file, slug, title: file, date: '', draft: true, error: (error as Error).message };
      }
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.file.localeCompare(b.file));
}

function readPost(file: string) {
  const content = fs.readFileSync(postPath(file), 'utf8');
  return { file, slug: fileSlug(file), content, version: versionOf(content) };
}

/** Saves over `file`, or creates a post named after its title when `file` is null. */
function savePost(input: { file: string | null; version: string | null; content: string }) {
  const { title } = parsePostFile(input.content);
  let file = input.file;
  if (file) {
    // The version is null when the person chose to overwrite a newer copy
    if (input.version && versionOf(fs.readFileSync(postPath(file), 'utf8')) !== input.version) {
      throw new RequestError(409, 'This post was changed outside the editor');
    }
  } else {
    const slugs = new Set(listFiles().map(fileSlug));
    file = `${freeName(slugify(title) || 'post', (name) => slugs.has(name))}.md`;
    fs.mkdirSync(POSTS_DIR, { recursive: true });
  }
  fs.writeFileSync(path.join(POSTS_DIR, file), input.content);
  return { file, slug: fileSlug(file), version: versionOf(input.content) };
}

function saveImage(originalName: string, data: Buffer) {
  const extension = path.extname(originalName).toLowerCase();
  if (!IMAGE_TYPES[extension]) throw new RequestError(415, `Can't use ${extension || 'this'} files`);
  const base = slugify(path.basename(originalName, path.extname(originalName))) || 'image';
  const name = freeName(base, (n) => fs.existsSync(path.join(IMAGES_DIR, n + extension)));
  fs.mkdirSync(IMAGES_DIR, { recursive: true });
  fs.writeFileSync(path.join(IMAGES_DIR, name + extension), data);
  return { src: `/blog/${name}${extension}` };
}

/**
 * Lets the page at /editor/ read and write this repo's posts. It only exists in
 * the local dev server; `vite build` never runs it or includes the page.
 */
export default function editor(): Plugin {
  return {
    name: 'blog-editor',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');

        if (url.pathname === '/editor') {
          res.writeHead(302, { Location: '/editor/' }).end();
          return;
        }

        // Serve post images straight from disk: Vite takes a moment to notice
        // new files, so a photo that was just added would show up as broken
        const image = /^\/blog\/([a-z0-9-]+(\.[a-z]+))$/.exec(url.pathname);
        if (image && IMAGE_TYPES[image[2]] && fs.existsSync(path.join(IMAGES_DIR, image[1]))) {
          res.setHeader('Content-Type', IMAGE_TYPES[image[2]]);
          res.end(fs.readFileSync(path.join(IMAGES_DIR, image[1])));
          return;
        }

        if (!url.pathname.startsWith('/__editor/')) return next();
        const reply = (status: number, body: unknown) => {
          res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
        };
        try {
          // Browsers won't let other websites send this header here, which
          // stops a page you happen to visit from writing files to the repo
          if (req.headers['x-blog-editor'] !== '1') throw new RequestError(403, 'Not allowed');

          const route = `${req.method} ${url.pathname.slice('/__editor/'.length)}`;
          const param = (name: string) => url.searchParams.get(name) ?? '';
          if (route === 'GET posts') reply(200, listPosts());
          else if (route === 'GET post') reply(200, readPost(param('file')));
          else if (route === 'PUT post') reply(200, savePost(JSON.parse(String(await readBody(req)))));
          else if (route === 'POST image') reply(200, saveImage(param('name'), await readBody(req)));
          else throw new RequestError(404, 'Not found');
        } catch (error) {
          reply(error instanceof RequestError ? error.status : 400, {
            error: (error as Error).message,
          });
        }
      });
    },
  };
}
