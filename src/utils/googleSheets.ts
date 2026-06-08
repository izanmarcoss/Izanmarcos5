import { parseCSV } from './csvParser';
import { DataItem, ColumnDefinition } from '../types';

/**
 * Converts any standard Google Sheets sharing or editing URL into a direct CSV export URL.
 */
export function getSheetsCsvUrl(url: string): { csvUrl: string; spreadsheetId: string | null; gid: string | null } {
  try {
    const cleanUrl = url.trim();
    
    // Extract Spreadsheet ID
    const sampleIdMatch = cleanUrl.match(/\/d\/([a-zA-Z0-9-_]+)/);
    const spreadsheetId = sampleIdMatch ? sampleIdMatch[1] : null;
    
    // Extract GID (defaulting to 0 if not found)
    let gid = '0';
    const gidMatch = cleanUrl.match(/[#&?]gid=([0-9]+)/);
    if (gidMatch) {
      gid = gidMatch[1];
    }
    
    if (spreadsheetId) {
      return {
        csvUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`,
        spreadsheetId,
        gid
      };
    }
  } catch (error) {
    console.error('Error parsing Google Sheets URL:', error);
  }
  
  return { csvUrl: url, spreadsheetId: null, gid: null };
}

/**
 * Modern corporate demo dataset inside a CSV string,
 * used as a beautiful fallback when the sheet is not accessible, public, or when offline.
 * Covers exactly: ID, Fecha, Categoría, Subcategoría, Producto, Vendedor, Región, Cantidad, Precio Unitario, Ingresos, Satisfacción
 */
export const FALLBACK_CSV_DATA = `Fecha,Categoría,Subcategoría,Producto,Vendedor,Región,Cantidad,Precio Unitario,Ingresos,Satisfacción
2026-01-05,Tecnología,Accesorios,Teclado Mecánico,Lucas Gómez,Norte,12,$85.00,$1020.00,5
2026-01-08,Mobiliario,Sillas,Silla Ergonómica,Sofía Pérez,Centro,4,$240.00,$960.00,4
2026-01-12,Tecnología,Audio,Auriculares Bluetooth,Mateo Díaz,Sur,15,$120.00,$1800.00,5
2026-01-15,Papelería,Escritorio,Organizador Premium,Valentina Ruiz,Norte,22,$35.50,$781.00,4
2026-01-20,Tecnología,Monitores,Monitor 4K 27",Lucas Gómez,Sur,8,$380.00,$3040.00,5
2026-01-25,Mobiliario,Escritorios,Escritorio Elevable,Alejandro Muñiz,Este,3,$450.00,$1350.00,4
2026-02-02,Tecnología,Accesorios,Mouse Inalámbrico,Sofía Pérez,Norte,25,$45.00,$1125.00,3
2026-02-05,Papelería,Cuadernos,Agenda Cuero 2026,Valentina Ruiz,Este,45,$18.00,$810.00,5
2026-02-11,Mobiliario,Sillas,Silla Gamer,Mateo Díaz,Oeste,5,$280.00,$1400.00,4
2026-02-15,Tecnología,Cómputo,Laptop Pro 16",Alejandro Muñiz,Norte,2,$1500.00,$3000.00,5
2026-02-22,Tecnología,Audio,Altavoz Portátil,Lucas Gómez,Sur,18,$60.00,$1080.00,4
2026-02-28,Papelería,Arte,Marcadores Premium,Valentina Ruiz,Sur,30,$25.00,$750.00,4
2026-03-04,Mobiliario,Iluminación,Lámpara LED LED de Escritorio,Sofía Pérez,Oeste,14,$42.00,$588.00,3
2026-03-10,Tecnología,Accesorios,Hub USB-C 8 en 1,Alejandro Muñiz,Este,16,$55.00,$880.00,4
2026-03-15,Mobiliario,Escritorios,Mesa de Juntas,Mateo Díaz,Centro,1,$890.00,$890.00,5
2026-03-19,Tecnología,Monitores,Monitor Ultrawide 34",Lucas Gómez,Oeste,5,$520.00,$2600.00,5
2026-03-24,Papelería,Escritorio,Pizarra Blanca,Sofía Pérez,Norte,10,$65.00,$650.00,4
2026-04-02,Tecnología,Cómputo,Mini PC Ryzen,Alejandro Muñiz,Sur,4,$650.00,$2600.00,4
2026-04-08,Mobiliario,Sillas,Silla Ergonómica,Lucas Gómez,Este,7,$240.00,$1680.00,5
2026-04-12,Tecnología,Almacenamiento,SSD Externo 2TB,Mateo Díaz,Norte,20,$145.00,$2900.00,5
2026-04-17,Papelería,Accesorios,Grapadora de Metal,Valentina Ruiz,Centro,50,$12.50,$625.00,4
2026-04-22,Mobiliario,Iluminación,Lámpara LED LED de Escritorio,Sofía Pérez,Sur,12,$42.00,$504.00,4
2026-04-29,Tecnología,Accesorios,Teclado Mecánico,Alejandro Muñiz,Sur,10,$85.00,$850.00,5
2026-05-03,Tecnología,Audio,Auriculares Bluetooth,Lucas Gómez,Este,25,$120.00,$3000.00,4
2026-05-09,Mobiliario,Almacenamiento,Archivero de 3 Cajones,Mateo Díaz,Norte,6,$185.00,$1110.00,3
2026-05-15,Papelería,Cuadernos,Agenda Cuero 2026,Valentina Ruiz,Oeste,15,$18.00,$270.00,5
2026-05-20,Tecnología,Cómputo,Laptop Pro 16",Sofía Pérez,Sur,3,$1500.00,$4500.00,5
2026-05-26,Mobiliario,Sillas,Silla Gamer,Alejandro Muñiz,Centro,8,$280.00,$2240.00,4
2026-06-01,Tecnología,Accesorios,Mouse Inalámbrico,Lucas Gómez,Oeste,30,$45.00,$1350.00,4
2026-06-05,Papelería,Arte,Marcadores Premium,Valentina Ruiz,Norte,40,$25.00,$1000.00,5
2026-06-08,Tecnología,Almacenamiento,SSD Externo 2TB,Mateo Díaz,Este,12,$145.00,$1740.00,4`;

/**
 * Fetches Google Sheet CSV data directly, or parses the fallback data if fetch fails (due to CORS/private/offline).
 */
export async function fetchGoogleSheetData(url: string): Promise<{ data: DataItem[]; columns: ColumnDefinition[]; isFallback: boolean; errorMsg?: string }> {
  const { csvUrl, spreadsheetId } = getSheetsCsvUrl(url);
  
  if (!spreadsheetId) {
    // If it is not a google sheet URL but we have it, let's try direct fetch or parse fallback
    try {
      if (url.startsWith('http')) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP Error Status: ${response.status}`);
        const text = await response.text();
        const parsed = parseCSV(text);
        return { ...parsed, isFallback: false };
      }
    } catch (e: any) {
      console.warn('Direct fetch failed, falling back to mock data:', e);
    }
    
    const parsed = parseCSV(FALLBACK_CSV_DATA);
    return { ...parsed, isFallback: true, errorMsg: 'URL inválido o inaccesible. Cargando datos demo.' };
  }
  
  try {
    // We attempt to fetch the URL client-side
    const response = await fetch(csvUrl);
    if (!response.ok) {
      throw new Error(`Error en servidor de Google: ${response.statusText} (${response.status})`);
    }
    const csvContent = await response.text();
    
    // Quick check to see if we got HTML instead of CSV (Google redirects to login pages if sheet is private)
    if (csvContent.includes('<!doctype html') || csvContent.includes('<html') || csvContent.startsWith('<!DOCTYPE html')) {
      throw new Error('La hoja de cálculo no es pública. Por favor, asegúrate de activar "Cualquier persona con el enlace puede ver" o "Publicar en la Web".');
    }
    
    const parsed = parseCSV(csvContent);
    return { ...parsed, isFallback: false };
  } catch (error: any) {
    console.error('Failed to fetch from Google Sheets directly:', error);
    const parsed = parseCSV(FALLBACK_CSV_DATA);
    return {
      ...parsed,
      isFallback: true,
      errorMsg: error.message || 'Error de conexión con Google Sheets.'
    };
  }
}
