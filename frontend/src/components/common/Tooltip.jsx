import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState
} from 'react'
import { createPortal } from 'react-dom'
import '../../App.css'

const GAP = 8

export function Tooltip({ children, content, position = 'top', disabled = false, visible = true }) {
  const id = useId()
  const anchorRef = useRef(null)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [coords, setCoords] = useState(null)

  const tooltipVisible = !disabled && visible && (hovered || focused)

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current
    if (!anchor) return

    const rect = anchor.getBoundingClientRect()
    const positions = {
      top: { left: rect.left + rect.width / 2, top: rect.top - GAP },
      right: { left: rect.right + GAP, top: rect.top + rect.height / 2 },
      bottom: { left: rect.left + rect.width / 2, top: rect.bottom + GAP },
      left: { left: rect.left - GAP, top: rect.top + rect.height / 2 }
    }

    setCoords(positions[position] || positions.top)
  }, [position])

  useEffect(() => {
    if (tooltipVisible) {
      updatePosition()
    } else {
      setCoords(null)
    }
  }, [tooltipVisible, updatePosition])

  useEffect(() => {
    if (!coords) return

    const hide = () => setCoords(null)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [coords])

  const child = isValidElement(children)
    ? cloneElement(children, {
        'aria-describedby': coords
          ? [children.props['aria-describedby'], id].filter(Boolean).join(' ')
          : children.props['aria-describedby']
      })
    : children

  return (
    <>
      <span
        ref={anchorRef}
        className="tooltip-anchor"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={() => setFocused(false)}
      >
        {child}
      </span>
      {coords && tooltipVisible && createPortal(
        <span
          id={id}
          role="tooltip"
          className={`tooltip-popover tooltip-${position}`}
          style={{ left: coords.left, top: coords.top }}
        >
          {content}
        </span>,
        document.body
      )}
    </>
  )
}

export default Tooltip
