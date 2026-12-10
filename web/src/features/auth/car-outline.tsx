/**
 * The login page's decorative X-ray car. It carries no information (aria-hidden);
 * the headline and form are the accessible content. `pathLength={1}` normalises
 * every path so one dash-offset frame can draw any of them, which is what the
 * login entrance animates.
 */
const drawStyle = { strokeDasharray: "1" } as const;

export function CarOutline({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 480 220"
      className={className}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* The bay floor: a faint grid, not part of the reveal. */}
      <g className="stroke-line" strokeWidth={1}>
        <path d="M16 200 H464" />
        <path d="M96 200 V209" />
        <path d="M180 200 V209" />
        <path d="M264 200 V209" />
        <path d="M348 200 V209" />
        <path d="M432 200 V209" />
      </g>

      {/* Body shell, one continuous line from front bumper to rear bumper. */}
      <path
        data-draw
        pathLength={1}
        style={drawStyle}
        className="stroke-scan"
        strokeWidth={1.6}
        d="M36 164 L36 138 Q36 126 48 124 L106 114 Q136 74 180 70 L296 70 Q336 74 358 114 L436 126 Q448 128 448 140 L448 164 L440 164 A40 40 0 0 0 360 164 L206 164 A40 40 0 0 0 126 164 Z"
      />

      {/* Tires sit inside the arches of the shell. */}
      <g className="stroke-scan" strokeWidth={1.4} opacity={0.8}>
        <path
          data-draw
          pathLength={1}
          style={drawStyle}
          d="M130 164 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0"
        />
        <path
          data-draw
          pathLength={1}
          style={drawStyle}
          d="M364 164 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0"
        />
      </g>

      {/* Glazing: beltline, A-pillar, B-pillar, rear window. */}
      <g className="stroke-scan" strokeWidth={1} opacity={0.7}>
        <path data-draw pathLength={1} style={drawStyle} d="M108 114 H356" />
        <path data-draw pathLength={1} style={drawStyle} d="M122 113 L176 73" />
        <path data-draw pathLength={1} style={drawStyle} d="M252 112 L252 72" />
        <path data-draw pathLength={1} style={drawStyle} d="M344 113 L292 74" />
      </g>
    </svg>
  );
}
