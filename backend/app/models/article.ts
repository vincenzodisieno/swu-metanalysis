import { ArticleSchema } from '#database/schema'

export default class Article extends ArticleSchema {}

export const ARTICLE_READ_FIELDS = [
  'id',
  'locale',
  'slug',
  'title',
  'description',
  'url',
  'publishedAt',
] as const
