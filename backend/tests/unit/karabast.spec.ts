import { test } from '@japa/runner'
import { karabastBase, karabastLeader, parseKarabastStats } from '#constants/karabast'
import { gameRateFor } from '#managers/practice_manager'

const HEADER = 'OpponentLeader,OpponentBase,Wins,Losses,WinPercentage'

test.group('Reading a Karabast export', () => {
  test('rows become archetypes in this site names', ({ assert }) => {
    const result = parseKarabastStats(
      [
        HEADER,
        '"Boba Fett | Any Methods Necessary","30hp-command-base",1,0,100',
        '"Doctor Hemlock | Emotion Has No Place Here","Data Vault",1,2,33',
      ].join('\r\n')
    )
    assert.isTrue(result.ok)
    if (!result.ok) return
    assert.deepEqual(result.records, [
      { leader: 'Boba Fett, Any Methods Necessary', base: 'Command', wins: 1, losses: 0, draws: 0 },
      {
        leader: 'Doctor Hemlock, Emotion Has No Place Here',
        base: 'Data Vault',
        wins: 1,
        losses: 2,
        draws: 0,
      },
    ])
  })

  test('Karabast base groups land on the common base archetypes', ({ assert }) => {
    assert.equal(karabastBase('30hp-vigilance-base'), 'Vigilance')
    assert.equal(karabastBase('28hp-command-force-base'), 'Command Force')
    assert.equal(karabastBase('27hp-aggression-aspectpenalty-base'), 'Aggression Splash')
    assert.equal(karabastBase('Lake Country'), 'Lake Country')
    assert.equal(karabastLeader('Mace Windu | Here With Backup'), 'Mace Windu, Here With Backup')
  })

  test('rows naming the same archetype are summed, draws read when present', ({ assert }) => {
    const result = parseKarabastStats(
      [
        'OpponentLeader,OpponentBase,Wins,Losses,Draws',
        '"Han Solo | Never Tell Me the Odds","30hp-cunning-base",2,1,1',
        '"Han Solo | Never Tell Me the Odds","30hp-cunning-base",1,0,0',
      ].join('\n')
    )
    assert.isTrue(result.ok)
    if (!result.ok) return
    assert.deepEqual(result.records, [
      { leader: 'Han Solo, Never Tell Me the Odds', base: 'Cunning', wins: 3, losses: 1, draws: 1 },
    ])
  })

  test('a file that is not the export is refused, an empty one too', ({ assert }) => {
    assert.deepEqual(parseKarabastStats('Leader,Base\nA,B'), { ok: false, reason: 'unreadable' })
    assert.deepEqual(parseKarabastStats(`${HEADER}\n`), { ok: false, reason: 'empty' })
    assert.deepEqual(parseKarabastStats('  \n'), { ok: false, reason: 'empty' })
  })
})

test.group('From match rates to game rates', () => {
  test('a best-of-three rate comes from a game rate closer to even', ({ assert }) => {
    assert.closeTo(gameRateFor(0.5), 0.5, 1e-6)
    const game = gameRateFor(0.56)
    assert.closeTo(game * game * (3 - 2 * game), 0.56, 1e-6)
    assert.isBelow(game, 0.56)
    assert.isAbove(game, 0.5)
  })
})
