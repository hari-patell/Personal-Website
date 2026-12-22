import { lazy, Suspense, useEffect, useRef } from 'react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { Analytics } from '@vercel/analytics/react'
import Navigation from './components/Navigation'
import Hero from './components/Hero'
import About from './components/About'
import Skills from './components/Skills'
import Experience from './components/Experience'
import Projects from './components/Projects'
import Footer from './components/Footer'
import { IntroProvider, useIntro } from './contexts/IntroContext'

// Loaded only on blog pages, so posts don't weigh down the homepage
const Blog = lazy(() => import('./components/Blog'))

const sections = ['home', 'about', 'skills', 'experience', 'projects']

function AppContent() {
  const { phase } = useIntro()
  const introActive = phase === 'enter' || phase === 'swirl'
  // Whether this page load actually played the intro — if so, the nav fades in
  // when it appears instead of snapping. Skipped intros keep the nav instant.
  const introRan = useRef(introActive).current

  // Lock body scroll during the intro so users can't peek at sections below
  useEffect(() => {
    document.body.style.overflow = introActive ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [introActive])

  // Links from the blog point at sections, e.g. /#projects. The browser looks
  // for them before React has rendered, so scroll there once they exist.
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
  }, [])

  return (
    <div className="relative min-h-screen w-full bg-cream-100 dark:bg-darkBg text-stone-900 dark:text-cream-100 font-sans overflow-x-hidden">
      {/* Hide nav during intro (display:none on wrapper suppresses fixed
          children); the fade-in animation starts when it leaves display:none.
          The animated opacity makes the wrapper a stacking context, which
          would trap the nav's z-50 beneath the page — so the wrapper carries
          z-50 itself. */}
      <div className={introActive ? 'hidden' : introRan ? 'nav-intro-reveal relative z-50' : ''}>
        <Navigation sections={sections} />
      </div>
      <main>
        <Hero />
        <About />
        <Skills />
        <Experience />
        <Projects />
      </main>
      <Footer />
      <SpeedInsights />
      <Analytics />
    </div>
  )
}

function BlogContent({ slug }: { slug: string }) {
  return (
    <div className="relative min-h-screen w-full flex flex-col bg-cream-100 dark:bg-darkBg text-stone-900 dark:text-cream-100 font-sans overflow-x-hidden">
      <Navigation sections={sections} isBlog />
      <main className="flex-1 w-full max-w-2xl mx-auto px-6 pt-32 sm:pt-40 pb-12">
        <Suspense fallback={null}>
          <Blog slug={slug} />
        </Suspense>
      </main>
      <Footer />
      <SpeedInsights />
      <Analytics />
    </div>
  )
}

export default function App() {
  // Pages are separate documents joined by ordinary links, so the path never
  // changes while the app is running
  const blogPath = /^\/blog(?:\/(.*?))?\/*$/.exec(window.location.pathname)
  if (blogPath) return <BlogContent slug={blogPath[1] ?? ''} />

  return (
    <IntroProvider>
      <AppContent />
    </IntroProvider>
  )
}
