/**
 * Minimal, safe Markdown renderer for notes (no HTML injection:
 * everything renders as React text nodes). Supports headings,
 * bold, italic, inline code, code blocks, lists and blockquotes —
 * the subset the note editor advertises.
 */
function renderInline(text, keyPrefix) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g)
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`
    if (part.startsWith('**') && part.endsWith('**'))
      return <strong key={key} className="font-semibold">{part.slice(2, -2)}</strong>
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2)
      return <em key={key}>{part.slice(1, -1)}</em>
    if (part.startsWith('`') && part.endsWith('`'))
      return <code key={key} className="bg-gray-100 rounded px-1 py-0.5 text-[0.85em] font-mono">{part.slice(1, -1)}</code>
    return part
  })
}

export default function Markdown({ text = '' }) {
  const lines = String(text).split('\n')
  const blocks = []
  let list = null
  let code = null

  const flushList = () => {
    if (list) { blocks.push({ type: list.ordered ? 'ol' : 'ul', items: list.items }); list = null }
  }

  lines.forEach((line) => {
    if (line.trim().startsWith('```')) {
      if (code) { blocks.push({ type: 'code', text: code.join('\n') }); code = null }
      else { flushList(); code = [] }
      return
    }
    if (code) { code.push(line); return }
    const heading = line.match(/^(#{1,3})\s+(.*)$/)
    const bullet = line.match(/^\s*[-*]\s+(.*)$/)
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (heading) {
      flushList()
      blocks.push({ type: `h${heading[1].length}`, text: heading[2] })
    } else if (bullet || numbered) {
      const ordered = !!numbered
      if (!list || list.ordered !== ordered) { flushList(); list = { ordered, items: [] } }
      list.items.push((bullet || numbered)[1])
    } else if (line.trim().startsWith('> ')) {
      flushList()
      blocks.push({ type: 'quote', text: line.trim().slice(2) })
    } else if (line.trim() === '') {
      flushList()
    } else {
      flushList()
      blocks.push({ type: 'p', text: line })
    }
  })
  flushList()
  if (code) blocks.push({ type: 'code', text: code.join('\n') })

  return (
    <div className="text-sm text-gray-700 leading-relaxed space-y-2">
      {blocks.map((b, i) => {
        if (b.type === 'h1') return <h3 key={i} className="text-base font-semibold text-gray-900">{renderInline(b.text, i)}</h3>
        if (b.type === 'h2') return <h4 key={i} className="text-sm font-semibold text-gray-900">{renderInline(b.text, i)}</h4>
        if (b.type === 'h3') return <h5 key={i} className="text-sm font-medium text-gray-800">{renderInline(b.text, i)}</h5>
        if (b.type === 'code') return <pre key={i} className="bg-gray-900 text-gray-100 rounded-lg p-3 text-xs font-mono overflow-x-auto whitespace-pre-wrap">{b.text}</pre>
        if (b.type === 'quote') return <blockquote key={i} className="border-l-2 border-sage-300 pl-3 text-gray-500 italic">{renderInline(b.text, i)}</blockquote>
        if (b.type === 'ul') return <ul key={i} className="list-disc pl-5 space-y-1">{b.items.map((it, j) => <li key={j}>{renderInline(it, `${i}-${j}`)}</li>)}</ul>
        if (b.type === 'ol') return <ol key={i} className="list-decimal pl-5 space-y-1">{b.items.map((it, j) => <li key={j}>{renderInline(it, `${i}-${j}`)}</li>)}</ol>
        return <p key={i}>{renderInline(b.text, i)}</p>
      })}
    </div>
  )
}
