export type ReactorPhase = "idle" | "listening" | "thinking" | "speaking"

function place(value: number) {
  return Number(value.toFixed(2))
}

export function Reactor({
  phase,
  disabled,
  label,
  onPress,
}: {
  phase: ReactorPhase
  disabled?: boolean
  label: string
  onPress: () => void
}) {
  const ticks = Array.from({ length: 60 }, (_, index) => {
    const angle = (index / 60) * Math.PI * 2 - Math.PI / 2
    const major = index % 5 === 0
    const inner = major ? 96 : 102
    const outer = 112
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    return (
      <line
        key={index}
        x1={place(120 + cos * inner)}
        y1={place(120 + sin * inner)}
        x2={place(120 + cos * outer)}
        y2={place(120 + sin * outer)}
        strokeWidth={major ? 2 : 1}
        opacity={major ? 0.9 : 0.45}
      />
    )
  })

  return (
    <button
      type="button"
      className="reactor"
      data-phase={phase}
      disabled={disabled}
      aria-pressed={phase === "listening"}
      aria-label={label}
      onClick={onPress}
    >
      <svg viewBox="0 0 240 240" className="size-full" aria-hidden="true">
        <g className="reactor-spin" fill="none" stroke="currentColor">
          {ticks}
        </g>
        <g className="reactor-spin-back" fill="none" stroke="var(--arc)">
          <circle cx="120" cy="120" r="78" strokeWidth="1.25" strokeDasharray="8 14" opacity="0.8" />
          <circle cx="120" cy="120" r="62" strokeWidth="1.5" strokeDasharray="46 120" />
        </g>
        <circle cx="120" cy="120" r="46" fill="color-mix(in srgb, var(--arc) 16%, transparent)" />
        <circle
          className="reactor-core"
          cx="120"
          cy="120"
          r="28"
          fill="none"
          stroke="var(--arc)"
          strokeWidth="3"
        />
        <circle cx="120" cy="120" r="8" fill="var(--arc)" />
      </svg>
    </button>
  )
}
