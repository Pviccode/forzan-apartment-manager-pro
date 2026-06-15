// This file component creates a (donut) pie chart with a hole in the middle
// This chart shows how much revenue each section contributed in a specific year
import { 
  PieChart, Pie, Cell,
  Tooltip, Legend,
  ResponsiveContainer
} from "recharts";
import { formatCurrency, formatCurrencyCompact } from "../../utils/currency";

// Custom tooltip when hovering a slice
const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload || !payload.length ) return null;
  const { name, value, payload: data } = payload[0];  // extract data

  return (
    <div className="bg-bg-card border border-line rounded-lg shadow-lg px-4 py-3 text-sm">
      <p className="font-semibold text-ink mb-1">{name}</p>
      <p className="text-ink-muted">{formatCurrency(value)}</p>
      <p className="text-xs text-ink-faint mt-0.5">{data.bookings} booking{data.bookings !== 1 ? 's' : ''}</p>
    </div>
  );
};

// This function creates the percentage values displayed inside the slices
const CustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
  if (percent < 0.02) return null;  // This skips tiny slices. So for slices that are less than 2%, no percentage label is shown for readability sake.
  
  const RADIAN = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) * 0.6;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);

  return (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={11} fill="#fff" fontWeight={500}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

const SectionBreakdown = ({ data }) => {
  const filtered = data.filter(s => s.revenue > 0);  // filter sections with no revenue

  if (filtered.length === 0) {
    return (
      <p className="flex items-center justify-center h-64 text-ink-faint text-sm">
        No revenue data for this year yet.
      </p>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={filtered}
          dataKey="revenue"  // use section revenue values to determine slice size
          nameKey="label"  // use section label for tooltip and legend names
          cx="50%"  // center position of the pie chart
          cy="45%"
          innerRadius={60}  // creates the pie chart hole
          outerRadius={100}  // controls overall size of the pie chart
          paddingAngle={3}  // adds tiny gaps between slices
          labelLine={false}
          label={<CustomLabel />}
        >
          {filtered.map((entry, i) => (
            <Cell key={i} fill={entry.color} stroke="none" />
          ))}
        </Pie>
        <Tooltip content={<CustomTooltip />} />
        <Legend 
          wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
          iconType="circle"
          iconSize={8}
          formatter={(value, entry) => (
            <span style={{ color: '#1A2B3C' }}>
              {value} — {formatCurrencyCompact(entry.payload.revenue)}
            </span>
          )}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}

export default SectionBreakdown;

// Note: The Recharts Cell component is deprecated in v3 and may be removed in v4