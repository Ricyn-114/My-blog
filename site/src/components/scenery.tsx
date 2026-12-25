// Two periods per layer keep the three edges continuous as they drift past.
export function GlassEdge() {
  return <div className="shore" aria-hidden="true">
    <svg viewBox="0 0 1000 134" preserveAspectRatio="none">
      <defs>
        <linearGradient id="glint">
          <stop stopColor="white" stopOpacity=".2" />
          <stop offset=".3" stopColor="white" stopOpacity=".9" />
          <stop offset=".58" stopColor="white" stopOpacity=".12" />
          <stop offset=".83" stopColor="white" stopOpacity=".76" />
          <stop offset="1" stopColor="white" stopOpacity=".2" />
        </linearGradient>
        <path id="swell" d="M-1001 0 C-834 -38 -666 -38 -500 0 S-166 38 0 0 S334 -38 500 0 S834 38 1001 0 V145 H-1001Z" />
      </defs>
      <g className="current">
        {[36, 54, 73].map(y => <use key={y} className="tide" href="#swell" y={y} />)}
      </g>
    </svg>
  </div>;
}
