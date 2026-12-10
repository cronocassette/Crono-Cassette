import { CassetteOrder, OrderStatus } from '../types';
import { formatJCardLabel, formatPrintMethodLabel } from './pricingEngine';

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  DRAFT: 'Borrador',
  ORDER_PLACED_DEPOSIT_OK: '[01] Anticipo 50% Pagado (En Cola)',
  PREFLIGHT_QC: '[02] Preflight QC (Audio y Gráfica)',
  PROOF_SENT_TO_CLIENT: '[03] Prueba Digital Enviada',
  MASTERING_AND_TAPE_CUT: '[04] Mastering y Corte Pancake',
  DUPLICATION_IN_PROGRESS: '[05] Duplicación en Curso',
  PRINT_SHOP: '[06] Imprenta (UV / Carátulas)',
  ASSEMBLY_AND_PACKAGING: '[07] Ensamble Norelco y Sellado',
  QA_PASSED_AWAITING_BALANCE: '[08] QC Aprobado (Saldo 50% Pendiente)',
  BALANCE_SETTLED: '[09] 100% Pagado (Etiqueta Lista)',
  DISPATCHED: '[10] Despachado con Seguimiento',
  CANCELLED: 'Cancelada'
};

const PACKAGING_CASE_LABELS: Record<string, string> = {
  NORELCO_CLEAR_CLEAR: 'Norelco Cristal/Cristal',
  NORELCO_CLEAR_BLACK: 'Norelco Cristal/Negro',
  NORELCO_ALL_BLACK: 'Norelco Negro Sólido',
  NORELCO_FLUORESCENT: 'Norelco Flúor',
  CARDBOARD_O_CARD_ONLY: 'Solo O-Card Cartón',
  NONE_BULK: 'Sin Estuche (Granel)'
};

export function formatOrderStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_LABELS[status] || status;
}

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  // Neutralizar inyección de fórmulas en hojas de cálculo si un campo de texto parte con =, +, @
  const sanitized =
    typeof value === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export const ORDER_CSV_HEADERS: string[] = [
  'N° Orden',
  'Serial Cotización',
  'Fecha Creación',
  'Estado Planta',
  'Prioridad',
  'Cliente / Sello',
  'Email Cliente',
  'Banda / Artista',
  'Título Proyecto',
  'N° Catálogo',
  'Unidades',
  'Duración Cinta',
  'Formulación Cinta',
  'Color Carcasa',
  'Impresión Cuerpo',
  'Carátula J-Card',
  'Estuche Exterior',
  'Modo Ensamble',
  'Costo Base Cassettes (CLP)',
  'Costo Taller Interno (CLP)',
  'Costo Imprenta 1 UV/Extras (CLP)',
  'Costo Imprenta 2 Carátulas (CLP)',
  'Sellado y Extras (CLP)',
  'Utilidad CRONO (CLP)',
  'Subtotal Neto (CLP)',
  'IVA (CLP)',
  'Envío Estimado (CLP)',
  'Total Orden (CLP)',
  'Anticipo 50% (CLP)',
  'Anticipo Pagado',
  'Saldo 50% (CLP)',
  'Saldo Pagado',
  'Código Seguimiento'
];

export function orderToCsvRow(order: CassetteOrder): Array<string | number> {
  const priorityLabel =
    order.priority === 'RUSH' ? 'URGENTE' : order.priority === 'HIGH' ? 'ALTA' : 'ESTÁNDAR';
  const tapeLabel =
    order.config?.tapeFormulation === 'TYPE_II_CHROME_COBALT'
      ? 'Tipo II Cromo/Cobalto'
      : 'Tipo I Férrica';
  const assemblyLabel =
    order.quote?.costStructure?.assemblyMode === 'MANUAL' || order.config?.assemblyMode === 'MANUAL'
      ? 'Manual'
      : 'Automático';
  const createdDate = order.createdAt ? String(order.createdAt).slice(0, 10) : '';
  const packagingLabel = order.config?.packagingCase
    ? PACKAGING_CASE_LABELS[order.config.packagingCase] || order.config.packagingCase
    : '';

  const cost = order.quote?.costStructure;

  return [
    order.orderNumber || '',
    order.quoteSerial || '',
    createdDate,
    formatOrderStatusLabel(order.status),
    priorityLabel,
    order.customerName || '',
    order.customerEmail || '',
    order.artistName || '',
    order.projectTitle || '',
    order.catalogNumber || '',
    order.config?.quantity ?? order.quote?.quantity ?? 0,
    `C-${order.quote?.bracketedCLength ?? 60}`,
    tapeLabel,
    order.shellColorName || '',
    order.config?.printMethod ? formatPrintMethodLabel(order.config.printMethod) : '',
    order.config?.jCardType ? formatJCardLabel(order.config.jCardType) : '',
    packagingLabel,
    assemblyLabel,
    Math.round(cost?.cassetteBaseTotalClp ?? 0),
    Math.round(cost?.tallerInternalTotalClp ?? 0),
    Math.round(cost?.imprentaCassetteTotalClp ?? 0),
    Math.round(cost?.imprentaCaratulasTotalClp ?? 0),
    Math.round(cost?.selladoExtrasTotalClp ?? 0),
    Math.round(cost?.utilityAmountClp ?? 0),
    Math.round(order.quote?.subtotalClp ?? 0),
    Math.round(order.quote?.estimatedTaxClp ?? 0),
    Math.round(order.quote?.estimatedShippingClp ?? 0),
    Math.round(order.quote?.totalAmountClp ?? 0),
    Math.round(order.quote?.depositAmountClp ?? 0),
    order.depositPaid ? 'SI' : 'NO',
    Math.round(order.quote?.balanceDueAmountClp ?? 0),
    order.balancePaid ? 'SI' : 'NO',
    order.trackingNumber || ''
  ];
}

/**
 * Genera el contenido CSV con BOM UTF-8 para compatibilidad directa con Excel y Google Sheets.
 */
export function generateOrdersCsv(orders: CassetteOrder[], includeBom = true): string {
  const headerLine = ORDER_CSV_HEADERS.map(escapeCsvCell).join(',');
  const dataLines = orders.map((order) => orderToCsvRow(order).map(escapeCsvCell).join(','));
  const csvBody = [headerLine, ...dataLines].join('\r\n');
  return includeBom ? `\uFEFF${csvBody}` : csvBody;
}

export function downloadOrdersCsv(orders: CassetteOrder[], filenamePrefix = 'crono-ordenes'): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `${filenamePrefix}-${dateStamp}.csv`;
  const csvContent = generateOrdersCsv(orders, true);

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}
