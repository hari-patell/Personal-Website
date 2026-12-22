/// <reference types="vite/client" />

declare module 'virtual:posts' {
  const posts: import('./types').Post[]
  export default posts
}
