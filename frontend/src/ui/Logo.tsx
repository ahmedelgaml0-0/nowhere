// The tilted globe with a coral satellite. Decorative: the word "Nowhere" always sits next to it.
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 40 40" aria-hidden="true">
      <g transform="rotate(-32 20 20)">
        <circle cx="20" cy="20" r="15" />
        <ellipse cx="20" cy="20" rx="7" ry="15" />
        <ellipse cx="20" cy="20" rx="21" ry="6" />
      </g>
      <circle className="logo-dot" cx="35" cy="9" r="3" />
    </svg>
  )
}
