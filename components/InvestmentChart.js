export default function InvestmentChart() {
  // Bar data: heights representing growth
  const bars = [
    { x: 30, height: 60, label: 'Q1' },
    { x: 80, height: 90, label: 'Q2' },
    { x: 130, height: 110, label: 'Q3' },
    { x: 180, height: 145, label: 'Q4' },
    { x: 230, height: 170, label: 'Q5' },
    { x: 280, height: 200, label: 'Q6' },
  ];

  // Chart dimensions
  const chartW = 320;
  const chartH = 220;
  const baseY = 215;
  const barWidth = 34;

  // Line path through bar tops
  const linePath = bars
    .map((b, i) => {
      const cx = b.x + barWidth / 2;
      const cy = baseY - b.height;
      return `${i === 0 ? 'M' : 'L'} ${cx} ${cy}`;
    })
    .join(' ');

  // Arrow at the last point
  const lastBar = bars[bars.length - 1];
  const arrowX = lastBar.x + barWidth / 2;
  const arrowY = baseY - lastBar.height;

  return (
    <div className="relative w-full flex items-end justify-center" style={{ minHeight: 240 }}>
      <svg
        viewBox={`0 0 ${chartW} ${chartH}`}
        className="w-full max-w-xs"
        aria-label="Illustrative investment growth chart"
        role="img"
      >
        {/* Grid lines */}
        {[0.25, 0.5, 0.75, 1].map((frac) => (
          <line
            key={frac}
            x1={18}
            y1={baseY - 200 * frac}
            x2={chartW - 10}
            y2={baseY - 200 * frac}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        ))}

        {/* Bars */}
        {bars.map((bar) => (
          <g key={bar.x}>
            <rect
              x={bar.x}
              y={baseY - bar.height}
              width={barWidth}
              height={bar.height}
              rx={5}
              fill="#2687B4"
              opacity={0.75}
              className="chart-bar"
            />
            {/* Inner highlight */}
            <rect
              x={bar.x + 4}
              y={baseY - bar.height + 4}
              width={8}
              height={bar.height - 8}
              rx={3}
              fill="rgba(255,255,255,0.15)"
            />
          </g>
        ))}

        {/* Rising line */}
        <path
          d={linePath}
          fill="none"
          stroke="#5BBCE4"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Line dots */}
        {bars.map((bar) => (
          <circle
            key={`dot-${bar.x}`}
            cx={bar.x + barWidth / 2}
            cy={baseY - bar.height}
            r={3.5}
            fill="#5BBCE4"
            stroke="#071D36"
            strokeWidth="1.5"
          />
        ))}

        {/* Upward arrow at the end of line */}
        <g transform={`translate(${arrowX}, ${arrowY - 18})`}>
          <circle r="12" fill="#2687B4" opacity="0.9" />
          <path
            d="M0 5 L0 -4 M-4 0 L0 -4 L4 0"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>

        {/* Coin stack — SVG illustration near bars */}
        {[0, 1, 2, 3].map((i) => (
          <ellipse
            key={`coin-${i}`}
            cx={15}
            cy={baseY - 10 - i * 8}
            rx={12}
            ry={4}
            fill={i === 0 ? '#1a5a82' : '#2687B4'}
            opacity={0.9 - i * 0.1}
          />
        ))}
        {/* Coin body */}
        <rect x={3} y={baseY - 42} width={24} height={28} fill="#1f7ab8" opacity={0.7} rx={1} />
        <ellipse cx={15} cy={baseY - 42} rx={12} ry={4} fill="#2687B4" opacity={0.9} />

        {/* Second coin stack at right */}
        {[0, 1, 2].map((i) => (
          <ellipse
            key={`coin2-${i}`}
            cx={chartW - 20}
            cy={baseY - 8 - i * 7}
            rx={10}
            ry={3.5}
            fill={i === 0 ? '#1a5a82' : '#2687B4'}
            opacity={0.85 - i * 0.1}
          />
        ))}
        <rect x={chartW - 30} y={baseY - 35} width={20} height={22} fill="#1f7ab8" opacity={0.65} rx={1} />
        <ellipse cx={chartW - 20} cy={baseY - 35} rx={10} ry={3.5} fill="#2687B4" opacity={0.85} />

        {/* X-axis baseline */}
        <line x1={18} y1={baseY + 1} x2={chartW - 10} y2={baseY + 1} stroke="rgba(255,255,255,0.15)" strokeWidth="1" />

        {/* Quarter labels */}
        {bars.map((bar) => (
          <text
            key={`label-${bar.x}`}
            x={bar.x + barWidth / 2}
            y={baseY + 12}
            textAnchor="middle"
            fill="rgba(255,255,255,0.4)"
            fontSize="8"
          >
            {bar.label}
          </text>
        ))}
      </svg>
    </div>
  );
}
