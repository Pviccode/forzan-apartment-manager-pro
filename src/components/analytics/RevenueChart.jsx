// This file component is a reusable chart that visualizes monthly revenue performance using the Recharts library
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
 } from "recharts";
import { formatCurrency, formatCurrencyCompact } from "../../utils/currency";

// Custom tooltip when hovering a bar
// Recharts automatically passes active, payload, label to your custom tooltip component
const CustomTooltip = ({ active, payload, label }) => {
  // active is true if mouse is currently hovering
  // when hovering January, label contains "Jan"
  // payload contains the bar data. for e.g [{name: 'Collected', value: 25000'}, {name: 'Expected', value: 30000'}]
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-bg-card border border-line rounded-lg shadow-lg px-4 py-3 text-sm">
      <p className="font-semibold text-ink mb-2">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} style={{ color: entry.color }} className="mb-0.5">
          {entry.name}: {formatCurrency(entry.value)}
        </p>
      ))}
    </div>
  );
};

// Custom Y-axis currency formatting
// Recharts passes x, y, payload to this component
const YAxisTick = ({ x, y, payload }) => {
  return (
    <text 
      x={x}
      y={y}
      dy={4}
      textAnchor="end"
      fontSize={9}
      fill="#5C7A96"
    >
      {formatCurrencyCompact(payload.value)}
    </text>
  );
};


const RevenueChart = ({ data }) => {
  const hasData = data.some(m => m.collected > 0 || m.expected > 0);  // Is there at least one month with revenue, whether collected or expected

  if (!hasData) {
    return (
      <p className="flex items-center justify-center h-64 text-ink-faint text-sm">
        No revenue data for this year yet.
      </p>
    );
  }

  return (
    // The ResponsiveContainer component ensures the chart automatically fills the width of its parent
    <ResponsiveContainer width="100%" height={280}>
      {/* The chart */}
      <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barGap={3}>
        <CartesianGrid strokeDasharray="3 3" stroke="#C2D4E3" vertical={false} /> { /* This component creates dotted horizontal lines */ }
        <XAxis 
          dataKey="label"  // use the label property for month names
          axisLine={false}  // for cleaner UI
          tickLine={false}  // for cleaner UI
          tick={{ fontSize: 10 }}
        />
        <YAxis 
          tick={<YAxisTick />}  // use the custom component when drawing Y-axis labels
          axisLine={false}
          tickLine={false}
          width={42}
        />
        <Tooltip content={<CustomTooltip />} />  { /* This component appears when the user hovers a bar */ }
        <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} iconType="circle" iconSize={8} />
        {/* dataKey="collected" tells Recharts: use month.collected */}
        <Bar dataKey="collected" name="Collected" fill="#28558C" radius={[4,4,0,0]} maxBarSize={40} />
        <Bar dataKey="expected" name="Expected" fill="#DDBB8A" radius={[4,4,0,0]} maxBarSize={40} fillOpacity={0.6} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default RevenueChart;