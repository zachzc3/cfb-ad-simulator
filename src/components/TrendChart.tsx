import { formatCurrency } from '../engine/state';
import type { SeasonSummary } from '../types/game';

interface TrendChartProps {
  history: SeasonSummary[];
}

/** Zero-dependency SVG bar + target chart for multi-season wins vs. Board target. */
export function SeasonWinsChart({ history }: TrendChartProps) {
  const seasons = [...history].reverse().slice(-10);
  if (seasons.length === 0) return null;

  const width = 480;
  const height = 165;
  const padLeft = 28;
  const padRight = 12;
  const padTop = 16;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const maxWins = 15;
  const slotW = plotW / seasons.length;
  const barW = Math.min(32, Math.max(12, slotW * 0.56));
  const yFor = (wins: number) => padTop + plotH - (Math.min(maxWins, wins) / maxWins) * plotH;

  const targetPoints = seasons
    .map((s, idx) => `${(padLeft + idx * slotW + slotW / 2).toFixed(1)},${yFor(s.expectationWins).toFixed(1)}`)
    .join(' ');

  return (
    <div className="chart-wrap">
      <div className="chart-legend">
        <span>
          <i className="legend-dot positive" /> Met target
        </span>
        <span>
          <i className="legend-dot negative" /> Below target
        </span>
        <span>
          <i className="legend-line" /> Board target
        </span>
      </div>
      <svg
        className="trend-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Season wins compared with Board target"
      >
        {[0, 5, 10, 15].map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} className="chart-grid" />
              <text x={padLeft - 6} y={y + 3.5} textAnchor="end" className="chart-axis">
                {tick}
              </text>
            </g>
          );
        })}

        {seasons.map((season, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const x = cx - barW / 2;
          const y = yFor(season.wins);
          const h = Math.max(2, yFor(0) - y);
          const met = season.wins >= season.expectationWins;
          return (
            <g key={season.year}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={4}
                className={met ? 'chart-bar positive' : 'chart-bar negative'}
              >
                <title>
                  {`${season.year}: ${season.wins}-${season.losses} (Target ${season.expectationWins} W)`}
                </title>
              </rect>
              <text x={cx} y={y - 4} textAnchor="middle" className="chart-val">
                {season.wins}
              </text>
              <text x={cx} y={height - 8} textAnchor="middle" className="chart-axis">
                {`${String(season.year).slice(-2)}’`}
              </text>
            </g>
          );
        })}

        {seasons.length > 1 && (
          <polyline fill="none" points={targetPoints} className="chart-target-line" />
        )}
        {seasons.map((season, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          return (
            <circle
              key={`t-${season.year}`}
              cx={cx}
              cy={yFor(season.expectationWins)}
              r={3}
              className="chart-target-dot"
            >
              <title>{`${season.year} Board target: ${season.expectationWins} wins`}</title>
            </circle>
          );
        })}
      </svg>
    </div>
  );
}

/** Zero-dependency SVG bar chart for annual net cash change across seasons. */
export function NetCashChart({ history }: TrendChartProps) {
  const seasons = [...history].reverse().slice(-10);
  if (seasons.length === 0) return null;

  const width = 480;
  const height = 165;
  const padLeft = 44;
  const padRight = 12;
  const padTop = 18;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxAbs = Math.max(
    1_000_000,
    ...seasons.map((s) => Math.abs(s.netCashChange))
  );
  const slotW = plotW / seasons.length;
  const barW = Math.min(32, Math.max(12, slotW * 0.56));
  const zeroY = padTop + plotH / 2;
  const scaleY = (amount: number) => (amount / maxAbs) * (plotH / 2 - 4);

  return (
    <div className="chart-wrap">
      <div className="chart-legend">
        <span>
          <i className="legend-dot positive" /> Surplus added to cash
        </span>
        <span>
          <i className="legend-dot negative" /> Annual deficit
        </span>
      </div>
      <svg
        className="trend-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Annual net cash surplus or deficit by season"
      >
        <line x1={padLeft} y1={padTop} x2={width - padRight} y2={padTop} className="chart-grid" />
        <line x1={padLeft} y1={zeroY} x2={width - padRight} y2={zeroY} className="chart-zero" />
        <line
          x1={padLeft}
          y1={padTop + plotH}
          x2={width - padRight}
          y2={padTop + plotH}
          className="chart-grid"
        />

        <text x={padLeft - 6} y={padTop + 4} textAnchor="end" className="chart-axis">
          {`+${formatCurrency(maxAbs)}`}
        </text>
        <text x={padLeft - 6} y={zeroY + 3.5} textAnchor="end" className="chart-axis">
          $0
        </text>
        <text x={padLeft - 6} y={padTop + plotH + 3} textAnchor="end" className="chart-axis">
          {`-${formatCurrency(maxAbs)}`}
        </text>

        {seasons.map((season, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const x = cx - barW / 2;
          const deltaH = scaleY(season.netCashChange);
          const pos = season.netCashChange >= 0;
          const h = Math.max(2, Math.abs(deltaH));
          const y = pos ? zeroY - h : zeroY;
          return (
            <g key={season.year}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={3}
                className={pos ? 'chart-bar positive' : 'chart-bar negative'}
              >
                <title>
                  {`${season.year}: ${pos ? '+' : ''}${formatCurrency(season.netCashChange)}`}
                </title>
              </rect>
              <text x={cx} y={height - 8} textAnchor="middle" className="chart-axis">
                {`${String(season.year).slice(-2)}’`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
