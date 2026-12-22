import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Editor } from '@tiptap/react'
import {
  Bold, Code, ImagePlus, Italic, Link, List, ListOrdered, Minus, Quote, Redo2, SquareCode,
  Strikethrough, Table, Undo2,
} from 'lucide-react'

const LANGUAGES = [
  ['', 'Plain text'], ['bash', 'Shell'], ['c', 'C'], ['cpp', 'C++'], ['css', 'CSS'], ['go', 'Go'],
  ['html', 'HTML'], ['java', 'Java'], ['js', 'JavaScript'], ['json', 'JSON'], ['python', 'Python'],
  ['rust', 'Rust'], ['sql', 'SQL'], ['swift', 'Swift'], ['ts', 'TypeScript'], ['yaml', 'YAML'],
]

interface ToolbarProps {
  editor: Editor
  newImage: string
  onNewImageFocused: () => void
  onAddImages: (files: File[]) => void
}

export default function Toolbar({ editor, newImage, onNewImageFocused, onAddImages }: ToolbarProps) {
  const [isLinking, setIsLinking] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const run = () => editor.chain().focus()

  const button = (label: string, icon: ReactNode, onClick: () => void, active = false, disabled = false) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keeps the text selected while clicking
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {icon}
    </button>
  )

  const level = [1, 2, 3, 4].find((l) => editor.isActive('heading', { level: l })) ?? 0
  const isLinkActive = editor.isActive('link')

  return (
    <div className="toolbar">
      <div className="toolbar-row" role="toolbar" aria-label="Formatting">
        {button('Undo (⌘Z)', <Undo2 />, () => run().undo().run(), false, !editor.can().undo())}
        {button('Redo (⇧⌘Z)', <Redo2 />, () => run().redo().run(), false, !editor.can().redo())}
        <i />
        <select
          aria-label="Text style"
          value={level}
          onChange={(e) => {
            const next = Number(e.target.value) as 0 | 1 | 2 | 3 | 4
            if (next) run().setHeading({ level: next }).run()
            else run().setParagraph().run()
          }}
        >
          <option value={0}>Normal text</option>
          <option value={2}>Heading</option>
          <option value={3}>Subheading</option>
          <option value={4}>Small heading</option>
          {level === 1 && <option value={1}>Large heading</option>}
        </select>
        <i />
        {button('Bold (⌘B)', <Bold />, () => run().toggleBold().run(), editor.isActive('bold'))}
        {button('Italic (⌘I)', <Italic />, () => run().toggleItalic().run(), editor.isActive('italic'))}
        {button('Strikethrough', <Strikethrough />, () => run().toggleStrike().run(), editor.isActive('strike'))}
        {button('Inline code', <Code />, () => run().toggleCode().run(), editor.isActive('code'))}
        {button('Link', <Link />, () => setIsLinking(!isLinking), isLinkActive || isLinking)}
        <i />
        {button('Bulleted list', <List />, () => run().toggleBulletList().run(), editor.isActive('bulletList'))}
        {button('Numbered list', <ListOrdered />, () => run().toggleOrderedList().run(), editor.isActive('orderedList'))}
        {button('Quote', <Quote />, () => run().toggleBlockquote().run(), editor.isActive('blockquote'))}
        {button('Code block', <SquareCode />, () => run().toggleCodeBlock().run(), editor.isActive('codeBlock'))}
        <i />
        {button('Add photo', <ImagePlus />, () => fileInput.current?.click())}
        {button('Table', <Table />, () => run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), editor.isActive('table'), editor.isActive('table'))}
        {button('Divider', <Minus />, () => run().setHorizontalRule().run())}
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            onAddImages([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
      </div>

      {(isLinking || isLinkActive) && (
        <LinkOptions
          // Start over when the cursor moves to a different link
          key={editor.getAttributes('link').href ?? ''}
          editor={editor}
          autoFocus={isLinking}
          onDone={() => setIsLinking(false)}
        />
      )}
      {editor.isActive('image') && (
        <ImageOptions
          key={`${editor.state.selection.from} ${editor.getAttributes('image').src}`}
          editor={editor}
          takeFocus={editor.getAttributes('image').src === newImage}
          onFocused={onNewImageFocused}
        />
      )}
      {editor.isActive('codeBlock') && (
        <div className="toolbar-row options">
          <label>
            Language
            <select
              value={editor.getAttributes('codeBlock').language ?? ''}
              onChange={(e) =>
                run().updateAttributes('codeBlock', { language: e.target.value || null }).run()
              }
            >
              {LANGUAGES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              <OtherLanguage value={editor.getAttributes('codeBlock').language} />
            </select>
          </label>
        </div>
      )}
      {editor.isActive('table') && (
        <div className="toolbar-row options">
          <button type="button" onClick={() => run().addRowAfter().run()}>Add row</button>
          <button type="button" onClick={() => run().addColumnAfter().run()}>Add column</button>
          <button type="button" onClick={() => run().deleteRow().run()}>Delete row</button>
          <button type="button" onClick={() => run().deleteColumn().run()}>Delete column</button>
          <button type="button" onClick={() => run().deleteTable().run()}>Delete table</button>
        </div>
      )}
    </div>
  )
}

/** Keeps a language that isn't in the menu, such as one typed into the file by hand. */
function OtherLanguage({ value }: { value?: string }) {
  if (!value || LANGUAGES.some(([known]) => known === value)) return null
  return <option value={value}>{value}</option>
}

function LinkOptions({ editor, autoFocus, onDone }: { editor: Editor; autoFocus: boolean; onDone: () => void }) {
  const current: string = editor.getAttributes('link').href ?? ''
  const [address, setAddress] = useState(current)

  const apply = () => {
    let href = address.trim()
    if (!href) return
    // "example.com" on its own would be treated as a page on this site
    if (!/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(href)) href = `https://${href}`
    const chain = editor.chain().focus().extendMarkRange('link')
    if (editor.state.selection.empty && !current) {
      chain.insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run()
    } else {
      chain.setLink({ href }).run()
    }
    onDone()
  }

  return (
    <form className="toolbar-row options" onSubmit={(e) => { e.preventDefault(); apply() }}>
      <label className="grow">
        Link to
        <input
          value={address}
          autoFocus={autoFocus}
          placeholder="https://"
          onChange={(e) => setAddress(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            onDone()
            editor.commands.focus()
          }}
        />
      </label>
      <button type="submit">Apply</button>
      {current && (
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().extendMarkRange('link').unsetLink().run()
            onDone()
          }}
        >
          Remove link
        </button>
      )}
    </form>
  )
}

interface ImageOptionsProps {
  editor: Editor
  takeFocus: boolean
  onFocused: () => void
}

function ImageOptions({ editor, takeFocus, onFocused }: ImageOptionsProps) {
  const caption = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!takeFocus) return
    caption.current?.focus()
    onFocused()
  }, [takeFocus, onFocused])

  const { alt, title } = editor.getAttributes('image')
  const update = (attributes: { alt?: string; title?: string | null }) =>
    editor.commands.updateAttributes('image', attributes)

  /** Moves on to the text below the photo, adding a paragraph if there isn't one. */
  const continueBelow = () => {
    const { to } = editor.state.selection
    const next = editor.state.doc.resolve(to).nodeAfter
    const chain = editor.chain()
    if (!next?.isTextblock) chain.insertContentAt(to, { type: 'paragraph' })
    chain.setTextSelection(to + 1).focus().run()
  }

  return (
    <form className="toolbar-row options" onSubmit={(e) => { e.preventDefault(); continueBelow() }}>
      <label className="grow">
        Caption
        <input
          ref={caption}
          value={title ?? ''}
          placeholder="Optional, shown under the photo"
          onChange={(e) => update({ title: e.target.value || null })}
        />
      </label>
      <label className="grow">
        Description
        <input
          value={alt ?? ''}
          placeholder="What it shows, for screen readers"
          onChange={(e) => update({ alt: e.target.value })}
        />
      </label>
      <button type="button" onClick={() => editor.chain().focus().deleteSelection().run()}>
        Remove
      </button>
      <button type="submit">Done</button>
    </form>
  )
}
