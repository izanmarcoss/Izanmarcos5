export type ColumnType = 'number' | 'date' | 'category' | 'string';

export interface ColumnDefinition {
  name: string;
  type: ColumnType;
  uniqueValues: (string | number)[];
  isNumeric: boolean;
}

export type DataItem = Record<string, string | number>;

export interface FilterState {
  [columnName: string]: string[];
}

export interface SortState {
  column: string;
  direction: 'asc' | 'desc';
}

export interface ChartConfig {
  xAxisColumn: string;
  yAxisColumn: string;
  groupColumn: string;
  chartType: 'bar' | 'line' | 'pie' | 'area';
}

export interface MetricSummary {
  totalRows: number;
  filteredRows: number;
  numericStats: {
    [columnName: string]: {
      sum: number;
      avg: number;
      min: number;
      max: number;
    };
  };
}
