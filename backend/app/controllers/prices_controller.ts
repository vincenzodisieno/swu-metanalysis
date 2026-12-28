import CurrencyManager from '#managers/currency_manager'

export default class PricesController {
  /** What the site converts prices with; see CurrencyManager. */
  async rates() {
    return { data: await new CurrencyManager().rates() }
  }
}
