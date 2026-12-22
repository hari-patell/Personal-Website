export interface PostSummary {
  file: string
  slug: string
  title: string
  date: string
  draft: boolean
  /** Set when the file can't be read as a post */
  error?: string
}

export interface SavedPost {
  file: string
  slug: string
  version: string
}

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

async function request<T>(method: string, route: string, body?: BodyInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/__editor/${route}`, { method, body, headers: { 'X-Blog-Editor': '1' } })
  } catch {
    throw new ApiError(0, "Can't reach the editor. Is `npm run write` still running?")
  }
  const data = await response.json()
  if (!response.ok) throw new ApiError(response.status, data.error)
  return data
}

export const listPosts = () => request<PostSummary[]>('GET', 'posts')

export const readPost = (file: string) =>
  request<SavedPost & { content: string }>('GET', `post?file=${encodeURIComponent(file)}`)

export const savePost = (post: { file: string | null; version: string | null; content: string }) =>
  request<SavedPost>('PUT', 'post', JSON.stringify(post))

const MAX_IMAGE_WIDTH = 1600
const KEPT_AS_IS = ['image/gif', 'image/avif']

/** Shrinks oversized photos, and re-encodes them so they don't carry location data. */
async function prepareImage(file: File): Promise<{ name: string; data: Blob }> {
  if (KEPT_AS_IS.includes(file.type)) return { name: file.name, data: file }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error(`Your browser can't open ${file.name}. Try exporting it as a JPEG first.`)
  }
  const scale = Math.min(1, MAX_IMAGE_WIDTH / bitmap.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  // PNG keeps screenshots sharp and transparency intact; photos become JPEGs
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
  const data = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.85))
  if (!data) throw new Error(`Couldn't process ${file.name}`)
  const name = file.name.replace(/\.[^.]*$/, '') + (type === 'image/png' ? '.png' : '.jpg')
  return { name, data }
}

export async function uploadImage(file: File): Promise<string> {
  const { name, data } = await prepareImage(file)
  const { src } = await request<{ src: string }>(
    'POST',
    `image?name=${encodeURIComponent(name)}`,
    data,
  )
  return src
}
