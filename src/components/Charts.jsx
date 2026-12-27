import { useState } from "react";
import { dateLabel } from "../data/planner";

const width = 340;
const height = 170;
const plot = { left: 4, right: 336, top: 22, bottom: 140 };
const plotHeight = plot.bottom - plot.top;
const format = (value) => value >= 10000 ? (value / 1000).toFixed(1) + "k" : Math.round(value * 10) / 10 + "";

function DataTable({ rows, unit, dayLabel }) {
  return <details className="chart-table"><summary>View as table</summary>
    <table><thead><tr><th scope="col">{dayLabel}</th><th scope="col">{unit}</th></tr></thead>
      <tbody>{rows.toReversed().map((row) => <tr key={row.id}><td>{dateLabel(row.day)}</td><td>{row.value.toLocaleString()}</td></tr>)}</tbody></table>
  </details>;
}

// One series over time. Drag or hover to read any point.
export function TrendChart({ rows, unit, label }) {
  const [active, setActive] = useState(null);
  const values = rows.map((row) => row.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = Math.max((high - low) * 0.25, high * 0.05, 1);
  const min = Math.max(0, low - pad);
  const span = high + pad - min;
  const x = (index) => rows.length === 1 ? width / 2 : 14 + index * (width - 28) / (rows.length - 1);
  const y = (value) => plot.bottom - (value - min) / span * plotHeight;
  const points = rows.map((row, index) => [x(index), y(row.value)]);
  const shown = rows[active] ? active : rows.length - 1;

  function track(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = (event.clientX - box.left) / box.width * width;
    setActive(points.reduce((best, [px], index) => Math.abs(px - position) < Math.abs(points[best][0] - position) ? index : best, 0));
  }

  return <div className="chart">
    <p className="chart-readout"><strong>{rows[shown].value.toLocaleString()} {unit}</strong> · {dateLabel(rows[shown].day)}</p>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} onPointerMove={track} onPointerDown={track} onPointerLeave={() => setActive(null)}>
      {[0, 0.5, 1].map((part) => <line key={part} className="chart-grid" x1={plot.left} x2={plot.right} y1={plot.bottom - part * plotHeight} y2={plot.bottom - part * plotHeight} />)}
      <line className="chart-cursor" x1={points[shown][0]} x2={points[shown][0]} y1={plot.top} y2={plot.bottom} opacity={active === null ? 0 : 0.6} />
      {rows.length > 1 && <>
        <path className="chart-area" d={`M${points[0][0]} ${plot.bottom}L${points.map((point) => point.join(" ")).join("L")}L${points.at(-1)[0]} ${plot.bottom}Z`} />
        <path className="chart-line" d={"M" + points.map((point) => point.join(" ")).join("L")} />
      </>}
      {points.map(([px, py], index) => <circle key={rows[index].id} className="chart-point" cx={px} cy={py} r={index === shown ? 6 : 4} />)}
      <text x={plot.left} y={height - 8}>{dateLabel(rows[0].day)}</text>
      {rows.length > 1 && <text x={plot.right} y={height - 8} textAnchor="end">{dateLabel(rows.at(-1).day)}</text>}
    </svg>
    <DataTable rows={rows} unit={unit} dayLabel="Session" />
  </div>;
}

export function BarChart({ rows, unit, label }) {
  const [active, setActive] = useState(null);
  const high = Math.max(1, ...rows.map((row) => row.value));
  const slot = (plot.right - plot.left) / rows.length;
  const shown = rows[active] ? active : rows.length - 1;
  return <div className="chart">
    <p className="chart-readout"><strong>{rows[shown].value.toLocaleString()} {unit}</strong> · week of {dateLabel(rows[shown].day)}</p>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} onPointerLeave={() => setActive(null)}>
      <line className="chart-grid" x1={plot.left} x2={plot.right} y1={plot.bottom} y2={plot.bottom} />
      {rows.map((row, index) => {
        const left = plot.left + index * slot;
        const tall = row.value / high * plotHeight;
        const wide = Math.min(24, slot - 8);
        const start = left + (slot - wide) / 2;
        const round = Math.min(4, tall);
        const top = plot.bottom - tall;
        return <g key={row.id} onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)}>
          <rect x={left} y={plot.top - 18} width={slot} height={plotHeight + 40} fill="transparent" />
          {tall > 0 && <path className="chart-bar" opacity={active === null || active === index ? 1 : 0.45}
            d={`M${start} ${plot.bottom}V${top + round}Q${start} ${top} ${start + round} ${top}H${start + wide - round}Q${start + wide} ${top} ${start + wide} ${top + round}V${plot.bottom}Z`} />}
          {row.value > 0 && (row.value === high || index === rows.length - 1) && <text className="chart-value" x={start + wide / 2} y={top - 6} textAnchor="middle">{format(row.value)}</text>}
          {(index % 2 === 1 || rows.length < 5) && <text x={start + wide / 2} y={height - 8} textAnchor="middle">{dateLabel(row.day)}</text>}
        </g>;
      })}
    </svg>
    <DataTable rows={rows} unit={unit} dayLabel="Week of" />
  </div>;
}
