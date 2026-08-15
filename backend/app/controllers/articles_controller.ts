import ArticleManager from '#managers/article_manager'
import ArticleTransformer from '#transformers/article_transformer'
import { listArticlesValidator } from '#validators/article'
import type { HttpContext } from '@adonisjs/core/http'

export default class ArticlesController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listArticlesValidator)
    const manager = new ArticleManager()
    const articles = await manager.list(params)

    return serialize(ArticleTransformer.paginate(articles.all(), articles.getMeta()))
  }
}
