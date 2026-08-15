import type Article from '#models/article'
import { ARTICLE_READ_FIELDS } from '#models/article'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class ArticleTransformer extends BaseTransformer<Article> {
  toObject() {
    return this.pick(this.resource, ARTICLE_READ_FIELDS)
  }
}
