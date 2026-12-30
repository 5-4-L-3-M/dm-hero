/** The kind of document that is a letter or a page of a book: something players could read. Everything else is the DM's own. */
export const PAGE = 'page'
export const isPage = (d: { document_type?: string | null, file_type?: string | null }) => d.document_type === PAGE && d.file_type !== 'pdf'

/** "Page 3: The smith [Hold] (about Bo)" → its name, a tag and what's left. The DM's title, as typed, stays what it is. */
export function pageTitle(title: string): { name: string, tag: string, more: string } {
  const m = /^(.*?\S)\s*\[([^\]]+)\]\s*(.*)$/.exec(title)
  return m ? { name: m[1]!, tag: m[2]!, more: m[3]!.replace(/^\((.*)\)$/, '$1') } : { name: title, tag: '', more: '' }
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const inline = (s: string) => escape(s)
  .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '<b>$2</b>')
  .replace(/~~(?=\S)(.+?)(?<=\S)~~/g, '<s>$1</s>')
  .replace(/(?<![\w*])\*(?=\S)(.+?)(?<=\S)\*(?![\w*])/g, '<i>$1</i>')
  .replace(/(?<!\w)_(?=\S)(.+?)(?<=\S)_(?!\w)/g, '<i>$1</i>')
  .replace(/`([^`]+)`/g, '$1')

/** The page's own words as safe HTML: links are only their name, pictures and hidden comments are left out */
export function pageHtml(text: string, nameOf: (id: number, type: string) => string | null = () => null): string {
  const plain = text.replace(/\r/g, '')
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?[a-z][^<>\n]*>/gi, '')
    .replace(/\{\{(\w+):(\d+)\}\}/g, (_m, type, id) => nameOf(Number(id), type) ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  const out: string[] = []
  let lines: string[] = []
  const close = () => {
    if (lines.length) out.push(`<p>${lines.join('<br>')}</p>`)
    lines = []
  }
  for (const raw of plain.split('\n')) {
    const line = raw.replace(/^(?:\s*>)+\s?/, '').trim()
    const head = /^#{1,6}\s+(.+)$/.exec(line)
    if (!line) close()
    else if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(line)) {
      close()
      out.push('<hr>')
    }
    else if (head) {
      close()
      out.push(`<h2>${inline(head[1]!)}</h2>`)
    }
    else lines.push(inline(line.replace(/^[-*+]\s+/, '• ')))
  }
  close()
  return out.join('')
}
