import { useState, useMemo } from 'react';
import { DataItem, ColumnDefinition, SortState, FilterState } from '../types';
import { 
  ChevronUp, 
  ChevronDown, 
  ChevronsUpDown, 
  Search, 
  FileSpreadsheet, 
  Filter, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  RefreshCw 
} from 'lucide-react';

interface TableViewProps {
  data: DataItem[];
  columns: ColumnDefinition[];
  filters: FilterState;
  setFilters: (filters: FilterState | ((prev: FilterState) => FilterState)) => void;
  sortState: SortState | null;
  setSortState: (sort: SortState | null) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  onClearFilters: () => void;
}

export default function TableView({
  data,
  columns,
  filters,
  setFilters,
  sortState,
  setSortState,
  searchTerm,
  setSearchTerm,
  onClearFilters
}: TableViewProps) {
  // Local pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  
  // Track open filter dropdowns (by column name)
  const [activeFilterDropdown, setActiveFilterDropdown] = useState<string | null>(null);
  const [columnSearchValues, setColumnSearchValues] = useState<Record<string, string>>({});

  // 1. GLOBAL SEARCH AND COLUMN FILTERS RESOLUTION
  const filteredData = useMemo(() => {
    return data.filter(item => {
      // Global search check
      if (searchTerm.trim() !== '') {
        const lowerSearch = searchTerm.toLowerCase();
        const matchesGlobal = Object.keys(item).some(key => {
          if (key === 'id') return false;
          const val = item[key];
          return String(val).toLowerCase().includes(lowerSearch);
        });
        if (!matchesGlobal) return false;
      }

      // Column filters check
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

  // 2. SORTING RESOLUTION
  const sortedAndFilteredData = useMemo(() => {
    if (!sortState) return filteredData;

    const { column, direction } = sortState;
    const colDef = columns.find(c => c.name === column);
    const isNum = colDef?.isNumeric;

    return [...filteredData].sort((a, b) => {
      let valA = a[column];
      let valB = b[column];

      if (valA === undefined || valA === null) valA = '';
      if (valB === undefined || valB === null) valB = '';

      if (isNum) {
        const numA = Number(valA);
        const numB = Number(valB);
        if (!isNaN(numA) && !isNaN(numB)) {
          return direction === 'asc' ? numA - numB : numB - numA;
        }
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      
      if (strA < strB) return direction === 'asc' ? -1 : 1;
      if (strA > strB) return direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortState, columns]);

  // 3. PAGINATION RESOLUTION
  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedAndFilteredData.slice(startIndex, startIndex + pageSize);
  }, [sortedAndFilteredData, currentPage, pageSize]);

  const totalPages = Math.ceil(sortedAndFilteredData.length / pageSize) || 1;

  // Change sorting
  const handleSort = (columnName: string) => {
    if (sortState && sortState.column === columnName) {
      if (sortState.direction === 'asc') {
        setSortState({ column: columnName, direction: 'desc' });
      } else {
        setSortState(null); // Reset sorting
      }
    } else {
      setSortState({ column: columnName, direction: 'asc' });
    }
    setCurrentPage(1); // Reset to first page when sorting changes
  };

  // Toggle filter item selection
  const handleFilterToggle = (columnName: string, valueStr: string) => {
    setFilters(prev => {
      const currentSelection = prev[columnName] || [];
      let updatedSelection: string[];
      
      if (currentSelection.includes(valueStr)) {
        updatedSelection = currentSelection.filter(v => v !== valueStr);
      } else {
        updatedSelection = [...currentSelection, valueStr];
      }

      const newFilters = { ...prev };
      if (updatedSelection.length === 0) {
        delete newFilters[columnName];
      } else {
        newFilters[columnName] = updatedSelection;
      }
      return newFilters;
    });
    setCurrentPage(1); // Reset to page 1 on filter
  };

  // Helper to clear a specific column's filter
  const clearFilteredColumn = (columnName: string) => {
    setFilters(prev => {
      const copy = { ...prev };
      delete copy[columnName];
      return copy;
    });
    setCurrentPage(1);
  };

  // CSV Exporter
  const handleCsvExport = () => {
    if (sortedAndFilteredData.length === 0) return;
    
    // Get headers (exclude 'id' as it was added internally unless it exists in data)
    const exportHeaders = columns.map(c => c.name);
    
    const csvContent = [
      exportHeaders.join(','), // Header row
      ...sortedAndFilteredData.map(row => 
        exportHeaders.map(header => {
          const cellVal = row[header];
          const cellStr = cellVal !== undefined ? String(cellVal) : '';
          // Wrap in quotes if it contains commas, quotes or newlines
          if (cellStr.includes(',') || cellStr.includes('"') || cellStr.includes('\n')) {
            return `"${cellStr.replace(/"/g, '""')}"`;
          }
          return cellStr;
        }).join(',')
      )
    ].join('\n');

    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: 'text/csv;charset=utf-8;' }); // Add UTF-8 BOM
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `datos_filtrados_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Total active filter count
  const activeFiltersCount = Object.keys(filters).length;

  return (
    <div className="flex flex-col gap-4">
      {/* Search and Action Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search size={18} />
          </div>
          <input
            id="global-search"
            type="text"
            placeholder="Buscar en todos los campos..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-[#1A1A1A] border border-[#333333] rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 text-slate-100 transition-all placeholder:text-slate-500"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
          />
          {searchTerm && (
            <button 
              onClick={() => setSearchTerm('')}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {activeFiltersCount > 0 && (
            <button
              onClick={onClearFilters}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 dark:text-rose-400 rounded-xl transition-colors border border-rose-100/50 dark:border-rose-900/40"
            >
              <X size={14} />
              Limpiar Filtros ({activeFiltersCount})
            </button>
          )}

          <button
            onClick={handleCsvExport}
            disabled={sortedAndFilteredData.length === 0}
            className="flex items-center gap-1.5 px-4 py-1.9 text-sm font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-100/50 dark:border-emerald-900/40 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileSpreadsheet size={16} />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Row Count Info */}
      <div className="flex justify-between items-center text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
        <span>
          Mostrando <strong className="text-slate-700 dark:text-slate-200">{paginatedData.length}</strong> de{' '}
          <strong className="text-slate-700 dark:text-slate-200">{sortedAndFilteredData.length}</strong> registros
          {sortedAndFilteredData.length !== data.length && (
            <span> (filtrados de {data.length})</span>
          )}
        </span>
        {activeFiltersCount > 0 && (
          <span className="text-blue-450 font-semibold bg-blue-900/10 border border-blue-900/20 px-2.5 py-1 rounded-full animate-pulse">
            {activeFiltersCount} columnas con filtros activos
          </span>
        )}
      </div>

      {/* Spreadsheet Table Sheet */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="overflow-x-auto" id="data-table-container">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700">
                <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-slate-400 w-16">#</th>
                
                {columns.map((col) => {
                  const isFiltered = !!filters[col.name];
                  const hasSort = sortState?.column === col.name;
                  
                  return (
                    <th 
                      key={col.name}
                      className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 relative group min-w-[150px]"
                    >
                      <div className="flex items-center justify-between select-none">
                        {/* Column header title, clicking triggers sort */}
                        <span 
                          onClick={() => handleSort(col.name)}
                          className="flex items-center gap-1 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 transition-colors flex-1"
                        >
                          {col.name}
                          {hasSort ? (
                            sortState.direction === 'asc' ? <ChevronUp size={14} className="text-blue-400" /> : <ChevronDown size={14} className="text-blue-400" />
                          ) : (
                            <ChevronsUpDown size={13} className="text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                          )}
                        </span>

                        {/* Column Filter Popover Trigger */}
                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveFilterDropdown(activeFilterDropdown === col.name ? null : col.name);
                            }}
                            className={`p-1 rounded-md transition-colors ${
                              isFiltered 
                                ? 'bg-blue-900/15 text-blue-400 border border-blue-905/30' 
                                : 'text-slate-405 hover:text-[#E2E8F0]'
                            }`}
                          >
                            <Filter size={12} />
                          </button>

                          {/* Filter Dropdown Popover */}
                          {activeFilterDropdown === col.name && (
                            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl shadow-xl z-20 overflow-hidden text-slate-800 dark:text-white normal-case font-normal">
                              {/* Popover Header */}
                              <div className="p-3 border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between">
                                <span className="font-semibold text-xs text-slate-500 dark:text-slate-400">
                                  Filtrar {col.name}
                                </span>
                                {isFiltered && (
                                  <button
                                    onClick={() => clearFilteredColumn(col.name)}
                                    className="text-[10px] text-rose-500 hover:underline font-semibold"
                                  >
                                    Limpiar
                                  </button>
                                )}
                              </div>

                              {/* Filter List Search Box (for high-cardinality columns) */}
                              {col.uniqueValues.length > 5 && (
                                <div className="p-2 border-b border-slate-100 dark:border-slate-800 relative">
                                  <input
                                    type="text"
                                    placeholder="Buscar valor..."
                                    className="w-full px-2.5 py-1 text-xs bg-[#1A1A1A] border border-[#333333] rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-white"
                                    value={columnSearchValues[col.name] || ''}
                                    onChange={(e) => setColumnSearchValues(prev => ({ ...prev, [col.name]: e.target.value }))}
                                  />
                                </div>
                              )}

                              {/* Popover List */}
                              <div className="max-h-44 overflow-y-auto p-2 flex flex-col gap-1">
                                {col.uniqueValues
                                  .filter(val => {
                                    const filterQuery = (columnSearchValues[col.name] || '').toLowerCase();
                                    return String(val).toLowerCase().includes(filterQuery);
                                  })
                                  .map((val) => {
                                    const valStr = String(val);
                                    const isSelected = (filters[col.name] || []).includes(valStr);
                                    
                                    return (
                                      <label
                                        key={valStr}
                                        className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer text-xs text-slate-600 dark:text-slate-300 transition-colors"
                                      >
                                        <input
                                          type="checkbox"
                                          className="sr-only"
                                          checked={isSelected}
                                          onChange={() => handleFilterToggle(col.name, valStr)}
                                        />
                                        <div className={`w-4 const-checkbox h-4 rounded-md border flex items-center justify-center transition-colors ${
                                          isSelected 
                                            ? 'bg-blue-500 border-blue-500 text-white' 
                                            : 'border-[#333333] bg-[#111111]'
                                        }`}>
                                          {isSelected && <Check size={10} strokeWidth={3} />}
                                        </div>
                                        <span className="truncate">{valStr === '' ? '(Vacío)' : valStr}</span>
                                      </label>
                                    );
                                  })}
                                {col.uniqueValues.length === 0 && (
                                  <div className="p-4 text-center text-xs text-slate-400">Sin valores</div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {paginatedData.map((row, idx) => {
                const globalIndex = (currentPage - 1) * pageSize + idx + 1;
                
                return (
                  <tr 
                    key={row.id}
                    className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 text-xs font-mono font-medium text-slate-400">
                      {globalIndex}
                    </td>
                    
                    {columns.map((col) => {
                      const value = row[col.name];
                      const isNumericVal = typeof value === 'number';
                      
                      const formatCellDisplay = (val: string | number) => {
                        if (typeof val === 'number') {
                          // Handle currency prefix display or precision
                          const isCurrencyCol = col.name.toLowerCase().includes('precio') || 
                                                col.name.toLowerCase().includes('precio unitario') ||
                                                col.name.toLowerCase().includes('ingresos') || 
                                                col.name.toLowerCase().includes('ventas') || 
                                                col.name.toLowerCase().includes('monto') ||
                                                col.name.toLowerCase().includes('revenue');
                          if (isCurrencyCol) {
                            return val.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 }).replace('€', '$'); // Spanish locale but using $ for user's preference
                          }
                          return val.toLocaleString();
                        }
                        return val;
                      };

                      return (
                        <td 
                          key={col.name}
                          className={`py-3 px-4 text-sm ${
                            isNumericVal 
                              ? 'font-mono text-right text-slate-600 dark:text-slate-300' 
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {value !== undefined && value !== '' ? formatCellDisplay(value) : '-'}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {sortedAndFilteredData.length === 0 && (
                <tr>
                  <td 
                    colSpan={columns.length + 1}
                    className="py-12 text-center text-slate-400 dark:text-slate-500 font-medium"
                  >
                    No se encontraron registros que coincidan con la búsqueda o los filtros aplicados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Global Click-Away for Filter dropdown overlays */}
        {activeFilterDropdown !== null && (
          <div 
            className="fixed inset-0 z-10" 
            onClick={() => {
              setActiveFilterDropdown(null);
              setColumnSearchValues({});
            }}
          />
        )}

        {/* Pagination footer */}
        {sortedAndFilteredData.length > 0 && (
          <div className="p-4 border-t border-slate-100 dark:border-slate-700 bg-slate-50/30 dark:bg-slate-900/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium whitespace-nowrap">Filas por página:</span>
              <select
                className="text-xs font-semibold bg-slate-100 border border-slate-200 dark:border-slate-700 dark:bg-slate-900 text-slate-700 dark:text-slate-300 p-1 rounded-lg"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
              >
                {[10, 25, 50, 100].map(size => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>

            {/* Navigation buttons */}
            <div className="flex items-center gap-1.5">
              <button
                id="pagination-first"
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                Primero
              </button>
              
              <button
                id="pagination-prev"
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <ChevronLeft size={16} />
              </button>

              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 px-3">
                Página <strong className="text-slate-700 dark:text-slate-200">{currentPage}</strong> de <strong className="text-slate-700 dark:text-slate-200">{totalPages}</strong>
              </span>

              <button
                id="pagination-next"
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <ChevronRight size={16} />
              </button>

              <button
                id="pagination-last"
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                Último
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
