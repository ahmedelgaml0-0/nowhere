import './Brand.css'
import { Logo } from './Logo'

export function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button className="brand" onClick={onClick} aria-label="Nowhere: show the whole world">
      <Logo />
      Nowhere
    </button>
  )
}
