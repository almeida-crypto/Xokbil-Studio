import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const repo = path.resolve(import.meta.dirname, '../..')
const css = fs.readFileSync(path.join(repo, 'front/src/styles.css'), 'utf8')
const theme = fs.readFileSync(path.join(repo, 'app/src/ui/theme.ts'), 'utf8')

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
const block = (source: string, start: string, end: string) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)))

for (const [mode, selector] of [['light', ':root {'], ['dark', '[data-theme="dark"] {']] as const) {
  test(`la app nativa usa los mismos colores que la web (${mode})`, () => {
    const web = block(css, selector, '\n}')
    const colors = [...block(theme, `  ${mode}: {`, '\n  },').matchAll(/(\w+): '(#[0-9A-F]{6})'/g)]
    assert.ok(colors.length > 15)
    for (const [, name, value] of colors) {
      assert.ok(web.includes(`--${kebab(name)}: ${value};`), `${name} (${value}) no coincide con --${kebab(name)}`)
    }
  })
}
