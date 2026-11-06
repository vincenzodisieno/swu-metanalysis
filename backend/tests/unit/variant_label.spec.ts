import { test } from '@japa/runner'
import { variantLabel, type OfficialCard } from '#managers/card_manager'

const card = (serialCode: string, variants: string[] = []): OfficialCard => ({
  serialCode,
  variantTypes: { data: variants.map((name) => ({ attributes: { name } })) },
})

test.group('Reading a printing kind the publisher never named', () => {
  test('the Carbonite serialized of Secrets of Power, by colour', ({ assert }) => {
    assert.equal(variantLabel(card('06361125'), 'SEC'), 'Serialized Prestige Rose Gold')
    assert.equal(variantLabel(card('06371125'), 'SEC'), 'Serialized Prestige Gold')
  })

  test('a kind with a name keeps it, and a plain one stays plain', ({ assert }) => {
    assert.equal(
      variantLabel(card('06341125', ['Serialized Prestige']), 'SEC'),
      'Serialized Prestige'
    )
    assert.equal(variantLabel(card('06010045'), 'SEC'), 'Standard')
  })

  test('a promo set still reads its own code first', ({ assert }) => {
    assert.equal(variantLabel(card('P26880070'), 'P26'), 'RQ Event Pack')
  })
})
