// The format of the files in content/blog, shared by the site build and the editor.

export interface PostFile {
  title: string;
  /** YYYY-MM-DD */
  date: string;
  description: string;
  draft: boolean;
  body: string;
}

/** Turns a title or file name into the last part of the post's URL. */
export const slugify = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const fileSlug = (file: string) => slugify(file.replace(/\.md$/, ''));

/** Reads a post file, throwing a readable error if something's wrong with it. */
export function parsePostFile(source: string): PostFile {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(source);
  if (!match) throw new Error('must start with a "---" block containing title and date');

  const fields: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const colon = line.indexOf(':');
    if (colon === -1) throw new Error(`can't read "${line}", expected "name: value"`);
    fields[line.slice(0, colon).trim()] = line
      .slice(colon + 1)
      .trim()
      .replace(/^(["'])(.*)\1$/, '$2');
  }

  const { title, date, description = '', draft = 'false' } = fields;
  if (!title) throw new Error('missing title');
  const parsed = new Date(`${date}T00:00:00Z`);
  if (isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('date must be a real date written as YYYY-MM-DD');
  }
  if (draft !== 'true' && draft !== 'false') throw new Error('draft must be true or false');

  return { title, date, description, draft: draft === 'true', body: match[2].trim() };
}

/** The reverse of parsePostFile. */
export function formatPostFile(post: PostFile): string {
  const value = (text: string) => {
    const line = text.replace(/\s+/g, ' ').trim();
    // Reading strips one pair of outer quotes, so add a pair for it to strip
    return /^(["']).*\1$/.test(line) ? `"${line}"` : line;
  };
  const lines = [`title: ${value(post.title)}`, `date: ${post.date}`];
  if (value(post.description)) lines.push(`description: ${value(post.description)}`);
  if (post.draft) lines.push('draft: true');
  return `---\n${lines.join('\n')}\n---\n\n${post.body.trim()}\n`;
}
