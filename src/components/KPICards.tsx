import { DataItem, ColumnDefinition } from '../types';
import { Database, Plus, Minus, BarChart3, TrendingUp } from 'lucide-react';

interface MetricSummaryProps {
  filteredData: DataItem[];
  allData: DataItem[];
  columns: ColumnDefinition[];
  yAxisColumn: string;
}

export default function KPICards({ filteredData, allData, columns, yAxisColumn }: MetricSummaryProps) {
  const total = allData.length;
  const filteredCount = filteredData.length;
  
  // Find information about the selected numeric column (yAxisColumn)
  const numericCol = columns.find(c => c.name === yAxisColumn && c.isNumeric);
  
  let stats = {
    sum: 0,
    avg: 0,
    min: 0,
    max: 0,
    hasStats: false
  };

  if (numericCol && filteredCount > 0) {
    const values = filteredData
      .map(item => item[yAxisColumn])
      .filter((v): v is number => typeof v === 'number');

    if (values.length > 0) {
      const sum = values.reduce((acc, curr) => acc + curr, 0);
      const min = Math.min(...values);
      const max = Math.max(...values);
      stats = {
        sum,
        avg: sum / values.length,
        min,
        max,
        hasStats: true
      };
    }
  }

  // Format currency or general numbers nicely
  const formatValue = (num: number) => {
    if (Math.abs(num) >= 1000000) {
      return (num / 1000000).toFixed(2) + 'M';
    }
    if (Math.abs(num) >= 1000) {
      return num.toLocaleString(undefined, { maximumFractionDigits: 1 });
    }
    return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
  };

  const isCurrency = yAxisColumn.toLowerCase().includes('precio') || 
                     yAxisColumn.toLowerCase().includes('precio unitario') ||
                     yAxisColumn.toLowerCase().includes('ingresos') || 
                     yAxisColumn.toLowerCase().includes('ventas') ||
                     yAxisColumn.toLowerCase().includes('monto') ||
                     yAxisColumn.toLowerCase().includes('revenue');

  const prefix = isCurrency ? '$' : '';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" id="kpi-panel">
      {/* Total Records card */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm transition-all hover:shadow-md duration-300 relative overflow-hidden group">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-xs uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500">Registros Totales</p>
            <h3 className="text-3xl font-bold text-slate-800 dark:text-white mt-1">
              {filteredCount} 
              {filteredCount !== total && (
                <span className="text-sm font-medium text-slate-400 dark:text-slate-500 ml-1.5">
                  / {total}
                </span>
              )}
            </h3>
          </div>
          <div className="p-2.5 rounded-xl bg-blue-900/10 text-blue-400 group-hover:scale-110 transition-transform duration-300">
            <Database size={20} />
          </div>
        </div>
        <p className="text-xs text-slate-400 mt-3 flex items-center gap-1">
          {filteredCount === total ? (
            <span>Todos los registros visibles</span>
          ) : (
            <span>Filtrados {((filteredCount / total) * 100).toFixed(0)}% del total</span>
          )}
        </p>
        <div className="h-1 w-full bg-[#222222] absolute bottom-0 left-0">
          <div className="h-full bg-blue-500 animate-pulse" style={{ width: `${(filteredCount / (total || 1)) * 100}%` }}></div>
        </div>
      </div>

      {/* Sum card */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm transition-all hover:shadow-md duration-300 relative overflow-hidden group">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-xs uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500">Suma Total</p>
            <h3 className="text-3xl font-bold text-slate-800 dark:text-white mt-1">
              {stats.hasStats ? `${prefix}${formatValue(stats.sum)}` : 'N/A'}
            </h3>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400 group-hover:scale-110 transition-transform duration-300">
            <TrendingUp size={20} />
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 overflow-hidden text-ellipsis whitespace-nowrap">
          {stats.hasStats ? `Suma de: ${yAxisColumn}` : 'Seleccione columna numérica'}
        </p>
        <div className="h-1 w-full bg-[#222222] absolute bottom-0 left-0">
          <div className="h-full bg-emerald-500" style={{ width: stats.hasStats ? '100%' : '0%' }}></div>
        </div>
      </div>

      {/* Average card */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm transition-all hover:shadow-md duration-300 relative overflow-hidden group">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-xs uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500">Promedio</p>
            <h3 className="text-3xl font-bold text-slate-800 dark:text-white mt-1">
              {stats.hasStats ? `${prefix}${formatValue(stats.avg)}` : 'N/A'}
            </h3>
          </div>
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 group-hover:scale-110 transition-transform duration-300">
            <BarChart3 size={20} />
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 overflow-hidden text-ellipsis whitespace-nowrap">
          {stats.hasStats ? `Promedio de: ${yAxisColumn}` : 'Requiere columna numérica'}
        </p>
        <div className="h-1 w-full bg-[#222222] absolute bottom-0 left-0">
          <div className="h-full bg-blue-500" style={{ width: stats.hasStats ? '100%' : '0%' }}></div>
        </div>
      </div>

      {/* Max & Min Card */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm transition-all hover:shadow-md duration-300 relative overflow-hidden group">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-xs uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500">Rango (Max / Min)</p>
            <div className="flex flex-col gap-0.5 mt-1">
              <div className="flex items-center gap-1.5 text-slate-800 dark:text-white">
                <Plus size={14} className="text-emerald-500" />
                <span className="font-bold text-sm lg:text-base">{stats.hasStats ? `${prefix}${formatValue(stats.max)}` : 'N/A'}</span>
                <span className="text-[10px] text-slate-400 font-normal">Máx</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Minus size={14} className="text-rose-500" />
                <span className="font-semibold text-sm lg:text-base">{stats.hasStats ? `${prefix}${formatValue(stats.min)}` : 'N/A'}</span>
                <span className="text-[10px] text-slate-400 font-normal">Mín</span>
              </div>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400 group-hover:scale-110 transition-transform duration-300">
            <TrendingUp size={20} className="rotate-90" />
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 overflow-hidden text-ellipsis whitespace-nowrap">
          {stats.hasStats ? `Máx / Mín en registros visibles` : 'Requiere columna numérica'}
        </p>
        <div className="h-1 w-full bg-[#222222] absolute bottom-0 left-0">
          <div className="h-full bg-amber-500" style={{ width: stats.hasStats ? '100%' : '0%' }}></div>
        </div>
      </div>
    </div>
  );
}
