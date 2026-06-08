import { ColumnDefinition, DataItem, ColumnType } from '../types';

/**
 * Detects the most likely delimiter (comma or semicolon) in a CSV string.
 */
function detectDelimiter(text: string): string {
  const firstLine = text.split('\n')[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semicolonCount = (firstLine.match(/;/g) || []).length;
  return semicolonCount > commaCount ? ';' : ',';
}

/**
 * Parses a CSV line respecting quotes and escape sequences.
 */
function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let currentVal = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote
        currentVal += '"';
        i++; // skip next char
      } else {
        // Toggle quote block
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(currentVal.trim());
      currentVal = '';
    } else {
      currentVal += char;
    }
  }
  result.push(currentVal.trim());
  return result;
}

/**
 * Cleans a string value to check if it's a number and returns the numeric value if so.
 * Also handles business formats like Currency ($1,234.56), Percentages (85.5%), and commas as decimals.
 */
export function cleanNumericValue(val: string): number | null {
  if (!val || val.trim() === '') return null;
  
  // Clean spaces, currency symbols, and percentage signs
  let cleaned = val.replace(/[\$\€\£\s\%]/g, '');
  
  // If it's a European number like 1.234,56 or 12,5 (where comma is decimal separator and dot is thousands)
  // Let's replace dots and replace comma with dot, but wait!
  // We need to be careful not to corrupt standard numbers.
  // Standard format check first:
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return parseFloat(cleaned);
  }
  
  // European format: 1.234,56 -> 1234.56 or 12,5 -> 12.5
  if (/^-?\d{1,3}(\.\d{3})*,\d+$/.test(cleaned) || /^-?\d+,\d+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    return parseFloat(cleaned);
  }
  
  // Standard thousands separator format: 1,234.56 -> 1234.56
  if (/^-?\d{1,3}(,\d{3})*\.\d+$/.test(cleaned) || /^-?[\d,]+\.\d+$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
    return parseFloat(cleaned);
  }

  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

/**
 * Checks if a string can be parsed as a valid date.
 */
function isDateString(val: string): boolean {
  if (!val || val.length < 6) return false;
  
  // Regex to match typical date shapes: YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY, etc.
  const datePattern = /^\d{2,4}[-\/\.]\d{2}[-\/\.]\d{2,4}$/;
  if (!datePattern.test(val)) return false;
  
  const timestamp = Date.parse(val.replace(/[-\.]/g, '/'));
  return !isNaN(timestamp);
}

/**
 * Parser principal de CSV que procesa el contenido de una hoja de cálculo
 */
export function parseCSV(csvText: string): { data: DataItem[]; columns: ColumnDefinition[] } {
  const lines = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
  if (lines.length === 0) {
    return { data: [], columns: [] };
  }

  const delimiter = detectDelimiter(lines[0]);
  const headers = parseCsvLine(lines[0], delimiter).map(h => h.replace(/^["']|["']$/g, '').trim());
  
  const rawRows: string[][] = [];
  for (let i = 1; i < lines.length; i++) {
    const rowValues = parseCsvLine(lines[i], delimiter);
    // Fill or truncate rowValues to match headers length
    while (rowValues.length < headers.length) rowValues.push('');
    rawRows.push(rowValues.slice(0, headers.length));
  }

  // Parse each row value into clean data structure
  const parsedData: DataItem[] = rawRows.map((row, index) => {
    const item: DataItem = { id: index + 1 }; // Unique row ID
    headers.forEach((header, colIdx) => {
      const rawVal = row[colIdx] || '';
      const numVal = cleanNumericValue(rawVal);
      
      if (numVal !== null) {
        item[header] = numVal;
      } else {
        item[header] = rawVal;
      }
    });
    return item;
  });

  // Analyze each column to detect its primary type
  const columns: ColumnDefinition[] = headers.map(header => {
    let numericCount = 0;
    let dateCount = 0;
    let filledCount = 0;
    const uniqueValuesSet = new Set<string | number>();

    parsedData.forEach(item => {
      const val = item[header];
      if (val !== undefined && val !== '') {
        filledCount++;
        uniqueValuesSet.add(val);
        
        if (typeof val === 'number') {
          numericCount++;
        } else if (typeof val === 'string') {
          if (isDateString(val)) {
            dateCount++;
          }
        }
      }
    });

    let detectedType: ColumnType = 'string';
    const fillRatio = filledCount > 0 ? filledCount : 1;
    
    if (numericCount / fillRatio > 0.6) {
      detectedType = 'number';
    } else if (dateCount / fillRatio > 0.6) {
      detectedType = 'date';
    } else if (uniqueValuesSet.size <= 25 && uniqueValuesSet.size > 0 && uniqueValuesSet.size < parsedData.length * 0.4) {
      detectedType = 'category';
    }

    return {
      name: header,
      type: detectedType,
      uniqueValues: Array.from(uniqueValuesSet).sort((a, b) => {
        if (typeof a === 'number' && typeof b === 'number') return a - b;
        return String(a).localeCompare(String(b));
      }),
      isNumeric: detectedType === 'number'
    };
  });

  return {
    data: parsedData,
    columns
  };
}
