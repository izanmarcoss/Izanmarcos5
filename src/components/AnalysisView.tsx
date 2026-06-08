import { useState, useMemo, useRef, RefObject } from 'react';
import { DataItem, ColumnDefinition, ChartConfig } from '../types';
import { 
  BarChart, 
  Bar, 
  LineChart as RECVLineChart, 
  Line, 
  PieChart as RECVPieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  AreaChart, 
  Area 
} from 'recharts';
import { Download, Sliders, ToggleLeft, ToggleRight, MessageSquare, Info } from 'lucide-react';

interface AnalysisViewProps {
  filteredData: DataItem[];
  columns: ColumnDefinition[];
  chartConfig: ChartConfig;
  setChartConfig: (config: ChartConfig | ((prev: ChartConfig) => ChartConfig)) => void;
}

// Visual color palette for high-fidelity dashboards (Blue-focused spectrum)
const LIGHT_COLORS = ['#3b82f6', '#1e40af', '#60a5fa', '#1d4ed8', '#2563eb', '#93c5fd', '#1e3a8a', '#38bdf8'];
const DARK_COLORS = ['#3b82f6', '#1e40af', '#60a5fa', '#1d4ed8', '#2563eb', '#93c5fd', '#1e3a8a', '#38bdf8'];

export default function AnalysisView({
  filteredData,
  columns,
  chartConfig,
  setChartConfig
}: AnalysisViewProps) {
  const [aggMethod, setAggMethod] = useState<'sum' | 'avg'>('sum');
  const [topCount, setTopCount] = useState<number>(10); // Limit long X axes to keep charts clean

  // Find valid columns for X Axis, Y Axis, and Grouping
  const numericColumns = useMemo(() => columns.filter(c => c.isNumeric), [columns]);
  const categoricalColumns = useMemo(() => columns.filter(c => !c.isNumeric && c.name !== 'id'), [columns]);

  const { xAxisColumn, yAxisColumn, groupColumn, chartType } = chartConfig;

  // Ref container hooks for PNG downloads
  const barChartRef = useRef<HTMLDivElement>(null);
  const lineChartRef = useRef<HTMLDivElement>(null);
  const pieChartRef = useRef<HTMLDivElement>(null);
  const distChartRef = useRef<HTMLDivElement>(null);

  // Dynamic aggregation logic for charts
  const aggregatedData = useMemo(() => {
    if (filteredData.length === 0 || !xAxisColumn || !yAxisColumn) return [];

    // Map to group raw items by X-Axis value
    const groups: Record<string, { xValue: string; rawItems: DataItem[] }> = {};

    filteredData.forEach(item => {
      const rawXVal = item[xAxisColumn];
      // Normalize dates or empty values
      const xValStr = rawXVal !== undefined && rawXVal !== '' ? String(rawXVal) : '(Vacío)';
      
      if (!groups[xValStr]) {
        groups[xValStr] = { xValue: xValStr, rawItems: [] };
      }
      groups[xValStr].rawItems.push(item);
    });

    // Handle grouping column keys if set
    const groupKeysSet = new Set<string>();
    if (groupColumn) {
      filteredData.forEach(item => {
        const rawGroupVal = item[groupColumn];
        const groupStr = rawGroupVal !== undefined && rawGroupVal !== '' ? String(rawGroupVal) : '(Sin grupo)';
        groupKeysSet.add(groupStr);
      });
    }
    const groupKeys = Array.from(groupKeysSet);

    // Compute metrics for each main Eje X group
    const chartRows = Object.values(groups).map(({ xValue, rawItems }) => {
      const outputRow: Record<string, string | number> = { name: xValue };

      if (!groupColumn) {
        // Simple aggregate
        const yValues = rawItems
          .map(item => item[yAxisColumn])
          .filter((v): v is number => typeof v === 'number');

        if (yValues.length > 0) {
          const sum = yValues.reduce((sum, val) => sum + val, 0);
          outputRow.value = aggMethod === 'sum' ? sum : sum / yValues.length;
        } else {
          outputRow.value = 0;
        }
      } else {
        // Grouped aggregate
        groupKeys.forEach(gKey => {
          const itemsInGroup = rawItems.filter(item => {
            const rawGVal = item[groupColumn];
            const gValStr = rawGVal !== undefined && rawGVal !== '' ? String(rawGVal) : '(Sin grupo)';
            return gValStr === gKey;
          });

          const yValues = itemsInGroup
            .map(item => item[yAxisColumn])
            .filter((v): v is number => typeof v === 'number');

          if (yValues.length > 0) {
            const sum = yValues.reduce((sum, val) => sum + val, 0);
            outputRow[gKey] = aggMethod === 'sum' ? sum : sum / yValues.length;
          } else {
            outputRow[gKey] = 0;
          }
        });
      }

      // Add a 'total' key for sorting Top N
      const totalYValues = rawItems
        .map(item => item[yAxisColumn])
        .filter((v): v is number => typeof v === 'number');
      outputRow._total = totalYValues.reduce((sum, val) => sum + val, 0);

      return outputRow;
    });

    // Sort descending by weight, and filter to Top N if high cardinality
    const sorted = chartRows.sort((a, b) => Number(b._total || 0) - Number(a._total || 0));
    return topCount > 0 ? sorted.slice(0, topCount) : sorted;
  }, [filteredData, xAxisColumn, yAxisColumn, groupColumn, aggMethod, topCount]);

  // Distribution Chart Aggregation (Count of items in key groups)
  const distributionData = useMemo(() => {
    if (filteredData.length === 0 || !xAxisColumn) return [];

    const counts: Record<string, number> = {};
    filteredData.forEach(item => {
      const rawVal = item[xAxisColumn];
      const valStr = rawVal !== undefined && rawVal !== '' ? String(rawVal) : '(Vacío)';
      counts[valStr] = (counts[valStr] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // Show top 10 categories
  }, [filteredData, xAxisColumn]);

  // PNG Downloader Engine
  const downloadPng = (containerRef: RefObject<HTMLDivElement | null>, title: string) => {
    if (!containerRef.current) return;
    const svgElement = containerRef.current.querySelector('svg');
    if (!svgElement) return;

    try {
      const isDark = document.documentElement.classList.contains('dark');
      const clonedSvg = svgElement.cloneNode(true) as SVGElement;
      
      // Inject inline font references & styles so rendering preserves layout
      clonedSvg.setAttribute('style', 'font-family: inherit;');
      
      const svgString = new XMLSerializer().serializeToString(clonedSvg);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const blobURL = URL.createObjectURL(svgBlob);

      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement('canvas');
        // Double size for crisp high-dpi PNGs
        const scale = 2;
        canvas.width = (svgElement.clientWidth || 600) * scale;
        canvas.height = (svgElement.clientHeight || 400) * scale;
        
        const context = canvas.getContext('2d');
        if (context) {
          context.scale(scale, scale);
          context.fillStyle = isDark ? '#1e293b' : '#ffffff';
          context.fillRect(0, 0, canvas.width / scale, canvas.height / scale);
          context.drawImage(image, 0, 0, canvas.width / scale, canvas.height / scale);
          
          const png = canvas.toDataURL('image/png');
          const downloadLink = document.createElement('a');
          downloadLink.href = png;
          downloadLink.download = `${title.toLowerCase().replace(/\s+/g, '_')}_chart.png`;
          document.body.appendChild(downloadLink);
          downloadLink.click();
          document.body.removeChild(downloadLink);
        }
        URL.revokeObjectURL(blobURL);
      };
      image.src = blobURL;
    } catch (err) {
      console.error('PNG download error:', err);
    }
  };

  // Color resolver helper
  const getColors = () => {
    return document.documentElement.classList.contains('dark') ? DARK_COLORS : LIGHT_COLORS;
  };

  // Group columns keys list (active grouping values)
  const activeGroupKeys = useMemo(() => {
    if (!groupColumn) return [];
    const keys = new Set<string>();
    filteredData.forEach(item => {
      const rVal = item[groupColumn];
      keys.add(rVal !== undefined && rVal !== '' ? String(rVal) : '(Sin grupo)');
    });
    return Array.from(keys);
  }, [filteredData, groupColumn]);

  const colors = getColors();

  // Dynamic Y-Axis label format check
  const isCurrencyY = yAxisColumn.toLowerCase().includes('precio') || 
                      yAxisColumn.toLowerCase().includes('precio unitario') ||
                      yAxisColumn.toLowerCase().includes('ingresos') || 
                      yAxisColumn.toLowerCase().includes('ventas') ||
                      yAxisColumn.toLowerCase().includes('monto') ||
                      yAxisColumn.toLowerCase().includes('revenue');

  const formatYValue = (tick: any) => {
    if (typeof tick === 'number') {
      const symbol = isCurrencyY ? '$' : '';
      if (Math.abs(tick) >= 1000000) return `${symbol}${(tick / 1000000).toFixed(1)}M`;
      if (Math.abs(tick) >= 1000) return `${symbol}${tick.toLocaleString('es-ES', { maximumFractionDigits: 0 })} `;
      return `${symbol}${tick}`;
    }
    return tick;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      
      {/* Dynamic Controls Side Panel */}
      <div className="lg:col-span-1 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col gap-5 h-fit lg:sticky lg:top-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-700">
          <Sliders className="text-blue-500" size={20} />
          <h3 className="font-bold text-slate-800 dark:text-white text-base">Ejes y Agrupación</h3>
        </div>

        {/* X Axis Control */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Eje X (Categoría)</label>
          <select
            id="control-xaxis"
            className="w-full text-sm font-medium bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 p-2.5 rounded-xl text-slate-800 dark:text-slate-200"
            value={xAxisColumn}
            onChange={(e) => setChartConfig(prev => ({ ...prev, xAxisColumn: e.target.value }))}
          >
            {categoricalColumns.map(col => (
              <option key={col.name} value={col.name}>{col.name} ({col.type === 'category' ? 'Categoría' : 'Texto'})</option>
            ))}
            {/* Allow dates for X too */}
            {columns.filter(c => c.type === 'date').map(col => (
              <option key={col.name} value={col.name}>{col.name} (Fecha)</option>
            ))}
          </select>
        </div>

        {/* Y Axis Control */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Eje Y (Métrica Numérica)</label>
          <select
            id="control-yaxis"
            className="w-full text-sm font-medium bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 p-2.5 rounded-xl text-slate-800 dark:text-slate-200"
            value={yAxisColumn}
            onChange={(e) => setChartConfig(prev => ({ ...prev, yAxisColumn: e.target.value }))}
          >
            {numericColumns.map(col => (
              <option key={col.name} value={col.name}>{col.name} (Número)</option>
            ))}
            {numericColumns.length === 0 && (
              <option disabled>Sin columnas numéricas encontradas</option>
            )}
          </select>
        </div>

        {/* Group Selection Control */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Agrupar por (Desglose)</label>
          <select
            id="control-group"
            className="w-full text-sm font-medium bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 p-2.5 rounded-xl text-slate-800 dark:text-slate-200"
            value={groupColumn || ''}
            onChange={(e) => setChartConfig(prev => ({ ...prev, groupColumn: e.target.value || '' }))}
          >
            <option value="">Ninguno (Suma simple)</option>
            {categoricalColumns
              .filter(col => col.name !== xAxisColumn)
              .map(col => (
                <option key={col.name} value={col.name}>{col.name}</option>
              ))
            }
          </select>
        </div>

        {/* Aggregation Method Switch */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Operación de Métrica</label>
          <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-950 p-2 rounded-xl border border-slate-150 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {aggMethod === 'sum' ? 'Suma Total' : 'Promedio (Avg)'}
            </span>
            <button
              onClick={() => setAggMethod(aggMethod === 'sum' ? 'avg' : 'sum')}
              className="text-blue-500 hover:text-blue-600 transition-colors"
              title="Alternar operación de métrica"
            >
              {aggMethod === 'sum' ? (
                <ToggleLeft size={28} className="stroke-slate-500" />
              ) : (
                <ToggleRight size={28} className="stroke-blue-500 fill-blue-900/20" />
              )}
            </button>
          </div>
        </div>

        {/* Card Limit Controls */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Límitar a Top N</label>
          <select
            className="w-full text-sm font-medium bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 p-2 rounded-xl text-slate-800 dark:text-slate-200"
            value={topCount}
            onChange={(e) => setTopCount(Number(e.target.value))}
          >
            <option value={5}>Top 5 categorías</option>
            <option value={10}>Top 10 categorías</option>
            <option value={20}>Top 20 categorías</option>
            <option value={0}>Ver todas</option>
          </select>
        </div>

        {/* Alert block for Empty Numeric cols */}
        {numericColumns.length === 0 && (
          <div className="bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-300 p-3 rounded-xl border border-amber-100 dark:border-amber-900/40 text-xs flex gap-2">
            <Info size={16} className="shrink-0 mt-0.5" />
            <span>No se detectaron columnas numéricas para graficar. El generador intentó auto-clasificarlas.</span>
          </div>
        )}
      </div>

      {/* Charts Display Bento Grid */}
      <div className="lg:col-span-3 flex flex-col gap-6">
        
        {/* Row 1: Bar & Line charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Bar Chart Card */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col group">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h4 className="font-bold text-slate-800 dark:text-white text-sm">Distribución de {yAxisColumn}</h4>
                <p className="text-xs text-slate-400 dark:text-slate-500">Agrupado por {xAxisColumn} ({aggMethod === 'sum' ? 'Suma' : 'Promedio'})</p>
              </div>
              <button
                onClick={() => downloadPng(barChartRef, `Barras_${xAxisColumn}`)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-lg transition-all"
                title="Descargar como PNG"
              >
                <Download size={15} />
              </button>
            </div>
            
            <div ref={barChartRef} className="h-72 w-full pt-1" id="bar-chart-card">
              {aggregatedData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={aggregatedData} margin={{ top: 10, right: 10, left: -5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                    <XAxis 
                      dataKey="name" 
                      stroke="#94a3b8" 
                      fontSize={11} 
                      tickLine={false} 
                      axisLine={false}
                    />
                    <YAxis 
                      stroke="#94a3b8" 
                      fontSize={11} 
                      tickLine={false} 
                      axisLine={false}
                      tickFormatter={formatYValue}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        borderRadius: '12px', 
                        border: 'none', 
                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                        backgroundColor: '#1e293b',
                        color: '#fff'
                      }}
                      labelStyle={{ fontWeight: 'bold', color: '#94a3b8' }}
                      formatter={(val) => [formatYValue(val), ' ']}
                    />
                    {groupColumn ? (
                      activeGroupKeys.map((key, index) => (
                        <Bar 
                          key={key}
                          dataKey={key} 
                          stackId="a" 
                          fill={colors[index % colors.length]} 
                          radius={index === activeGroupKeys.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                        />
                      ))
                    ) : (
                      <Bar dataKey="value" fill={colors[0]} radius={[6, 6, 0, 0]}>
                        {aggregatedData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                        ))}
                      </Bar>
                    )}
                    {groupColumn && <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />}
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">Sin datos que visualizar</div>
              )}
            </div>
          </div>

          {/* Line Chart Card */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h4 className="font-bold text-slate-800 dark:text-white text-sm">Tendencia de {yAxisColumn}</h4>
                <p className="text-xs text-slate-400 dark:text-slate-500">Evolución de {yAxisColumn} por {xAxisColumn}</p>
              </div>
              <button
                onClick={() => downloadPng(lineChartRef, `Lineas_${xAxisColumn}`)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-lg transition-all"
                title="Descargar como PNG"
              >
                <Download size={15} />
              </button>
            </div>

            <div ref={lineChartRef} className="h-72 w-full pt-1" id="line-chart-card">
              {aggregatedData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <RECVLineChart data={aggregatedData} margin={{ top: 10, right: 10, left: -5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                    <XAxis 
                      dataKey="name" 
                      stroke="#94a3b8" 
                      fontSize={11} 
                      tickLine={false} 
                      axisLine={false}
                    />
                    <YAxis 
                      stroke="#94a3b8" 
                      fontSize={11} 
                      tickLine={false} 
                      axisLine={false}
                      tickFormatter={formatYValue}
                    />
                    <Tooltip
                      contentStyle={{ 
                        borderRadius: '12px', 
                        border: 'none', 
                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                        backgroundColor: '#1e293b',
                        color: '#fff'
                      }}
                      labelStyle={{ fontWeight: 'bold', color: '#94a3b8' }}
                      formatter={(val) => [formatYValue(val), ' ']}
                    />
                    {groupColumn ? (
                      activeGroupKeys.map((key, index) => (
                        <Line 
                          key={key} 
                          type="monotone" 
                          dataKey={key} 
                          stroke={colors[index % colors.length]} 
                          strokeWidth={2.5}
                          dot={{ r: 3 }}
                        />
                      ))
                    ) : (
                      <Line 
                        type="monotone" 
                        dataKey="value" 
                        stroke={colors[0]} 
                        strokeWidth={3}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    )}
                    {groupColumn && <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />}
                  </RECVLineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">Sin datos que visualizar</div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Pie chart & Category frequency */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Pie Chart Card (Proportions) */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h4 className="font-bold text-slate-800 dark:text-white text-sm">Participación Porcentual</h4>
                <p className="text-xs text-slate-400 dark:text-slate-500">Proporción de {yAxisColumn} por {xAxisColumn}</p>
              </div>
              <button
                onClick={() => downloadPng(pieChartRef, `Circular_${xAxisColumn}`)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-lg transition-all"
                title="Descargar como PNG"
              >
                <Download size={15} />
              </button>
            </div>

            <div ref={pieChartRef} className="h-72 w-full flex items-center justify-center pt-1" id="pie-chart-card">
              {aggregatedData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <RECVPieChart>
                    <Pie
                      data={aggregatedData.map(item => ({
                        name: item.name,
                        value: groupColumn 
                          ? activeGroupKeys.reduce((acc, currentKey) => acc + (Number(item[currentKey]) || 0), 0)
                          : Number(item.value || 0)
                      }))}
                      cx="50%"
                      cy="48%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {aggregatedData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ 
                        borderRadius: '12px', 
                        border: 'none', 
                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                        backgroundColor: '#1e293b',
                        color: '#fff'
                      }}
                      formatter={(val) => [formatYValue(val), ' ']}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis' }} layout="horizontal" verticalAlign="bottom" align="center" />
                  </RECVPieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">Sin datos que visualizar</div>
              )}
            </div>
          </div>

          {/* Category Frequency / Distribution Count */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h4 className="font-bold text-slate-800 dark:text-white text-sm">Distribución de Frecuencia</h4>
                <p className="text-xs text-slate-400 dark:text-slate-500">Cantidad de registros clasificados por {xAxisColumn}</p>
              </div>
              <button
                onClick={() => downloadPng(distChartRef, `Frecuencia_${xAxisColumn}`)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-lg transition-all"
                title="Descargar como PNG"
              >
                <Download size={15} />
              </button>
            </div>

            <div ref={distChartRef} className="h-72 w-full pt-1" id="dist-chart-card">
              {distributionData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={distributionData} margin={{ top: 10, right: 10, left: -15, bottom: 5 }}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={colors[1]} stopOpacity={0.3}/>
                        <stop offset="95%" stopColor={colors[1]} stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                    <XAxis 
                      dataKey="name" 
                      stroke="#94a3b8" 
                      fontSize={11} 
                      tickLine={false} 
                      axisLine={false}
                    />
                    <YAxis 
                      stroke="#94a3b8" 
                      fontSize={11} 
                      tickLine={false} 
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{ 
                        borderRadius: '12px', 
                        border: 'none', 
                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                        backgroundColor: '#1e293b',
                        color: '#fff'
                      }}
                      formatter={(val) => [`${val} registros`, 'Cantidad']}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="count" 
                      stroke={colors[1]} 
                      fillOpacity={1} 
                      fill="url(#colorCount)" 
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">Sin datos que visualizar</div>
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
