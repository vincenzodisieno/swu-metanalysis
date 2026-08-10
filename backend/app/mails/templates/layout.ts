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

export type MailContent = {
  heading: string
  /** One paragraph per entry; each is escaped. */
  paragraphs: string[]
  action: { label: string; url: string }
  /** Shown under the button, for the client that will not open one. */
  footer: string[]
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

  return `<!doctype html>
<html lang="it">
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
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">
                  <tr>
                    <td style="border-radius:8px;background:${ACCENT}">
                      <a href="${escape(content.action.url)}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none">${escape(content.action.label)}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 16px;font-size:12px;line-height:1.5;color:${MUTED};word-break:break-all">${escape(content.action.url)}</p>
                ${footer}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

/** The same message for a client that refuses HTML, in the same order. */
export function renderMailText(content: MailContent): string {
  return [
    content.heading,
    '',
    ...content.paragraphs,
    '',
    `${content.action.label}: ${content.action.url}`,
    '',
    ...content.footer,
  ].join('\n')
}
