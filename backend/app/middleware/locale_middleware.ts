import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import localeService, { resolveLocale } from '#services/locale_service'

export const LOCALE_HEADER = 'x-locale'

export default class LocaleMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const locale = resolveLocale(
      ctx.request.header(LOCALE_HEADER) ?? null,
      ctx.request.header('accept-language') ?? null
    )

    return localeService.runWithLocale(locale, () => next())
  }
}
