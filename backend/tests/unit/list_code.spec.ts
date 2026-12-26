import { test } from '@japa/runner'
import { decodeList, encodeList, type CodedList } from '#constants/list_code'

const LIST: CodedList = {
  leader: { id: 'SOR_010' },
  base: { id: 'SOR_022' },
  deck: [
    { id: 'SOR_046', count: 3 },
    { id: 'SOR_051', count: 2 },
    { id: 'SHD_007', count: 3 },
    { id: 'IC27_120', count: 1 },
  ],
  sideboard: [{ id: 'SHD_120', count: 1 }],
}

test.group('List code', () => {
  test('writes a list into an address and reads it back', ({ assert }) => {
    const code = encodeList(LIST)
    assert.equal(code, 'SOR-10~SOR-22~SOR-46.51x2_SHD-7_IC27-120x1~SHD-120x1')
    assert.equal(encodeURIComponent(code), code)
    assert.deepEqual(decodeList(code), LIST)
  })

  test('leaves out what a list does not have', ({ assert }) => {
    const bare = { ...LIST, leader: null, sideboard: [] }
    assert.equal(encodeList(bare), '~SOR-22~SOR-46.51x2_SHD-7_IC27-120x1')
    assert.deepEqual(decodeList(encodeList(bare)), bare)
  })

  test('refuses an address that was cut or made up', ({ assert }) => {
    for (const code of ['', 'SOR-10', 'SOR-10~SOR-22~SOR-', '<b>~x~y', 'a~b~c~d~e']) {
      assert.isNull(decodeList(code), code)
    }
  })
})
