import type { Node } from '@tiptap/pm/model'
import { Marked } from 'marked'
import { defaultMarkdownSerializer as base, MarkdownSerializer } from 'prosemirror-markdown'
import type { MarkdownSerializerState } from 'prosemirror-markdown'
import { renderMarkdown } from '../blog-tools/markdown'

const marked = new Marked({
  renderer: {
    // Photos stand alone in the editor; inside a <p> they'd load with blank lines around them
    paragraph({ tokens }) {
      if (tokens.length !== 1 || tokens[0].type !== 'image') return false
      return this.parser.parseInline(tokens)
    },
  },
})

/** Markdown to the plain HTML that the editor loads. */
export const toEditorHtml = (markdown: string) => marked.parse(markdown, { async: false })

/** Writes a table cell on one line, since Markdown tables can't hold line breaks. */
function cellText(serializerState: MarkdownSerializerState, cell: Node): string {
  // The text written so far, which the library's types leave out
  const state = serializerState as MarkdownSerializerState & { out: string }
  const parts: string[] = []
  cell.descendants((node) => {
    if (!node.isTextblock) return true
    const start = state.out.length
    state.renderInline(node)
    parts.push(state.out.slice(start))
    state.out = state.out.slice(0, start)
    return false
  })
  return parts.join(' ').replace(/\\?\n/g, ' ').replace(/\|/g, '\\|').trim()
}

const serializer = new MarkdownSerializer(
  {
    paragraph(state, node, parent, index) {
      // Blank lines typed for spacing mean nothing in Markdown; the site spaces things itself
      if (node.childCount) base.nodes.paragraph(state, node, parent, index)
    },
    text(state, node, parent, index) {
      // Leading spaces don't show on the site, but four of them would start a code block
      const spaces = index === 0 ? node.text!.length - node.text!.trimStart().length : 0
      if (spaces < node.text!.length) base.nodes.text(state, node.cut(spaces), parent, index)
    },
    heading: base.nodes.heading,
    blockquote: base.nodes.blockquote,
    horizontalRule: base.nodes.horizontal_rule,
    hardBreak: base.nodes.hard_break,
    listItem: base.nodes.list_item,
    bulletList(state, node) {
      state.renderList(node, '  ', () => '- ')
    },
    orderedList(state, node) {
      const start = node.attrs.start ?? 1
      state.renderList(node, '   ', (i) => `${start + i}. `)
    },
    codeBlock(state, node) {
      const longest = Math.max(2, ...(node.textContent.match(/`{3,}/g) ?? []).map((m) => m.length))
      const fence = '`'.repeat(longest + 1)
      state.write(`${fence}${node.attrs.language ?? ''}\n`)
      state.text(node.textContent, false)
      // Separate writes, so the fence is indented when it's inside a list
      state.write('\n')
      state.write(fence)
      state.closeBlock(node)
    },
    image(state, node) {
      const { src, alt, title } = node.attrs
      const caption = title ? ` "${title.replace(/(["\\])/g, '\\$1')}"` : ''
      state.write(`![${state.esc(alt ?? '')}](${src.replace(/[()]/g, '\\$&')}${caption})`)
      state.closeBlock(node)
    },
    table(state, node) {
      // Finish the previous block first, or its ending lands inside the first cell
      state.write('')
      node.forEach((row, _, rowIndex) => {
        const cells: string[] = []
        row.forEach((cell) => cells.push(cellText(state, cell)))
        state.write(`| ${cells.join(' | ')} |`)
        state.ensureNewLine()
        if (rowIndex === 0) {
          state.write(`|${' --- |'.repeat(cells.length)}`)
          state.ensureNewLine()
        }
      })
      state.closeBlock(node)
    },
  },
  {
    bold: base.marks.strong,
    italic: base.marks.em,
    code: base.marks.code,
    link: base.marks.link,
    strike: { open: '~~', close: '~~', mixable: true, expelEnclosingWhitespace: true },
  },
  // Characters that would otherwise turn typed text into HTML or entities
  { escapeExtraCharacters: /<|&(?=#?\w+;)/g },
)

export const toMarkdown = (doc: Node) => serializer.serialize(doc, { tightLists: true }).trim()

/** Whether two versions of a post look the same once published. */
export function rendersTheSame(a: string, b: string): boolean {
  const normalize = (markdown: string) =>
    renderMarkdown(markdown)
      .html.replace(/\s+/g, ' ')
      // Lists with and without blank lines between items
      .replace(/<li> ?<p>/g, '<li>')
      .replace(/<\/p> ?(?=<\/li>|<[uo]l)/g, '')
      .replace(/ ?(<\/?[a-z][^>]*>) ?/g, '$1')
  return normalize(a) === normalize(b)
}
