// Turns map-source.json into the two files the site loads. Run it after any change to the source: npm run build:map
import { readFile, writeFile } from 'node:fs/promises'
import { topology } from 'topojson-server'
import { presimplify } from 'topojson-simplify'

// The smallest bump worth keeping, as an area in map units². Bigger number, simpler shape.
const LIGHT = 1
const DETAILED = 0.1
const KEEP_WHOLE = 3000 // km²: countries smaller than this would lose their shape, so they stay as they are

// Which clock counts for countries with several: the capital's.
const CAPITAL_ZONES = {
  AR: 'America/Argentina/Buenos_Aires', AU: 'Australia/Sydney', BR: 'America/Sao_Paulo', CA: 'America/Toronto',
  CD: 'Africa/Kinshasa', CL: 'America/Santiago', CN: 'Asia/Shanghai', EC: 'America/Guayaquil', ES: 'Europe/Madrid',
  FM: 'Pacific/Pohnpei', FR: 'Europe/Paris', GL: 'America/Nuuk', ID: 'Asia/Jakarta', KI: 'Pacific/Tarawa',
  MN: 'Asia/Ulaanbaatar', MX: 'America/Mexico_City', NZ: 'Pacific/Auckland', PF: 'Pacific/Tahiti',
  PG: 'Pacific/Port_Moresby', PT: 'Europe/Lisbon', RU: 'Europe/Moscow', UA: 'Europe/Kyiv', US: 'America/New_York',
  AQ: 'UTC', HM: 'Indian/Kerguelen', UM: 'Pacific/Wake', XK: 'Europe/Belgrade',
}

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'))
const write = (path, data) => writeFile(new URL(path, import.meta.url), JSON.stringify(data))

// The source stops just short of the 180° line. Reaching a hair past it closes the gap where the world wraps around.
const closeSeam = (x) => (Math.abs(x) === 1799 ? Math.sign(x) * 1800.5 : x)

// "M1,2 3,4Z…" → [[[1, 2], [3, 4], [1, 2]], …]
const toRings = (path) =>
  path.split('M').slice(1).map((ring) => {
    const n = ring.match(/-?[\d.]+/g).map(Number)
    const points = Array.from({ length: n.length / 2 }, (_, i) => [closeSeam(n[2 * i]), n[2 * i + 1]])
    return [...points, points[0]]
  })

const toPath = (points) => `M${points.map(([x, y]) => `${x},${y}`).join(' ')}`

// Standard time in hours from UTC. The smaller of winter and summer, so daylight saving doesn't count.
function hoursFromUtc(timeZone) {
  const at = (month) => {
    const name = new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'longOffset' })
      .formatToParts(new Date(Date.UTC(2026, month, 15)))
      .find((part) => part.type === 'timeZoneName').value
    const [, sign, hours, minutes] = name.match(/GMT(?:([+-])(\d+):(\d+))?/)
    return sign ? Number(`${sign}1`) * (Number(hours) + Number(minutes) / 60) : 0
  }
  return Math.min(at(0), at(6))
}

function zoneOf(id, timeZones) {
  if (CAPITAL_ZONES[id]) return hoursFromUtc(CAPITAL_ZONES[id])
  const zones = new Set((timeZones[id] ?? '').split(' ').filter(Boolean).map(hoursFromUtc))
  if (zones.size !== 1) throw new Error(`${id} needs an entry in CAPITAL_ZONES`)
  return [...zones][0]
}

const source = await read('map-source.json')
const timeZones = await read('../src/data/timeZones.json')

// A topology stores each border once and both neighbours point at it, so simplifying can never open a gap between them.
const map = presimplify(
  topology(Object.fromEntries(source.map((c) => [c.id, { type: 'MultiLineString', coordinates: toRings(c.path) }]))),
)
const arcIndex = (arc) => (arc < 0 ? ~arc : arc) // a negative number means "the same line, walked backwards"

const small = new Set()
const owners = map.arcs.map(() => new Set())
for (const { id, area } of source) {
  for (const arc of map.objects[id].arcs.flat().map(arcIndex)) {
    owners[arc].add(id)
    if (area < KEEP_WHOLE) small.add(arc)
  }
}

function shapesAt(minArea) {
  const lines = map.arcs.map((arc, i) => arc.filter(([, , weight]) => small.has(i) || weight >= minArea))
  const ringOf = (arcs, from) =>
    arcs.flatMap((arc) => {
      const line = from[arcIndex(arc)]
      return (arc < 0 ? line.toReversed() : line).slice(1) // each line starts where the last one ended
    })

  const shapes = {}
  for (const { id } of source) {
    const rings = map.objects[id].arcs
    const kept = rings.map((arcs) => ringOf(arcs, lines)).filter((ring) => ring.length > 2)
    // Better a tiny country in full than no country at all.
    if (!kept.length) kept.push(ringOf(rings.toSorted((a, b) => ringOf(b, map.arcs).length - ringOf(a, map.arcs).length)[0], map.arcs))
    shapes[id] = kept.map((ring) => `${toPath(ring)}Z`).join('')
  }
  // Two owners means two countries touch there. One owner means coast, which gets no line.
  const borders = lines.filter((_, i) => owners[i].size > 1).map(toPath).join('')
  return { shapes, borders }
}

const light = shapesAt(LIGHT)
await write('../public/data/countries.json', {
  countries: source.map((c) => ({ ...c, zone: zoneOf(c.id, timeZones), path: light.shapes[c.id] })),
  borders: light.borders,
})
await write('../public/data/countries-detailed.json', shapesAt(DETAILED))
