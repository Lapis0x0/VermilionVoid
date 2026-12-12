"use client"

import { useEffect, useRef, useState, useCallback } from "react"

// Phrase markup: [..] = highlighted, {..} = shown only on sm+ (one-line layout),
// / = line break on phones (two-line layout). Every phrase gets exactly one /,
// so the phone heading is always two lines and never changes height.
const phraseSources = [
  "探求 AI 的/[边界]",
  "且造榜来{\u2002}/且[刷榜去]",
  "认可的[表征]/不等于认可本身",
  "真实不会/[自动]呈现",
  "被用到的{\u2002}/一定[读得到]",
  "指着混沌说{\u2002}/这里有[一道题]",
]

type Segment = { text: string; kind: "plain" | "hl" | "desk" | "br" }

const parsePhrase = (src: string): Segment[] =>
  [...src.matchAll(/\[([^\]]+)\]|\{([^}]+)\}|(\/)|([^[{/]+)/g)].map((m) =>
    m[1] !== undefined
      ? { text: m[1], kind: "hl" }
      : m[2] !== undefined
        ? { text: m[2], kind: "desk" }
        : m[3] !== undefined
          ? { text: "\n", kind: "br" }
          : { text: m[4], kind: "plain" },
  )

const phrases = phraseSources.map(parsePhrase)
const fullTextOf = (segs: Segment[]) => segs.map((s) => s.text).join("")

// Rough rendered width in em: CJK / full-width = 1, ASCII ≈ 0.62, space ≈ 0.3,
// en space (\u2002) = 0.5.
const widthEm = (s: string) =>
  [...s].reduce(
    (w, ch) => w + (ch === " " ? 0.3 : ch === "\u2002" ? 0.5 : /[\x21-\x7e]/.test(ch) ? 0.62 : 1),
    0,
  )

// The heading never wraps on its own. Size it so the longest line (+ cursor)
// fits ~88% of the viewport. One size for all phrases so it doesn't jump.
// sm+: whole phrase on one line, capped at 96px and to fit max-w-6xl (1152px).
const desktopEm =
  Math.max(...phrases.map((segs) => widthEm(segs.filter((s) => s.kind !== "br").map((s) => s.text).join("")))) + 0.3
const heroFontSize = `min(${(88 / desktopEm).toFixed(2)}vw, ${Math.min(96, Math.floor(1120 / desktopEm))}px)`
// Phones: two lines, sized by the longest line, capped at 52px.
const mobileEm =
  Math.max(
    ...phrases.flatMap((segs) =>
      segs
        .filter((s) => s.kind !== "desk")
        .map((s) => s.text)
        .join("")
        .split("\n")
        .map(widthEm),
    ),
  ) + 0.3
const heroFontSizeMobile = `min(${(88 / mobileEm).toFixed(2)}vw, 52px)`

export function Hero() {
  const [mounted, setMounted] = useState(false)
  const [phraseIndex, setPhraseIndex] = useState(0)
  const [displayText, setDisplayText] = useState("")
  const [isDeleting, setIsDeleting] = useState(false)
  // Pause the typewriter loop when the hero is offscreen or the tab is hidden;
  // otherwise the setTimeout chain keeps re-rendering React state while the
  // user reads other parts of the home page.
  const [isActive, setIsActive] = useState(true)
  const sectionRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) setIsActive(false)
      else if (sectionRef.current) {
        const rect = sectionRef.current.getBoundingClientRect()
        setIsActive(rect.bottom > 0 && rect.top < window.innerHeight)
      }
    }
    document.addEventListener("visibilitychange", onVisibility)

    let observer: IntersectionObserver | null = null
    if (sectionRef.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            setIsActive(entry.isIntersecting && !document.hidden)
          }
        },
        { threshold: 0 },
      )
      observer.observe(sectionRef.current)
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      observer?.disconnect()
    }
  }, [])

  const getTypeSpeed = useCallback(() => {
    // Random variation for natural typing rhythm (50-90ms)
    return 50 + Math.random() * 40
  }, [])

  const getDeleteSpeed = useCallback(() => {
    // Faster, more consistent deletion (25-40ms)
    return 25 + Math.random() * 15
  }, [])

  const innerTimerRef = useRef<number | null>(null)

  const typeWriter = useCallback(() => {
    const fullText = fullTextOf(phrases[phraseIndex])

    if (innerTimerRef.current !== null) {
      window.clearTimeout(innerTimerRef.current)
      innerTimerRef.current = null
    }

    if (!isDeleting) {
      if (displayText.length < fullText.length) {
        innerTimerRef.current = window.setTimeout(() => {
          setDisplayText(fullText.slice(0, displayText.length + 1))
        }, getTypeSpeed())
      } else {
        innerTimerRef.current = window.setTimeout(() => setIsDeleting(true), 1500)
      }
    } else {
      if (displayText.length > 0) {
        innerTimerRef.current = window.setTimeout(() => {
          setDisplayText(displayText.slice(0, -1))
        }, getDeleteSpeed())
      } else {
        setIsDeleting(false)
        setPhraseIndex((prev) => (prev + 1) % phrases.length)
      }
    }
  }, [displayText, isDeleting, phraseIndex, getTypeSpeed, getDeleteSpeed])

  useEffect(() => {
    if (!mounted || !isActive) return
    const timer = window.setTimeout(typeWriter, 50)
    return () => {
      window.clearTimeout(timer)
      if (innerTimerRef.current !== null) {
        window.clearTimeout(innerTimerRef.current)
        innerTimerRef.current = null
      }
    }
  }, [mounted, isActive, typeWriter])

  const renderText = () => {
    let remaining = displayText.length
    return phrases[phraseIndex].map((seg, i) => {
      if (remaining <= 0) return null
      const text = seg.text.slice(0, remaining)
      remaining -= seg.text.length
      switch (seg.kind) {
        case "br":
          return <br key={i} className="sm:hidden" />
        case "desk":
          return <span key={i} className="hidden sm:inline">{text}</span>
        case "hl":
          return <span key={i} className="text-primary">{text}</span>
        default:
          return <span key={i}>{text}</span>
      }
    })
  }

  const handleBrowseClick = useCallback((event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    const target = document.getElementById("home-main")
    if (!target) return
    target.scrollIntoView({ behavior: "smooth", block: "start" })
    if (history.replaceState) {
      history.replaceState({}, "", "#home-main")
    }
  }, [])

  return (
    <section ref={sectionRef} className="relative min-h-[100svh] flex items-center justify-center px-6 bg-surface-subtle">
      <div className="max-w-6xl mx-auto text-center">
        <div
          className={`transition-all duration-1000 ease-out ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <p className="text-[0.65rem] sm:text-xs tracking-[0.4em] text-muted-foreground/60 uppercase mb-8">
            Boundary of Thought
          </p>

          <h1
            className="font-sans font-bold tracking-tight text-foreground leading-[1.3] sm:leading-[1.1] mb-8 min-h-[2.6em] sm:min-h-[1.2em] whitespace-nowrap text-[length:var(--hero-fs-m)] sm:text-[length:var(--hero-fs)]"
            style={{ "--hero-fs": heroFontSize, "--hero-fs-m": heroFontSizeMobile } as React.CSSProperties}
          >
            {renderText()}
            <span
              className="hero-cursor inline-block w-[0.08em] h-[0.9em] bg-foreground align-middle rounded-sm ml-[0.1em] -translate-y-[0.05em]"
            />
          </h1>

          <blockquote className="max-w-xl mx-auto mb-10">
            <p className="text-content-secondary text-base sm:text-lg leading-relaxed italic">
              「我不知道我在想什么，直到我读到我写的东西。」
            </p>
            <footer className="mt-2 text-sm text-muted-foreground/70">
              —— Flannery O'Connor
            </footer>
          </blockquote>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="#home-main"
              onClick={handleBrowseClick}
              className="group flex items-center gap-2 px-8 py-3 bg-foreground text-background rounded-full font-medium text-sm hover:bg-foreground/90 transition-all duration-300"
            >
              浏览文章
              <svg
                className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </a>
            <a
              href="/about/"
              className="px-8 py-3 border border-border rounded-full font-medium text-sm text-foreground hover:border-foreground/40 transition-all duration-300"
            >
              关于我
            </a>
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2">
        <div className="w-px h-12 bg-gradient-to-b from-border to-transparent relative">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-primary animate-bounce" />
        </div>
      </div>
    </section>
  )
}
