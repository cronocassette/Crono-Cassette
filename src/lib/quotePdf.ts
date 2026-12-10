import { jsPDF } from 'jspdf';
import {
  CassetteQuoteInput,
  CassetteQuoteResult,
  JCardStyleType,
  NorelcoCaseStyleType,
  ShellPrintMethodType
} from './pricingEngine';

export interface QuotePdfInput {
  quoteSerial: string;
  artistName: string;
  projectTitle: string;
  catalogNumber: string;
  customerName?: string;
  customerEmail?: string;
  shellColorName: string;
  shellColorHex?: string;
  config: CassetteQuoteInput;
  quote: CassetteQuoteResult;
  productionNotes?: string;
  createdAt?: string;
}

export interface QuotePdfLineItem {
  name: string;
  unitClpFormatted: string;
  totalClpFormatted: string;
}

export interface QuotePdfDocumentData {
  quoteSerial: string;
  filename: string;
  issuedDateLabel: string;
  artistName: string;
  projectTitle: string;
  catalogNumber: string;
  customerName: string;
  customerEmail: string;
  quantity: number;
  bracketedCLength: number;
  sideADuration: string;
  sideBDuration: string;
  tapeFormulationLabel: string;
  shellColorName: string;
  mechanismLabel: string;
  printMethodLabel: string;
  jCardLabel: string;
  caseLabel: string;
  assemblyModeLabel: string;
  extrasSummary: string;
  shippingLabel: string;
  turnaroundWeeks: string;
  productionNotes: string;
  items: QuotePdfLineItem[];
  unitPriceClpFormatted: string;
  subtotalClpFormatted: string;
  taxPctLabel: string;
  taxClpFormatted: string;
  hasTax: boolean;
  shippingClpFormatted: string;
  totalClpFormatted: string;
  depositClpFormatted: string;
  balanceClpFormatted: string;
}

export function formatClpCurrency(amount: number): string {
  return `$${Math.round(amount || 0).toLocaleString('es-CL')} CLP`;
}

export function formatDurationMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function buildQuotePdfFilename(quoteSerial: string): string {
  const cleanSerial = (quoteSerial || 'COT-CRONO')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `Crono-Cotizacion-${cleanSerial || 'CRONO'}.pdf`;
}

function getPrintLabel(method: ShellPrintMethodType): string {
  switch (method) {
    case 'DIRECT_UV_LED_4COLOR':
      return 'Impresión UV Directa 4/4';
    case 'TAMPOGRAPHY_1COLOR':
      return 'Tampografía 1 Color';
    case 'TAMPOGRAPHY_2COLOR':
      return 'Tampografía 2 Colores';
    case 'PAPER_LABEL_DIE_CUT':
      return 'Etiqueta Adhesiva Papel';
    case 'NONE_BLANK':
    default:
      return 'Carcasa Lisa Sin Impresión';
  }
}

function getJCardText(jCardType: JCardStyleType): string {
  switch (jCardType) {
    case 'J_0_STANDARD':
      return '1 Panel (J-0)';
    case 'J_1_EXTENDED':
      return '2 Paneles (J+1)';
    case 'J_2_EXTENDED':
      return '3 Paneles (J+2)';
    case 'J_3_EXTENDED':
      return '4 Paneles (J+3)';
    case 'J_4_EXTENDED':
      return 'Folleto 5 Paneles (J+4)';
    case 'J_5_EXTENDED':
      return 'Acordeón 6 Paneles (J+5)';
    case 'NONE':
    default:
      return 'Sin Carátula';
  }
}

function getCaseLabel(caseType: NorelcoCaseStyleType): string {
  switch (caseType) {
    case 'NORELCO_CLEAR_CLEAR':
      return 'Caja Norelco Cristal/Cristal';
    case 'NORELCO_CLEAR_BLACK':
      return 'Caja Norelco Cristal/Negro';
    case 'NORELCO_ALL_BLACK':
      return 'Caja Norelco Negro Sólido';
    case 'NORELCO_FLUORESCENT':
      return 'Caja Norelco Neón Flúor';
    case 'CARDBOARD_O_CARD_ONLY':
      return 'Solo O-Card Cartón 350g';
    case 'NONE_BULK':
    default:
      return 'Sin Estuche (Granel)';
  }
}

function getShippingLabel(carrier?: string): string {
  if (carrier === 'pickup' || carrier === 'SANTIAGO_WORKSHOP_PICKUP') {
    return 'Retiro en Taller Santiago';
  }
  if (carrier === 'chilexpress' || carrier === 'CHILEXPRESS_CHILE') {
    return 'Chilexpress Domicilio';
  }
  return 'Starken Chile';
}

export function buildQuotePdfDocumentData(input: QuotePdfInput): QuotePdfDocumentData {
  const { config, quote } = input;
  const extras: string[] = [];
  if (config.polyShrinkwrapped) extras.push('Sellado celofán');
  if (config.includeOCardSlipcase) extras.push('Funda O-Card');
  if (config.includeObiStrip) extras.push('Faja Obi');
  if (config.includeDownloadCards) extras.push('Cupones descarga');
  if (config.includeBarcodeStickers) extras.push('Código EAN-13');
  if (config.analogPreMastering) extras.push('Pre-Mastering analógico');
  if (config.rushProduction) extras.push('Urgente (8 días)');

  const dateObj = input.createdAt ? new Date(input.createdAt) : new Date();
  const issuedDateLabel = Number.isNaN(dateObj.getTime())
    ? new Date().toLocaleDateString('es-CL')
    : dateObj.toLocaleDateString('es-CL');

  return {
    quoteSerial: input.quoteSerial || 'COT-CRONO',
    filename: buildQuotePdfFilename(input.quoteSerial),
    issuedDateLabel,
    artistName: (input.artistName || 'Artista Independiente').trim(),
    projectTitle: (input.projectTitle || 'Proyecto Cassette').trim(),
    catalogNumber: (input.catalogNumber || 'CRONO-S/N').trim(),
    customerName: (input.customerName || 'Cliente / Sello').trim(),
    customerEmail: (input.customerEmail || '').trim(),
    quantity: quote.quantity,
    bracketedCLength: quote.bracketedCLength,
    sideADuration: formatDurationMmSs(quote.sideATotalSeconds),
    sideBDuration: formatDurationMmSs(quote.sideBTotalSeconds),
    tapeFormulationLabel:
      config.tapeFormulation === 'TYPE_II_CHROME_COBALT'
        ? 'Tipo II Cromo/Cobalto (70μs)'
        : 'Tipo I Férrico (120μs)',
    shellColorName: input.shellColorName || 'Negro Onyx Sólido',
    mechanismLabel:
      config.mechanism === 'FIVE_SCREW_VINTAGE' ? '5 Tornillos Vintage' : 'Sellado Sónico',
    printMethodLabel: getPrintLabel(config.printMethod),
    jCardLabel: getJCardText(config.jCardType),
    caseLabel: getCaseLabel(config.packagingCase),
    assemblyModeLabel:
      quote.costStructure.assemblyMode === 'MANUAL' ? 'Proceso Manual' : 'Máquina CRONO Auto',
    extrasSummary: extras.length > 0 ? extras.join(' · ') : 'Ninguno',
    shippingLabel: getShippingLabel(config.shippingCarrier),
    turnaroundWeeks: quote.estimatedCompletionWeeks,
    productionNotes: (input.productionNotes || '').trim(),
    items: quote.items.map((item) => ({
      name: item.name,
      unitClpFormatted: formatClpCurrency(item.unitCostClp),
      totalClpFormatted: formatClpCurrency(item.totalCostClp)
    })),
    unitPriceClpFormatted: formatClpCurrency(quote.unitPriceClp),
    subtotalClpFormatted: formatClpCurrency(quote.subtotalClp),
    taxPctLabel: `${Math.round((quote.estimatedTaxClp / Math.max(1, quote.subtotalClp)) * 100)}%`,
    taxClpFormatted: formatClpCurrency(quote.estimatedTaxClp),
    hasTax: quote.estimatedTaxClp > 0,
    shippingClpFormatted: formatClpCurrency(quote.estimatedShippingClp),
    totalClpFormatted: formatClpCurrency(quote.totalAmountClp),
    depositClpFormatted: formatClpCurrency(quote.depositAmountClp),
    balanceClpFormatted: formatClpCurrency(quote.balanceDueAmountClp)
  };
}

export function buildWhatsAppShareText(doc: QuotePdfDocumentData, shareUrl?: string): string {
  const lines = [
    `*CRONO CASSETTE CHILE · COTIZACIÓN ${doc.quoteSerial}*`,
    `Proyecto: ${doc.artistName} — ${doc.projectTitle} (${doc.catalogNumber})`,
    `Tirada: ${doc.quantity} copias · Formato C-${doc.bracketedCLength} (${doc.tapeFormulationLabel})`,
    `Carcasa: ${doc.shellColorName} · ${doc.printMethodLabel} · ${doc.jCardLabel}`,
    `Total Estimado: *${doc.totalClpFormatted}* (${doc.unitPriceClpFormatted} c/u)`,
    `Anticipo 50%: ${doc.depositClpFormatted} | Saldo QA 50%: ${doc.balanceClpFormatted}`,
    `Plazo estimado: ${doc.turnaroundWeeks}`
  ];
  if (shareUrl) {
    lines.push(`Ver referencia: ${shareUrl}`);
  }
  return lines.join('\n');
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Genera el archivo binario PDF real usando jsPDF (A4 vertical, 100% en CLP).
 */
export function generateQuotePdfBlob(
  docData: QuotePdfDocumentData,
  logoDataUrl?: string | null
): Blob {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // 1. Encabezado industrial Crono Cassette
  pdf.setFillColor(9, 9, 11); // #09090B
  pdf.rect(0, 0, pageWidth, 30, 'F');

  // Emblema ámbar
  pdf.setFillColor(234, 168, 27); // #EAA81B
  pdf.rect(margin, 6, 18, 18, 'F');

  if (logoDataUrl) {
    try {
      pdf.addImage(logoDataUrl, 'PNG', margin + 2, 8, 14, 14);
    } catch {
      // Continuar sin imagen si el entorno no la decodifica
    }
  }

  pdf.setTextColor(248, 245, 238);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text('CRONO CASSETTE', margin + 22, 13.5);

  pdf.setTextColor(234, 168, 27);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(8.5);
  pdf.text('PLANTA DE DUPLICACIÓN & SELLO DISCOGRÁFICO · SANTIAGO, CHILE', margin + 22, 19);
  pdf.setTextColor(180, 180, 185);
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(7.5);
  pdf.text('IEC 60094-7 · PRESUPUESTO OFICIAL EN PESOS CHILENOS (CLP)', margin + 22, 24);

  // Caja serial a la derecha del header
  pdf.setFillColor(234, 168, 27);
  pdf.rect(pageWidth - margin - 46, 6.5, 46, 17, 'F');
  pdf.setTextColor(9, 9, 11);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(8);
  pdf.text('COTIZACIÓN N°', pageWidth - margin - 43, 12);
  pdf.setFontSize(10);
  pdf.text(docData.quoteSerial, pageWidth - margin - 43, 17.5);
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(7.5);
  pdf.text(`Fecha: ${docData.issuedDateLabel}`, pageWidth - margin - 43, 21.8);

  let y = 37;

  // 2. Bloque de Datos del Proyecto y Cliente
  pdf.setFillColor(248, 245, 238);
  pdf.setDrawColor(9, 9, 11);
  pdf.setLineWidth(0.45);
  pdf.rect(margin, y, contentWidth, 27, 'FD');

  pdf.setTextColor(9, 9, 11);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  const titleLine = `${docData.artistName} — ${docData.projectTitle}`;
  pdf.text(pdf.splitTextToSize(titleLine, contentWidth - 52)[0] || titleLine, margin + 4, y + 7);

  pdf.setFont('courier', 'bold');
  pdf.setFontSize(9.5);
  pdf.text(`${docData.quantity} COPIAS · C-${docData.bracketedCLength}`, pageWidth - margin - 4, y + 7, {
    align: 'right'
  });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(63, 63, 70);
  pdf.text(`Catálogo: ${docData.catalogNumber}`, margin + 4, y + 13.5);
  pdf.text(
    `Solicitante: ${docData.customerName}${docData.customerEmail ? ` (${docData.customerEmail})` : ''}`,
    margin + 4,
    y + 18.5
  );
  pdf.text(
    `Duración Master: Lado A ${docData.sideADuration} · Lado B ${docData.sideBDuration} · Plazo estimado: ${docData.turnaroundWeeks}`,
    margin + 4,
    y + 23.5
  );

  y += 33;

  // 3. Especificaciones Técnicas (2 columnas)
  pdf.setTextColor(9, 9, 11);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(9);
  pdf.text('ESPECIFICACIONES TÉCNICAS DE FABRICACIÓN', margin, y);
  y += 2.5;

  const specs: Array<[string, string]> = [
    ['Cinta Magnética', docData.tapeFormulationLabel],
    ['Carcasa C-0', `${docData.shellColorName} (${docData.mechanismLabel})`],
    ['Impresión Cuerpo', docData.printMethodLabel],
    ['Carátula J-Card', docData.jCardLabel],
    ['Estuche Exterior', docData.caseLabel],
    ['Proceso Taller', docData.assemblyModeLabel],
    ['Extras / Acabados', docData.extrasSummary],
    ['Despacho Chile', docData.shippingLabel]
  ];

  const colW = contentWidth / 2;
  const rowH = 6.5;
  specs.forEach(([label, value], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const rx = margin + col * colW;
    const ry = y + row * rowH;

    pdf.setDrawColor(210, 208, 200);
    pdf.setLineWidth(0.2);
    pdf.rect(rx, ry, colW, rowH, 'S');

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(82, 82, 91);
    pdf.text(`${label}:`, rx + 2.5, ry + 4.3);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(9, 9, 11);
    const valLines = pdf.splitTextToSize(value, colW - 35);
    pdf.text(valLines[0] || value, rx + 33, ry + 4.3);
  });

  y += Math.ceil(specs.length / 2) * rowH + 7;

  // 4. Tabla de Desglose de Costos en CLP
  pdf.setTextColor(9, 9, 11);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(9);
  pdf.text('DESGLOSE DETALLADO DE COSTOS (CLP)', margin, y);
  y += 2.5;

  const drawTableHeader = (topY: number) => {
    pdf.setFillColor(9, 9, 11);
    pdf.rect(margin, topY, contentWidth, 7, 'F');
    pdf.setTextColor(248, 245, 238);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(7.8);
    pdf.text('CONCEPTO DE FABRICACIÓN', margin + 3, topY + 4.7);
    pdf.text('UNITARIO', margin + contentWidth - 36, topY + 4.7, { align: 'right' });
    pdf.text('SUBTOTAL CLP', margin + contentWidth - 3, topY + 4.7, { align: 'right' });
    return topY + 7;
  };

  y = drawTableHeader(y);

  docData.items.forEach((item, idx) => {
    const nameLines = pdf.splitTextToSize(item.name, contentWidth - 68);
    const lineCount = Math.min(2, nameLines.length);
    const itemHeight = lineCount > 1 ? 9.5 : 6.4;

    if (y + itemHeight > pageHeight - 52) {
      pdf.addPage();
      y = 16;
      y = drawTableHeader(y);
    }

    if (idx % 2 === 1) {
      pdf.setFillColor(248, 245, 238);
      pdf.rect(margin, y, contentWidth, itemHeight, 'F');
    }

    pdf.setDrawColor(226, 225, 220);
    pdf.setLineWidth(0.2);
    pdf.line(margin, y + itemHeight, margin + contentWidth, y + itemHeight);

    pdf.setTextColor(9, 9, 11);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.text(nameLines.slice(0, 2), margin + 3, y + 4.3);

    pdf.setFont('courier', 'normal');
    pdf.setFontSize(7.8);
    pdf.setTextColor(82, 82, 91);
    pdf.text(item.unitClpFormatted, margin + contentWidth - 36, y + 4.3, { align: 'right' });

    pdf.setFont('courier', 'bold');
    pdf.setTextColor(9, 9, 11);
    pdf.text(item.totalClpFormatted, margin + contentWidth - 3, y + 4.3, { align: 'right' });

    y += itemHeight;
  });

  y += 5;

  if (y > pageHeight - 58) {
    pdf.addPage();
    y = 18;
  }

  // 5. Resumen Financiero & Modalidad 50/50
  const summaryWidth = contentWidth;
  const summaryHeight = docData.hasTax ? 36 : 31;
  pdf.setFillColor(248, 245, 238);
  pdf.setDrawColor(9, 9, 11);
  pdf.setLineWidth(0.45);
  pdf.rect(margin, y, summaryWidth, summaryHeight, 'FD');

  let sy = y + 6;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(63, 63, 70);

  pdf.text('Subtotal Producción:', margin + 4, sy);
  pdf.setFont('courier', 'bold');
  pdf.setTextColor(9, 9, 11);
  pdf.text(docData.subtotalClpFormatted, margin + summaryWidth - 4, sy, { align: 'right' });
  sy += 5.2;

  if (docData.hasTax) {
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(63, 63, 70);
    pdf.text(`IVA (${docData.taxPctLabel}):`, margin + 4, sy);
    pdf.setFont('courier', 'bold');
    pdf.setTextColor(9, 9, 11);
    pdf.text(docData.taxClpFormatted, margin + summaryWidth - 4, sy, { align: 'right' });
    sy += 5.2;
  }

  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(63, 63, 70);
  pdf.text(`Despacho estimado (${docData.shippingLabel}):`, margin + 4, sy);
  pdf.setFont('courier', 'bold');
  pdf.setTextColor(9, 9, 11);
  pdf.text(docData.shippingClpFormatted, margin + summaryWidth - 4, sy, { align: 'right' });
  sy += 6;

  // Barra de Total Final
  pdf.setFillColor(234, 168, 27);
  pdf.rect(margin, y + summaryHeight - 13, summaryWidth, 13, 'F');
  pdf.setDrawColor(9, 9, 11);
  pdf.line(margin, y + summaryHeight - 13, margin + summaryWidth, y + summaryHeight - 13);

  pdf.setTextColor(9, 9, 11);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.text(`TOTAL PRESUPUESTO (${docData.unitPriceClpFormatted} / ud)`, margin + 4, y + summaryHeight - 4.8);

  pdf.setFont('courier', 'bold');
  pdf.setFontSize(12);
  pdf.text(docData.totalClpFormatted, margin + summaryWidth - 4, y + summaryHeight - 4.6, { align: 'right' });

  y += summaryHeight + 4;

  // Bloque Anticipo 50% / Saldo 50%
  pdf.setFillColor(9, 9, 11);
  pdf.rect(margin, y, contentWidth, 11, 'F');
  pdf.setTextColor(248, 245, 238);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(8.2);
  pdf.text(`ANTICIPO 50% INICIO TALLER: ${docData.depositClpFormatted}`, margin + 4, y + 6.8);
  pdf.setTextColor(234, 168, 27);
  pdf.text(`SALDO 50% CONTRA CONTROL QC: ${docData.balanceClpFormatted}`, margin + contentWidth - 4, y + 6.8, {
    align: 'right'
  });

  y += 15;

  if (docData.productionNotes) {
    pdf.setTextColor(82, 82, 91);
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(8);
    const notesLines = pdf.splitTextToSize(`Notas del proyecto: ${docData.productionNotes}`, contentWidth);
    pdf.text(notesLines.slice(0, 2), margin, y);
  }

  // Pie de página
  pdf.setDrawColor(210, 208, 200);
  pdf.line(margin, pageHeight - 14, margin + contentWidth, pageHeight - 14);
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(7.2);
  pdf.setTextColor(113, 113, 122);
  pdf.text(
    'Crono Cassette Chile · Valores expresados en Pesos Chilenos (CLP) · Vigencia referencial según matriz de planta.',
    margin,
    pageHeight - 9
  );
  pdf.text(`${docData.quoteSerial}`, pageWidth - margin, pageHeight - 9, { align: 'right' });

  return pdf.output('blob');
}

export function generateQuotePdfFile(
  docData: QuotePdfDocumentData,
  logoDataUrl?: string | null
): { file: File; blob: Blob } {
  const blob = generateQuotePdfBlob(docData, logoDataUrl);
  const file = new File([blob], docData.filename, { type: 'application/pdf' });
  return { file, blob };
}
