import { memo, type CSSProperties } from 'react'
import { WORLD_WIDTH } from '../lib/camera'
import { placeOf } from '../lib/daylight'
import { toneOf } from '../lib/tones'
import type { Box, Country, DetailedShapes, World } from '../types/country'

const TINY_AREA = 3000 // km²: smaller islands would vanish at this scale, so they get a faint outline

interface Props {
  world: World
  detail: DetailedShapes | null
}

const placeStyle = (box: Box) => {
  const { across, down } = placeOf(box)
  return { '--across': across.toFixed(3), '--down': down.toFixed(3) } as CSSProperties
}

// The map ends in the middle of Russia's far east, so its tip lies at the start of the next part and has to turn there.
const tipPastTheLine = ({ box }: Country, path: string) =>
  box.x > 0 && box.x + box.width > WORLD_WIDTH / 2 - 10
    ? path.split(/(?=M)/).filter((piece) => piece.startsWith('M-')).join('')
    : ''

// memo: over 200 heavy paths should render once, not every time the parent's state changes.
export const CountryPaths = memo(function CountryPaths({ world, detail }: Props) {
  const tips = world.countries.map((c) => ({ c, d: tipPastTheLine(c, detail?.shapes[c.id] ?? c.path) })).filter(({ d }) => d)
  return (
    <>
      <g className="countries">
        {world.countries.map((c) => (
          // evenodd: inner rings become holes (e.g. Lesotho cut out of South Africa)
          <path
            key={c.id}
            className={`tone-${toneOf(c.zone)}${c.area < TINY_AREA ? ' tiny' : ''}`}
            style={placeStyle(c.box)}
            d={detail?.shapes[c.id] ?? c.path}
            fillRule="evenodd"
            data-id={c.id}
          />
        ))}
        {tips.map(({ c, d }) => (
          <path
            key={c.id}
            className={`tone-${toneOf(c.zone)}`}
            style={placeStyle({ ...c.box, x: -WORLD_WIDTH / 2, width: 100 })}
            d={d}
            fillRule="evenodd"
          />
        ))}
      </g>
      {/* One path for all of them: each border is drawn once instead of twice, and coasts not at all. */}
      <path className="borders" d={detail?.borders ?? world.borders} />
    </>
  )
})
