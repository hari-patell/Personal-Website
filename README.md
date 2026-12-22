# Personal-Website
||Swami Shriji||

Hari Patel's personal portfolio website built with React, TypeScript, and Vite.

## Local Development

```bash
npm install
npm run dev
```

Then open your browser to: **`http://localhost:5173`**

## Deployment

Deployed on Vercel as a static Vite build (`npm run build` → `dist/`).

## Writing a blog post

### In the editor

```bash
npm run write
```

This opens a visual editor at `http://localhost:5173/editor/`. Saving writes the post to `content/blog/` and its photos to `public/blog/`. Set the status to "Ready", then commit and push to `main` to publish. The editor only runs locally and is never part of the published site.

### By hand

1. Copy `content/blog/example-post.md` to a new file. The file name becomes the URL: `My First Post.md` is published at `/blog/my-first-post`.
2. Fill in the block at the top, then write the post below it in Markdown:

   ```md
   ---
   title: My first post
   date: 2026-01-31
   description: One line for the post list and link previews.
   ---
   ```

3. Push to `main`. Vercel rebuilds the site with the new post.

Add `draft: true` to keep a post out of the published site; drafts still show up under `npm run dev`. Images go in `public/blog/` and are referenced as `/blog/my-photo.jpg`. For a caption, put the image on its own line and add the text in quotes: `![What it shows](/blog/my-photo.jpg "The caption")`.

Name the language after the opening ` ``` ` of a code block (such as ` ```ts `) to get syntax colors. Straight quotes and `--` are converted to curly quotes and dashes, and reading time is worked out automatically.

Each post also gets its own image for link previews, drawn from its title, description, date and reading time. To see it while running the site locally, open `/blog/my-first-post/preview.png`.
