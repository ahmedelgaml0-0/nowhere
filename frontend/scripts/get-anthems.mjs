// Downloads the full recordings listed in anthem-sources.json into /anthem-sources, which git ignores.
// Run it from the frontend folder: node scripts/get-anthems.mjs
// Safe to stop and run again: anything already downloaded is skipped.
// "from" and "to" in the list are the seconds each clip in public/anthems was cut from.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

const OUT = new URL('../../anthem-sources/', import.meta.url)
const API = 'https://commons.wikimedia.org/w/api.php'
// Wikimedia asks every script to say who it is.
const HEADERS = { 'User-Agent': 'NowhereMap/1.0 (https://github.com/ahmedelgaml0-0/nowhere)' }
const TITLES_PER_REQUEST = 20 // few enough to keep the web address short
const TRIES = 5

const sha1 = (data) => createHash('sha1').update(data).digest('hex')

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    let problem
    try {
      const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(120_000) })
      if (response.ok) return Buffer.from(await response.arrayBuffer())
      problem = `status ${response.status}`
      const worthRetrying = response.status === 429 || response.status >= 500
      if (!worthRetrying) throw Object.assign(new Error(problem), { final: true })
      if (attempt < TRIES) await wait(1000 * (Number(response.headers.get('retry-after')) || 0))
    } catch (error) {
      if (error.final) throw error
      problem = error.message
    }
    if (attempt === TRIES) throw new Error(problem)
    await wait(1000 * 2 ** attempt) // wait longer each time, so a busy server gets room to recover
  }
}

// Address, fingerprint, licence and categories of every file, so each one can be checked before it's used.
async function describe(titles) {
  const found = new Map()
  let more = {}
  do {
    const query = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      titles: titles.map((title) => `File:${title}`).join('|'),
      prop: 'imageinfo|categories',
      iiprop: 'url|sha1|size|extmetadata',
      cllimit: 'max',
      ...more,
    })
    const reply = JSON.parse(await get(`${API}?${query}`))
    if (!reply.query) throw new Error(reply.error?.info ?? 'unexpected reply from Wikimedia')
    for (const page of reply.query.pages) {
      const title = page.title.replace(/^File:/, '')
      const file = found.get(title) ?? { categories: [] }
      if (page.imageinfo) file.info = page.imageinfo[0]
      file.categories.push(...(page.categories ?? []).map((c) => c.title.replace(/^Category:/, '')))
      found.set(title, file)
    }
    more = reply.continue
  } while (more)
  return found
}

const sources = Object.entries(JSON.parse(await readFile(new URL('anthem-sources.json', import.meta.url), 'utf8')))
await mkdir(OUT, { recursive: true })

console.log(`Asking Wikimedia about ${sources.length} recordings…`)
const files = new Map()
for (let i = 0; i < sources.length; i += TITLES_PER_REQUEST) {
  const titles = sources.slice(i, i + TITLES_PER_REQUEST).map(([, source]) => source.file)
  for (const [title, file] of await describe(titles)) files.set(title, file)
}

const details = {}
const failed = []
let downloaded = 0
for (const [index, [id, { file: title }]] of sources.entries()) {
  const label = `${String(index + 1).padStart(3)}/${sources.length}  ${id}`
  const { info, categories } = files.get(title.normalize('NFC')) ?? {}
  if (!info) {
    failed.push(`${id}: no file called "${title}"`)
    console.log(`${label}  not found`)
    continue
  }

  const name = `${id}${extname(title).toLowerCase()}`
  const target = new URL(name, OUT)
  details[id] = { file: name, title, page: info.descriptionurl, sha1: info.sha1, categories, about: info.extmetadata }

  const existing = await readFile(target).catch(() => null)
  if (existing && sha1(existing) === info.sha1) {
    console.log(`${label}  already here`)
    continue
  }
  try {
    const data = await get(info.url)
    // A wrong or half-finished file is worse than none.
    if (sha1(data) !== info.sha1) throw new Error("the download doesn't match Wikimedia's fingerprint")
    await writeFile(target, data)
    downloaded++
    console.log(`${label}  ${(data.length / 1e6).toFixed(1)} MB`)
    await wait(300) // one at a time, with a pause: it's a free service
  } catch (error) {
    failed.push(`${id}: ${error.message}`)
    console.log(`${label}  failed`)
  }
}

await writeFile(new URL('details.json', OUT), JSON.stringify(details, null, 2))
console.log(`\nDone. ${downloaded} downloaded, ${sources.length - downloaded - failed.length} already here, ${failed.length} failed.`)
if (failed.length) {
  console.log(failed.map((line) => `  ${line}`).join('\n'))
  console.log('Run it again to retry the ones that failed.')
  process.exitCode = 1
}
