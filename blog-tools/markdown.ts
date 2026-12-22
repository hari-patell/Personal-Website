import hljs from 'highlight.js/lib/common';
import { Marked } from 'marked';

export const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const WORDS_PER_MINUTE = 200;

const marked = new Marked({
  renderer: {
    // ```ts blocks get colored; unknown or missing languages stay plain
    code({ text, lang }) {
      const language = lang?.trim().split(/\s+/)[0] ?? '';
      const code = hljs.getLanguage(language)
        ? hljs.highlight(text, { language }).value
        : escapeHtml(text);
      return `<pre tabindex="0"><code>${code}</code></pre>\n`;
    },
    // ![alt](/photo.jpg "Caption") on its own line becomes a captioned figure
    paragraph({ tokens }) {
      const [image] = tokens;
      if (tokens.length !== 1 || image.type !== 'image' || !image.title) return false;
      const img = this.parser.parseInline([{ ...image, title: null }]);
      return `<figure>${img}<figcaption>${escapeHtml(image.title)}</figcaption></figure>\n`;
    },
  },
});

/** Curls straight quotes and turns -- into dashes. `before` is the character preceding the text. */
export function smartPunctuation(text: string, before = ''): string {
  // The last quote converted, so back-to-back quotes like '" see which way it went
  let last = { end: -1, char: '' };
  const quote = (char: string, offset: number) => {
    last = { end: offset + 1, char };
    return char;
  };

  return text.replace(
    /https?:\/\/\S+|(\d)--(?=\d)|---?|["']/g,
    (match, digit: string | undefined, offset: number) => {
      if (match.startsWith('http')) return match;
      if (digit) return `${digit}–`;
      if (match.startsWith('-')) return '—';
      const previous = last.end === offset ? last.char : (text[offset - 1] ?? before);
      const opens = previous === '' || /[\s([{“‘—–-]/.test(previous);
      if (match === '"') return quote(opens ? '“' : '”', offset);
      // '90s takes an apostrophe, not an opening quote
      return quote(opens && !/^\d\ds?\b/.test(text.slice(offset + 1)) ? '‘' : '’', offset);
    },
  );
}

const VERBATIM = /^(?:pre|code|kbd|samp|script|style)$/;
const INLINE = /^(?:a|em|strong|del|code|kbd|samp|span|sub|sup|mark|b|i|u|s)$/;

/** Applies smartPunctuation to the text of an HTML string, leaving tags and code alone. */
function smartPunctuationHtml(html: string): string {
  let verbatimDepth = 0;
  let before = '';
  return html
    .split(/(<!--[\s\S]*?-->|<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^'">])*>)/)
    .map((part, i) => {
      if (i % 2 === 1) {
        const tag = /^<(\/?)([a-zA-Z0-9]+)/.exec(part);
        if (!tag) return part;
        const name = tag[2].toLowerCase();
        if (VERBATIM.test(name)) verbatimDepth += tag[1] ? -1 : 1;
        // Quotes look past inline tags, but every new block starts afresh
        if (!INLINE.test(name)) before = '';
        return part;
      }
      if (!part) return part;
      const text = verbatimDepth
        ? part
        : smartPunctuation(part.replace(/&quot;/g, '"').replace(/&#39;/g, "'"), before);
      before = text[text.length - 1];
      return text;
    })
    .join('');
}

export function renderMarkdown(source: string): { html: string; minutes: number } {
  const html = smartPunctuationHtml(marked.parse(source, { async: false }));
  const words = html.replace(/<[^>]*>/g, ' ').split(/\s+/).filter((word) => /\w/.test(word)).length;
  return { html, minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)) };
}
