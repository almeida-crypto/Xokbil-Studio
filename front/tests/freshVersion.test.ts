import assert from 'node:assert/strict'
import test from 'node:test'
import { shouldReload } from '../src/lib/freshVersion.ts'

test('recarga una vez al publicarse una versión nueva y no entra en ciclo', () => {
  const now = 1_000_000
  assert.equal(shouldReload(0, now, true), true)
  assert.equal(shouldReload(now - 5_000, now, true), false)
  assert.equal(shouldReload(now - 61_000, now, true), true)
})

test('sin conexión no recarga', () => {
  assert.equal(shouldReload(0, 1_000_000, false), false)
})
