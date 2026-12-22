import fs from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import { createElement as h } from 'react';
import satori, { type Font } from 'satori';
import type { Post } from '../src/types';

/** The size social sites expect for a large link preview */
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const require = createRequire(import.meta.url);

const font = (name: string, pkg: string, weight: 400 | 500): Font[] =>
  ['latin', 'latin-ext'].map((subset) => ({
    // Subsets need their own names, or the second replaces the first
    name: subset === 'latin' ? name : `${name} Ext`,
    data: fs.readFileSync(
      require.resolve(`@fontsource/${pkg}/files/${pkg}-${subset}-${weight}-normal.woff`),
    ),
    weight,
    style: 'normal',
  }));

let fonts: Font[] | undefined;

const SERIF = 'Playfair Display, Playfair Display Ext';
const SANS = 'Inter, Inter Ext';

const clamp = (lines: number) => ({
  display: 'block',
  lineClamp: lines,
  wordBreak: 'break-word' as const,
});

const titleSize = (title: string) => (title.length <= 28 ? 92 : title.length <= 60 ? 72 : 58);

/** Draws a post's link-preview image, using the same colors and fonts as the site. */
export async function renderCard(post: Post): Promise<Buffer> {
  fonts ??= [
    ...font('Playfair Display', 'playfair-display', 500),
    ...font('Inter', 'inter', 400),
    ...font('Inter', 'inter', 500),
  ];

  const date = new Date(`${post.date}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const label = {
    fontSize: 22,
    fontWeight: 500,
    letterSpacing: '0.2em',
    textTransform: 'uppercase' as const,
  };

  const svg = await satori(
    h(
      'div',
      {
        style: {
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '68px 80px 60px',
          backgroundColor: '#F7F6F2',
          color: '#1C1917',
          fontFamily: SANS,
        },
      },
      h('div', { style: { ...label, display: 'flex', color: '#1D4E89' } },
        `${date}  ·  ${post.minutes} min read`),
      h('div', { style: { display: 'flex', flexDirection: 'column' } },
        h('div', {
          style: {
            ...clamp(3),
            fontFamily: SERIF,
            fontWeight: 500,
            fontSize: titleSize(post.title),
            lineHeight: 1.12,
            letterSpacing: '-0.02em',
          },
        }, post.title),
        post.description &&
          h('div', {
            style: { ...clamp(2), marginTop: 28, fontSize: 32, lineHeight: 1.45, color: '#57534E' },
          }, post.description)),
      h('div', {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: '1px solid #D6D3D1',
          paddingTop: 30,
        },
      },
        h('div', { style: { fontFamily: SERIF, fontWeight: 500, fontSize: 34 } }, 'Hari Patel'),
        h('div', { style: { fontSize: 24, color: '#57534E' } }, 'haripatell.com')),
    ),
    { width: CARD_WIDTH, height: CARD_HEIGHT, fonts },
  );
  return new Resvg(svg).render().asPng();
}
