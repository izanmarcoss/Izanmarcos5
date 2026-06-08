import { useState, useEffect, useMemo, FormEvent } from 'react';
import { ColumnDefinition, DataItem, FilterState, SortState, ChartConfig } from './types';
import { fetchGoogleSheetData } from './utils/googleSheets';
import KPICards from './components/KPICards';
import TableView from './components/TableView';
import AnalysisView from './components/AnalysisView';
import { 
  FileSpreadsheet, 
  BarChart3, 
  TableProperties, 
  RefreshCw, 
  Sun, 
  Moon, 
  Link2, 
  AlertTriangle, 
  CheckCircle2, 
  X, 
  HelpCircle,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Default provided spreadsheet URL
const DEFAULT_SHEETS_URL = 'https://docs.google.com/spreadsheets/d/1OcxO925uU9m6vJgzl0VRqlYOjX_9HTvnjwRuQju3084/gviz/tq?tqx=out:json';

export default function App() {
  // Theme state (force Sophisticated Dark)
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  // Data states
  const [sheetUrl, setSheetUrl] = useState<string>(() => {
    const saved = localStorage.getItem('gs_dashboard_url');
    if (!saved || saved.includes('1Y1mptmnYZqXvMQkXyWKyWKyFRtxKowCDEMoy_IRoT5nHyw')) {
      return DEFAULT_SHEETS_URL;
    }
    return saved;
  });
  const [activeUrl, setActiveUrl] = useState<string>(() => {
    const saved = localStorage.getItem('gs_dashboard_url');
    if (!saved || saved.includes('1Y1mptmnYZqXvMQkXyWKyWKyFRtxKowCDEMoy_IRoT5nHyw')) {
      return DEFAULT_SHEETS_URL;
    }
    return saved;
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [data, setData] = useState<DataItem[]>([]);
  const [columns, setColumns] = useState<ColumnDefinition[]>([]);
  const [isDemoData, setIsDemoData] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  
  // Navigation
  const [activeTab, setActiveTab] = useState<'table' | 'analysis'>(() => {
    return (localStorage.getItem('gs_dashboard_tab') as 'table' | 'analysis') || 'table';
  });

  // Table filters & sorting state (persisted)
  const [filters, setFilters] = useState<FilterState>(() => {
    const saved = localStorage.getItem('gs_dashboard_filters');
    return saved ? JSON.parse(saved) : {};
  });
  
  const [sortState, setSortState] = useState<SortState | null>(() => {
    const saved = localStorage.getItem('gs_dashboard_sort');
    return saved ? JSON.parse(saved) : null;
  });

  const [searchTerm, setSearchTerm] = useState<string>(() => {
    return localStorage.getItem('gs_dashboard_search') || '';
  });

  // Chart configuration state (persisted)
  const [chartConfig, setChartConfig] = useState<ChartConfig>(() => {
    const saved = localStorage.getItem('gs_dashboard_chart_config');
    return saved ? JSON.parse(saved) : {
      xAxisColumn: '',
      yAxisColumn: '',
      groupColumn: '',
      chartType: 'bar'
    };
  });

  // Modal explanation for publishing google sheet
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);

  // Synchronize Theme class immediately
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('gs_dashboard_theme', theme);
  }, [theme]);

  // Read / Fetch core dataset
  const loadData = async (forceUrl?: string) => {
    setLoading(true);
    setErrorMsg(null);
    const targetUrl = forceUrl || activeUrl;
    
    const result = await fetchGoogleSheetData(targetUrl);
    
    setData(result.data);
    setColumns(result.columns);
    setIsDemoData(result.isFallback);
    
    // If the parser loaded columns, set defaults for chart configs if not already set or invalid
    if (result.columns.length > 0) {
      const numCols = result.columns.filter(c => c.isNumeric);
      const catCols = result.columns.filter(c => !c.isNumeric && c.name !== 'id');
      
      const defaultY = numCols.length > 0 ? numCols[0].name : '';
      const defaultX = catCols.length > 0 ? catCols[0].name : (result.columns[1]?.name || result.columns[0]?.name || '');

      setChartConfig(prev => {
        // Only update if previous choices are not matching existing columns in the new sheet
        const hasValidX = result.columns.some(c => c.name === prev.xAxisColumn);
        const hasValidY = result.columns.some(c => c.name === prev.yAxisColumn && c.isNumeric);
        const hasValidGroup = prev.groupColumn === '' || result.columns.some(c => c.name === prev.groupColumn);

        return {
          xAxisColumn: hasValidX ? prev.xAxisColumn : defaultX,
          yAxisColumn: hasValidY ? prev.yAxisColumn : defaultY,
          groupColumn: hasValidGroup ? prev.groupColumn : '',
          chartType: prev.chartType || 'bar'
        };
      });
    }

    if (result.errorMsg && result.isFallback) {
      setErrorMsg(result.errorMsg);
    }
    
    setLastUpdated(new Date().toLocaleTimeString('es-ES', { 
      hour: '2-digit', 
      minute: '2-digit', 
      second: '2-digit' 
    }) + ' del ' + new Date().toLocaleDateString('es-ES'));
    setLoading(false);
  };

  // Launch initial sheet fetch
  useEffect(() => {
    loadData();
  }, [activeUrl]);

  // Local storage synchronization for user state & filters
  useEffect(() => {
    localStorage.setItem('gs_dashboard_url', activeUrl);
  }, [activeUrl]);

  useEffect(() => {
    localStorage.setItem('gs_dashboard_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    localStorage.setItem('gs_dashboard_filters', JSON.stringify(filters));
  }, [filters]);

  useEffect(() => {
    if (sortState) {
      localStorage.setItem('gs_dashboard_sort', JSON.stringify(sortState));
    } else {
      localStorage.removeItem('gs_dashboard_sort');
    }
  }, [sortState]);

  useEffect(() => {
    localStorage.setItem('gs_dashboard_search', searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    localStorage.setItem('gs_dashboard_chart_config', JSON.stringify(chartConfig));
  }, [chartConfig]);

  // Clean filters helper
  const handleClearFilters = () => {
    setFilters({});
    setSearchTerm('');
    setSortState(null);
  };

  // Synchronized search and specific item filters
  const filteredData = useMemo(() => {
    return data.filter(item => {
      // Global search term matches
      if (searchTerm.trim() !== '') {
        const lowerSearch = searchTerm.toLowerCase();
        const matchesGlobal = Object.keys(item).some(key => {
          if (key === 'id') return false;
          const val = item[key];
          return String(val).toLowerCase().includes(lowerSearch);
        });
        if (!matchesGlobal) return false;
      }

      // Column specific matches
      for (const colName of Object.keys(filters)) {
        const activeFilters = filters[colName];
        if (activeFilters && activeFilters.length > 0) {
          const itemVal = item[colName];
          const itemValStr = itemVal !== undefined ? String(itemVal) : '';
          if (!activeFilters.includes(itemValStr)) {
            return false;
          }
        }
      }

      return true;
    });
  }, [data, searchTerm, filters]);

  // Submit current URL input bar
  const handleUrlSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (sheetUrl.trim() === '') return;
    setActiveUrl(sheetUrl);
    handleClearFilters();
  };

  const handleResetToDefault = () => {
    setSheetUrl(DEFAULT_SHEETS_URL);
    setActiveUrl(DEFAULT_SHEETS_URL);
    handleClearFilters();
  };

  return (
    <div className="min-h-screen bg-[#050505] text-[#E2E8F0] font-sans transition-colors duration-300">
      
      {/* Top Header Section */}
      <header className="bg-[#0A0A0A] border-b border-[#222222] py-4 px-4 sm:px-6 sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          
          {/* Logo Title and Slogan */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[#E2E8F0]">
                SheetInsights <span className="text-[10px] text-slate-500 font-mono font-normal ml-2">v2.4.0</span>
              </h1>
              <p className="text-[10px] uppercase text-slate-500 tracking-widest font-bold mt-0.5">Automated Sheets Analysis</p>
            </div>
          </div>

          {/* Dynamic URL input & action buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 max-w-2xl md:justify-end">
            <form onSubmit={handleUrlSubmit} className="flex flex-1 items-center bg-[#1A1A1A] border border-[#333333] rounded-xl px-3 py-1.5 focus-within:ring-2 focus-within:ring-blue-500/35 focus-within:border-blue-500 transition-all">
              <Link2 size={16} className="text-slate-505 shrink-0 mr-2" />
              <input
                id="sheet-url-input"
                type="text"
                placeholder="Pegar URL de Google Sheets..."
                className="w-full text-xs sm:text-sm bg-transparent border-none text-slate-100 focus:outline-none placeholder:text-slate-500"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
              />
              <button 
                type="submit"
                disabled={loading}
                className="ml-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                {loading ? <RefreshCw className="animate-spin" size={12} /> : 'Conectar'}
              </button>
            </form>

            <div className="flex items-center gap-2 shrink-0 justify-end">
              <button
                onClick={() => setShowHelpModal(true)}
                className="p-2 rounded-xl text-slate-400 hover:bg-[#1A1A1A] hover:text-[#E2E8F0] transition-all border border-[#222222]"
                title="¿Cómo conectar mi hoja de cálculo de Google?"
              >
                <HelpCircle size={18} />
              </button>
            </div>
          </div>

        </div>
      </header>

      {/* Main Container Stage */}
      <main className="max-w-7xl mx-auto p-4 sm:p-6 flex flex-col gap-6">
        
        {/* Connection Notice banner / Error handling alert */}
        <AnimatePresence mode="wait">
          {errorMsg && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 p-4 rounded-2xl border border-amber-200/50 dark:border-amber-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
              id="error-banner"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="text-amber-500 shrink-0" size={20} />
                <span>
                  {errorMsg}. <strong>Para ver datos en tiempo real, asegúrate de publicar tu hoja Google Sheets.</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setShowHelpModal(true)}
                  className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline px-2.5 py-1"
                >
                  Ver Instrucciones
                </button>
                <button
                  onClick={handleResetToDefault}
                  className="text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-lg transition-colors"
                >
                  Cargar Datos Demo
                </button>
                <button
                  onClick={() => setErrorMsg(null)}
                  className="p-1 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded-full text-amber-500 hover:text-amber-700 duration-150"
                >
                  <X size={15} />
                </button>
              </div>
            </motion.div>
          )}

          {!errorMsg && isDemoData && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-sky-50 dark:bg-slate-800/40 text-sky-800 dark:text-sky-300 p-4 rounded-2xl border border-sky-150 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
              id="demo-banner"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="text-sky-500 shrink-0" size={20} />
                <span>
                  Estás explorando el panel con una <strong>Hoja de Cálculo de Prueba Premium</strong>. Conecta una hoja propia pegando el URL arriba.
                </span>
              </div>
              <button
                onClick={() => setShowHelpModal(true)}
                className="text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white px-3.5 py-1.5 rounded-lg transition-colors shrink-0"
              >
                ¿Cómo publicar mi hoja?
              </button>
            </motion.div>
          )}

          {!errorMsg && !isDemoData && !loading && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 p-4 rounded-2xl border border-emerald-150 dark:border-emerald-900/30 flex items-center justify-between gap-3 text-sm"
              id="success-banner"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="text-emerald-500 shrink-0" size={20} />
                <span>¡Conexión exitosa! Sincronizado en tiempo real con Google Sheets.</span>
              </div>
              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-500/10 dark:bg-emerald-400/10 px-2.5 py-1 rounded-full">
                Enlace Directo Activo
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading Indicator */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm" id="loading-spinner">
            <RefreshCw className="animate-spin text-violet-500" size={32} />
            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Analizando estructura de columnas y leyendo datos...</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            
            {/* Stat Summary KPI deck */}
            <KPICards 
              filteredData={filteredData}
              allData={data}
              columns={columns}
              yAxisColumn={chartConfig.yAxisColumn}
            />

            {/* Navigation Tabs and Info metrics bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between border-b border-[#222222] pb-px gap-4">
              {/* Tab selector buttons */}
              <div className="flex items-center gap-1 bg-[#0A0A0A] p-1 rounded-xl w-fit" id="tab-nav">
                <button
                  id="tab-table"
                  onClick={() => setActiveTab('table')}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${
                    activeTab === 'table'
                      ? 'bg-[#111111] text-blue-400 border border-[#222222] shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <TableProperties size={16} />
                  Vista Tabla
                </button>
                <button
                  id="tab-analysis"
                  onClick={() => setActiveTab('analysis')}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${
                    activeTab === 'analysis'
                      ? 'bg-[#111111] text-blue-400 border border-[#222222] shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <BarChart3 size={16} />
                  Dashboard de Análisis
                </button>
              </div>

              {/* Status parameters & forced reload trigger */}
              <div className="flex items-center justify-between sm:justify-end gap-3 text-xs text-slate-400 font-medium">
                {lastUpdated && (
                  <span>Sincronización: <strong className="text-slate-600 dark:text-slate-300 font-mono">{lastUpdated}</strong></span>
                )}
                <button
                  onClick={() => loadData()}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 duration-150 flex items-center gap-1 w-fit shadow-sm"
                  title="Forzar recarga en tiempo real"
                >
                  <RefreshCw size={14} />
                  <span>Sincronizar</span>
                </button>
              </div>
            </div>

            {/* Animated view stage switching */}
            <div className="min-h-[400px]">
              {activeTab === 'table' ? (
                <TableView
                  data={data}
                  columns={columns}
                  filters={filters}
                  setFilters={setFilters}
                  sortState={sortState}
                  setSortState={setSortState}
                  searchTerm={searchTerm}
                  setSearchTerm={setSearchTerm}
                  onClearFilters={handleClearFilters}
                />
              ) : (
                <AnalysisView
                  filteredData={filteredData}
                  columns={columns}
                  chartConfig={chartConfig}
                  setChartConfig={setChartConfig}
                />
              )}
            </div>

          </div>
        )}
      </main>

      {/* Footer copyright */}
      <footer className="bg-white dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 py-6 mt-12 text-center text-xs text-slate-400 dark:text-slate-505 font-medium px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© 2026 SheetsDash. Visualizaciones y análisis rápidos basados en Google Sheets públicos.</p>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowHelpModal(true)} className="hover:text-slate-600 dark:hover:text-slate-200 hover:underline">Guía de Configuración</button>
            <span>•</span>
            <button onClick={handleResetToDefault} className="hover:text-slate-600 dark:hover:text-slate-200 hover:underline">Restablecer Aplicación</button>
          </div>
        </div>
      </footer>

      {/* Instructional Help Modal Overlay */}
      <AnimatePresence>
        {showHelpModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-slate-800 max-w-lg w-full rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-2xl relative"
            >
              {/* Close Button */}
              <button 
                onClick={() => setShowHelpModal(false)}
                className="absolute top-4 right-4 p-1 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
              >
                <X size={18} />
              </button>

              <div className="flex gap-3 items-center mb-4">
                <div className="p-2 bg-blue-900/10 text-blue-400 rounded-xl">
                  <FileText size={20} />
                </div>
                <h3 className="text-lg font-bold text-white">Compartir Google Sheets</h3>
              </div>

              <p className="text-sm text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
                Para que SheetsDash pueda leer tu documento de Google Sheets, es necesario que la hoja sea compartida con acceso de lectura pública. Sigue estos sencillos pasos:
              </p>

              <div className="flex flex-col gap-3 text-sm text-slate-700 dark:text-slate-300">
                <div className="flex gap-2.5 items-start">
                  <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center font-bold text-xs text-violet-500 dark:text-violet-400 shrink-0 mt-0.5">1</div>
                  <p>Abre tu archivo en Google Sheets.</p>
                </div>
                <div className="flex gap-2.5 items-start">
                  <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center font-bold text-xs text-violet-500 dark:text-violet-400 shrink-0 mt-0.5">2</div>
                  <p>Haz clic en el botón azul de arriba a la derecha: <strong className="font-semibold text-slate-800 dark:text-white">Compartir</strong>.</p>
                </div>
                <div className="flex gap-2.5 items-start">
                  <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center font-bold text-xs text-violet-500 dark:text-violet-400 shrink-0 mt-0.5">3</div>
                  <p>Bajo "Acceso general", cambia el permiso de "Restringido" a <strong className="text-violet-500 font-semibold dark:text-violet-400">"Cualquier persona con el enlace"</strong> con rol de Lector.</p>
                </div>
                <div className="flex gap-2.5 items-start">
                  <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center font-bold text-xs text-violet-500 dark:text-violet-400 shrink-0 mt-0.5">4</div>
                  <p>Alternativamente, ve a **Archivo → Compartir → Publicar en la Web** y publícalo como formato CSV.</p>
                </div>
                <div className="flex gap-2.5 items-start">
                  <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center font-bold text-xs text-violet-500 dark:text-violet-400 shrink-0 mt-0.5">5</div>
                  <p>Copia el URL completo del navegador o el enlace de publicación, <strong className="font-semibold text-slate-800 dark:text-white">pégalo en la barra superior</strong> ¡y presiona Conectar!</p>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => setShowHelpModal(false)}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm px-5 py-2 rounded-xl transition-all shadow-md hover:shadow-blue-500/20"
                >
                  ¡Entendido!
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
