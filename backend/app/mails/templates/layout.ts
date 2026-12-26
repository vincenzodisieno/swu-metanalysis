import type { SiteLanguage } from '#services/site_url'

/**
 * The shell every outgoing mail is rendered into.
 *
 * Written as a string rather than an Edge view on purpose: it is the only
 * template the app has, and adding a view engine to render one file would put
 * a second templating language in the repo for no reader's benefit.
 *
 * Table layout and inline styles are not carelessness - Outlook still ignores
 * `<style>` blocks in the head and has no flexbox - and there are no images,
 * so a client that blocks remote content still shows a complete message.
 */

const BACKGROUND = '#f4f5f7'
const SURFACE = '#ffffff'
const TEXT = '#1c2024'
const MUTED = '#6b7280'
const BORDER = '#e5e7eb'
/** The app's own teal, kept out of blue so nothing reads as an SWU aspect. */
const ACCENT = '#0d7c86'

/** A titled list of facts: the name of a thing, and what there is to say about it. */
export type MailSection = { title: string; rows: { name: string; detail: string }[] }

export type MailContent = {
  language: SiteLanguage
  heading: string
  /** One paragraph per entry; each is escaped. */
  paragraphs: string[]
  sections?: MailSection[]
  action: { label: string; url: string }
  /** Shown under the button, for the client that will not open one. */
  footer: string[]
  /** The way out, on every mail nobody has to receive. */
  unsubscribe?: { label: string; url: string }
}

const escape = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

export function renderMail(content: MailContent): string {
  const paragraphs = content.paragraphs
    .map(
      (text) =>
        `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${TEXT}">${escape(text)}</p>`
    )
    .join('')

  const footer = content.footer
    .map(
      (text) =>
        `<p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:${MUTED}">${escape(text)}</p>`
    )
    .join('')

  const sections = (content.sections ?? []).map(renderSection).join('')
  const unsubscribe = content.unsubscribe
    ? `<p style="margin:12px 0 0;font-size:12px;line-height:1.5"><a href="${escape(content.unsubscribe.url)}" style="color:${MUTED}">${escape(content.unsubscribe.label)}</a></p>`
    : ''

  return `<!doctype html>
<html lang="${content.language}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escape(content.heading)}</title>
  </head>
  <body style="margin:0;padding:24px 12px;background:${BACKGROUND};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:${SURFACE};border:1px solid ${BORDER};border-radius:12px">
            <tr>
              <td style="padding:32px 28px">
                <h1 style="margin:0 0 20px;font-size:20px;line-height:1.3;color:${TEXT}">${escape(content.heading)}</h1>
                ${paragraphs}
                ${sections}
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">
                  <tr>
                    <td style="border-radius:8px;background:${ACCENT}">
                      <a href="${escape(content.action.url)}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none">${escape(content.action.label)}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 16px;font-size:12px;line-height:1.5;color:${MUTED};word-break:break-all">${escape(content.action.url)}</p>
                ${footer}
                ${unsubscribe}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

function renderSection(section: MailSection): string {
  const rows = section.rows
    .map(
      (row) =>
        `<tr><td style="padding:8px 0;border-top:1px solid ${BORDER};font-size:15px;line-height:1.4;color:${TEXT}">${escape(row.name)}<br><span style="font-size:13px;color:${MUTED}">${escape(row.detail)}</span></td></tr>`
    )
    .join('')

  return `<h2 style="margin:24px 0 8px;font-size:16px;line-height:1.3;color:${TEXT}">${escape(section.title)}</h2>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`
}

/** The same message for a client that refuses HTML, in the same order. */
export function renderMailText(content: MailContent): string {
  const lines = [content.heading, '', ...content.paragraphs, '']
  for (const section of content.sections ?? []) {
    lines.push(section.title)
    for (const row of section.rows) lines.push(`- ${row.name}: ${row.detail}`)
    lines.push('')
  }
  lines.push(`${content.action.label}: ${content.action.url}`, '', ...content.footer)
  if (content.unsubscribe) {
    lines.push('', `${content.unsubscribe.label}: ${content.unsubscribe.url}`)
  }
  return lines.join('\n')
}
