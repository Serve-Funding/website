import type { ReactNode } from 'react'

const LINK_MARKUP = /\[\[([^|\]]+)\|([^\]]+)\]\]/g

/** Renders glossary text, turning [[slug|words]] into an in-page link to that term. */
export function GlossaryText({ text }: { text: string }) {
  const nodes: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(LINK_MARKUP)) {
    const start = m.index ?? 0
    if (start > last) nodes.push(text.slice(last, start))
    nodes.push(
      <a
        key={start}
        href={`#${m[1]}`}
        className="text-brand-primary underline decoration-brand-secondary underline-offset-2 hover:text-brand-dark"
      >
        {m[2]}
      </a>,
    )
    last = start + m[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return <>{nodes}</>
}
