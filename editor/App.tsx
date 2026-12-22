import { useCallback, useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { EditorState, NodeSelection } from '@tiptap/pm/state'
import { Plus } from 'lucide-react'
import { formatPostFile, parsePostFile, type PostFile } from '../blog-tools/post-file'
import { ApiError, listPosts, readPost, savePost, uploadImage, type PostSummary } from './api'
import { extensions } from './extensions'
import { rendersTheSame, toEditorHtml, toMarkdown } from './markdown'
import Toolbar from './Toolbar'

type Details = Omit<PostFile, 'body'>

/** Where the open post lives on disk. All null for a post that hasn't been saved. */
interface Source {
  file: string | null
  slug: string | null
  version: string | null
}

const UNSAVED: Source = { file: null, slug: null, version: null }

/** Roughly what fits on the link preview card */
const DESCRIPTION_LENGTH = 110

const today = () => {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const blankDetails = (): Details => ({ title: '', date: today(), description: '', draft: true })

/** Selects the last photo with this address, which is the one just added. */
function selectImage(editor: Editor, src: string) {
  let found = -1
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'image' && node.attrs.src === src) found = pos
  })
  if (found >= 0) editor.commands.setNodeSelection(found)
}

const openFileInUrl = () => decodeURIComponent(window.location.hash.slice(1))

export default function App() {
  const [posts, setPosts] = useState<PostSummary[]>([])
  const [source, setSource] = useState<Source>(UNSAVED)
  const [details, setDetails] = useState<Details>(blankDetails)
  const [savedContent, setSavedContent] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  /** Set when the open file has formatting this editor would lose */
  const [lockedReason, setLockedReason] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  /** The photo that was just added, whose caption box should take the cursor */
  const [newImage, setNewImage] = useState('')

  const forgetNewImage = useCallback(() => setNewImage(''), [])

  const addImages = useCallback(async (editor: Editor, files: File[], position?: number) => {
    setProblem('')
    for (const file of files) {
      setMessage(`Adding ${file.name}…`)
      try {
        const src = await uploadImage(file)
        const { selection, doc } = editor.state
        // Go after a selected photo rather than replacing it
        const at = Math.min(position ?? selection.to, doc.content.size)
        position = undefined
        editor.commands.insertContentAt(at, { type: 'image', attrs: { src, alt: '' } })
        selectImage(editor, src)
        setNewImage(src)
      } catch (error) {
        setProblem((error as Error).message)
      }
    }
    setMessage('')
  }, [])

  // The paste and drop handlers are set up before the editor exists
  const editorRef = useRef<Editor | null>(null)
  const takeImages = (files: FileList | undefined, position?: number) => {
    const images = [...(files ?? [])].filter((file) => file.type.startsWith('image/'))
    if (!images.length || !editorRef.current) return false
    addImages(editorRef.current, images, position)
    return true
  }

  const editor = useEditor({
    extensions,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: { class: 'post-body', 'aria-label': 'Post' },
      handlePaste: (_view, event) => {
        // Copied web pages and documents carry text too; let those paste normally
        if (event.clipboardData?.getData('text/html')) return false
        return takeImages(event.clipboardData?.files)
      },
      handleTextInput: (view, _from, _to, text) => {
        // Typing with a photo selected starts a paragraph below instead of replacing it
        const { selection } = view.state
        if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'image') return false
        editorRef.current?.commands.insertContentAt(selection.to, {
          type: 'paragraph',
          content: [{ type: 'text', text }],
        })
        return true
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY })
        const taken = takeImages(event.dataTransfer?.files, at?.pos)
        if (taken) event.preventDefault()
        return taken
      },
    },
  })
  editorRef.current = editor

  const content = formatPostFile({ ...details, body: toMarkdown(editor.state.doc) })
  const isDirty = !lockedReason && savedContent !== null && content !== savedContent

  const refreshPosts = useCallback(async () => {
    try {
      setPosts(await listPosts())
    } catch (error) {
      setProblem((error as Error).message)
    }
  }, [])

  /** Shows a post, or a blank one when `file` is empty. */
  const open = useCallback(async (file: string) => {
    setMessage('')
    setProblem('')
    try {
      let nextDetails = blankDetails()
      let nextSource = UNSAVED
      let body = ''
      if (file) {
        const { content: text, ...rest } = await readPost(file)
        ;({ body, ...nextDetails } = parsePostFile(text))
        nextSource = rest
      }
      editor.commands.setContent(toEditorHtml(body), { emitUpdate: false })
      // Start a fresh history, so undo can't bring back the previous post
      const { doc, plugins } = editor.state
      editor.view.updateState(EditorState.create({ doc, plugins }))
      const markdown = toMarkdown(editor.state.doc)
      setLockedReason(
        rendersTheSame(body, markdown)
          ? ''
          : `This post uses formatting the editor would lose. Edit content/blog/${file} by hand instead.`,
      )
      setDetails(nextDetails)
      setSource(nextSource)
      setSavedContent(formatPostFile({ ...nextDetails, body: markdown }))
      window.history.replaceState(null, '', file ? `#${encodeURIComponent(file)}` : window.location.pathname)
    } catch (error) {
      setProblem(file ? `${file}: ${(error as Error).message}` : (error as Error).message)
    }
  }, [editor])

  useEffect(() => {
    refreshPosts()
    open(openFileInUrl())
  }, [open, refreshPosts])

  useEffect(() => {
    editor.setEditable(!lockedReason)
  }, [editor, lockedReason])

  useEffect(() => {
    if (!isDirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  const switchTo = (file: string) => {
    if (isDirty && !window.confirm("This post has changes you haven't saved. Leave without saving?")) return
    open(file)
  }

  const save = async (overwrite = false) => {
    if (isSaving || lockedReason) return
    setMessage('')
    setProblem('')
    if (!details.title.trim()) return setProblem('Add a title before saving.')
    if (!details.date) return setProblem('Pick a date before saving.')
    setIsSaving(true)
    let changedOutside = false
    try {
      const saved = await savePost({
        file: source.file,
        version: overwrite ? null : source.version,
        content,
      })
      setSource(saved)
      setSavedContent(content)
      setMessage(`Saved to content/blog/${saved.file}`)
      window.history.replaceState(null, '', `#${encodeURIComponent(saved.file)}`)
      refreshPosts()
    } catch (error) {
      changedOutside = error instanceof ApiError && error.status === 409
      if (!changedOutside) setProblem((error as Error).message)
    }
    setIsSaving(false)
    if (changedOutside) {
      if (window.confirm('This file was changed outside the editor. Replace it with what you have here?')) {
        await save(true)
      } else {
        setProblem('Not saved: the file was changed outside the editor.')
      }
    }
  }

  // Always call the latest save, without re-adding the listener on every keystroke
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        saveRef.current()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const change = (changes: Partial<Details>) => setDetails((d) => ({ ...d, ...changes }))
  const extra = details.description.length - DESCRIPTION_LENGTH

  return (
    <div className="layout">
      <aside>
        <button type="button" className="new-post" onClick={() => switchTo('')}>
          <Plus /> New post
        </button>
        <nav aria-label="Posts">
          {posts.map((post) => (
            <button
              type="button"
              key={post.file}
              aria-current={post.file === source.file || undefined}
              onClick={() => switchTo(post.file)}
            >
              <span>{post.title}</span>
              <small>{post.error ? "Can't be read" : `${post.date}${post.draft ? ' · Draft' : ''}`}</small>
            </button>
          ))}
        </nav>
      </aside>

      <div className="workspace">
        <header>
          <p role="status" className={problem ? 'problem' : ''}>
            {problem || message || (isDirty ? 'Unsaved changes' : source.file ? `content/blog/${source.file}` : 'New post')}
          </p>
          {source.slug && (
            <>
              <a href={`/blog/${source.slug}`} target="_blank" rel="noreferrer">View page</a>
              <a href={`/blog/${source.slug}/preview.png`} target="_blank" rel="noreferrer">View link card</a>
            </>
          )}
          <button
            type="button"
            className="save"
            disabled={isSaving || !isDirty}
            onClick={() => save()}
          >
            Save
          </button>
        </header>

        <Toolbar
          editor={editor}
          newImage={newImage}
          onNewImageFocused={forgetNewImage}
          onAddImages={(files) => addImages(editor, files)}
        />

        <main>
          {lockedReason && <p className="locked">{lockedReason}</p>}
          <fieldset disabled={Boolean(lockedReason)}>
            <div className="meta">
              <label>
                Date
                <input type="date" value={details.date} onChange={(e) => change({ date: e.target.value })} />
              </label>
              <label>
                Status
                <select
                  value={details.draft ? 'draft' : 'ready'}
                  onChange={(e) => change({ draft: e.target.value === 'draft' })}
                >
                  <option value="draft">Draft: stays off the site</option>
                  <option value="ready">Ready: goes live when pushed</option>
                </select>
              </label>
            </div>
            <textarea
              className="title"
              aria-label="Title"
              placeholder="Title"
              rows={1}
              value={details.title}
              onChange={(e) => change({ title: e.target.value.replace(/\n/g, ' ') })}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                editor.commands.focus('start')
              }}
            />
            <textarea
              className="description"
              aria-label="Description"
              placeholder="One-line description, for the post list and link previews"
              rows={1}
              value={details.description}
              onChange={(e) => change({ description: e.target.value.replace(/\n/g, ' ') })}
            />
            {extra > 0 && (
              <p className="hint">{extra} characters over what usually fits on the link card</p>
            )}
          </fieldset>
          <EditorContent editor={editor} />
        </main>
      </div>
    </div>
  )
}
