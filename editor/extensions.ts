import { mergeAttributes } from '@tiptap/react'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { Placeholder } from '@tiptap/extensions'
import StarterKit from '@tiptap/starter-kit'

export const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4] },
    link: { openOnClick: false },
    // Markdown has no underline
    underline: false,
  }),
  // Shows the caption under the photo, as on the site
  Image.extend({
    renderHTML({ HTMLAttributes }) {
      const img = ['img', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)] as const
      return HTMLAttributes.title
        ? ['figure', {}, img, ['figcaption', {}, HTMLAttributes.title]]
        : ['figure', {}, img]
    },
  }),
  TableKit.configure({ table: { resizable: false } }),
  Placeholder.configure({ placeholder: 'Start writing…' }),
]
