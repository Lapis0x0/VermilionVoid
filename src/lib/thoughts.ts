import { getCollection, type CollectionEntry } from "astro:content"
import MarkdownIt from "markdown-it"
import cjkFriendly from "markdown-it-cjk-friendly"

export type ThoughtEntry = CollectionEntry<"thoughts">

// 让「。**对」这类中文标点旁的加粗能正常闭合
const md = new MarkdownIt().use(cjkFriendly)

const formatDate = (date?: Date) => {
  if (!date) return ""
  // 按北京时间取日期：flomo 同步的偶得带具体时刻，UTC 截取会把凌晨的条目算到前一天
  return date.toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" })
}

const stripHtml = (html: string) => {
  const withBreaks = html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
  const text = withBreaks.replace(/<[^>]*>/g, "")
  return text.replace(/\n\s*\n+/g, "\n").trim()
}

const truncateText = (text: string, maxLength: number) => {
  if (text.length <= maxLength) return text
  const slice = text.slice(0, Math.max(0, maxLength)).replace(/\s+$/g, "")
  return `${slice}...`
}

export async function getSortedThoughts(): Promise<ThoughtEntry[]> {
  const allThoughts = await getCollection("thoughts")

  const sorted = allThoughts.sort((a: ThoughtEntry, b: ThoughtEntry) => {
    const dateA = new Date(a.data.published)
    const dateB = new Date(b.data.published)
    return dateA > dateB ? -1 : 1
  })

  return sorted
}

export const toThoughtMeta = (thought: ThoughtEntry) => {
  const tags = thought.data.tags?.length ? thought.data.tags : []
  const body = typeof thought.body === "string" ? thought.body : ""
  const content = md.render(body)

  return {
    slug: thought.id,
    title: thought.data.title,
    content,
    date: formatDate(thought.data.published),
    tags,
  }
}

export const toThoughtPreview = (thought: ThoughtEntry, maxLength = 96) => {
  const body = typeof thought.body === "string" ? thought.body : ""
  const content = md.render(body)
  const text = stripHtml(content)

  return {
    slug: thought.id,
    title: thought.data.title,
    date: formatDate(thought.data.published),
    excerpt: truncateText(text, maxLength),
  }
}

export const buildThoughtsTags = (thoughts: { tags: string[] }[]) => {
  return Array.from(new Set(thoughts.flatMap((t) => t.tags || []))).sort((a, b) =>
    a.localeCompare(b),
  )
}
