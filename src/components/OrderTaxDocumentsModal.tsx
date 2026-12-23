import React, { useState } from 'react';
import {
  X,
  FileText,
  Plus,
  Trash2,
  ExternalLink,
  Save,
  AlertTriangle,
  ReceiptText
} from 'lucide-react';
import type {
  CassetteOrder,
  TaxDocumentKind,
  TaxDocumentRecord,
  TaxDocumentStage
} from '../types';
import {
  MAX_TAX_DOCUMENTS_PER_ORDER,
  formatTaxDocKindLabel,
  formatTaxDocStageLabel,
  getSuggestedAmountForStage,
  sanitizeHttpsUrl,
  sanitizeTaxDocuments,
  validateTaxDocumentDraft
} from '../lib/taxDocuments';

interface OrderTaxDocumentsModalProps {
  order: CassetteOrder;
  onClose: () => void;
  onSave: (orderId: string, docs: TaxDocumentRecord[]) => Promise<void> | void;
}

const formatClp = (amount: number) => `$${Math.round(amount).toLocaleString('es-CL')} CLP`;

export const OrderTaxDocumentsModal: React.FC<OrderTaxDocumentsModalProps> = ({
  order,
  onClose,
  onSave
}) => {
  const [docs, setDocs] = useState<TaxDocumentRecord[]>(() => order.taxDocuments || []);
  const [kind, setKind] = useState<TaxDocumentKind>('BOLETA_39');
  const [stage, setStage] = useState<TaxDocumentStage>('DEPOSIT_50');
  const [folio, setFolio] = useState('');
  const [amountClp, setAmountClp] = useState<string>(() =>
    String(getSuggestedAmountForStage('DEPOSIT_50', order.quote))
  );
  const [issuedAt, setIssuedAt] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [pdfUrl, setPdfUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleStageChange = (nextStage: TaxDocumentStage) => {
    setStage(nextStage);
    const suggested = getSuggestedAmountForStage(nextStage, order.quote);
    if (suggested > 0) setAmountClp(String(suggested));
  };

  const handleAddDocument = () => {
    setErrorMsg(null);
    if (docs.length >= MAX_TAX_DOCUMENTS_PER_ORDER) {
      setErrorMsg(`Máximo ${MAX_TAX_DOCUMENTS_PER_ORDER} documentos por orden.`);
      return;
    }

    const validationError = validateTaxDocumentDraft({
      kind,
      stage,
      folio,
      amountClp,
      issuedAt,
      pdfUrl,
      notes
    });
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    const safeUrl = sanitizeHttpsUrl(pdfUrl);
    const cleanNotes = notes.trim();
    const newRecord: TaxDocumentRecord = {
      id: `tax-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      kind,
      stage,
      folio: folio.trim(),
      amountClp: Math.round(Number(amountClp)),
      issuedAt,
      ...(safeUrl ? { pdfUrl: safeUrl } : {}),
      ...(cleanNotes ? { notes: cleanNotes } : {})
    };

    setDocs((prev) => [...prev, newRecord]);
    setFolio('');
    setPdfUrl('');
    setNotes('');
  };

  const handleRemoveDocument = (id: string) => {
    setDocs((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const clean = sanitizeTaxDocuments(docs);
      await onSave(order.id, clean);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tax-docs-modal-title"
    >
      <div className="editorial-card w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Cabecera */}
        <div className="px-6 py-4 border-b border-[var(--border-color)] flex items-start justify-between gap-4 bg-[var(--bg-surface)]">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              <ReceiptText className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>Documentos tributarios · SII</span>
            </div>
            <h3
              id="tax-docs-modal-title"
              className="font-display font-bold text-lg text-[var(--text-primary)] mt-0.5"
            >
              Boletas y Facturas — {order.orderNumber}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {order.artistName} — {order.projectTitle} · Total: {formatClp(order.quote.totalAmountClp)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de boletas y facturas"
            className="p-2 rounded-[var(--radius-control)] hover:bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Nota guía gratuita SII */}
          <div className="editorial-panel-firm p-3.5 text-[11px] text-[var(--text-secondary)] leading-relaxed">
            <strong className="text-[var(--text-primary)]">Flujo actual ($0/mes):</strong> Emite la
            Boleta (DTE 39) o Factura (DTE 33) en el portal gratuito del SII (
            <span className="font-mono">sii.cl</span>), sube el PDF a Google Drive (o usa su enlace)
            y regístrala aquí. El cliente la verá al instante en su Portal del Cliente.
          </div>

          {/* Lista de documentos cargados */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm text-[var(--text-primary)]">
                Documentos adjuntos ({docs.length}/{MAX_TAX_DOCUMENTS_PER_ORDER})
              </span>
              {order.billing?.taxIdRUT && (
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                  RUT cliente: <strong className="text-[var(--text-primary)]">{order.billing.taxIdRUT}</strong>
                </span>
              )}
            </div>

            {docs.length === 0 ? (
              <div className="p-5 text-center border border-dashed border-[var(--border-color)] rounded-[var(--radius-control)] text-[var(--text-muted)] font-mono">
                Aún no hay boletas ni facturas registradas en esta orden.
              </div>
            ) : (
              <div className="space-y-2">
                {docs.map((docItem) => {
                  const safeLink = sanitizeHttpsUrl(docItem.pdfUrl);
                  return (
                    <div
                      key={docItem.id}
                      className="editorial-panel p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)]">
                            {formatTaxDocKindLabel(docItem.kind)}
                          </span>
                          <span className="editorial-tag bg-[var(--bg-surface-alt)] text-[var(--text-primary)]">
                            {formatTaxDocStageLabel(docItem.stage)}
                          </span>
                          <span className="font-mono font-bold text-[var(--text-primary)]">
                            Folio #{docItem.folio}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[var(--text-primary)]">
                            {formatClp(docItem.amountClp)}
                          </span>
                          <span>·</span>
                          <span>Fecha: {docItem.issuedAt}</span>
                          {docItem.notes && (
                            <>
                              <span>·</span>
                              <span className="italic">{docItem.notes}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {safeLink && (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="editorial-btn editorial-btn-ghost px-2.5 py-1.5 text-[11px]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Ver PDF</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveDocument(docItem.id)}
                          aria-label={`Quitar folio ${docItem.folio}`}
                          className="p-2 rounded-[var(--radius-control)] text-[var(--text-muted)] hover:text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Formulario para agregar nuevo documento */}
          <div className="editorial-panel-firm p-4 space-y-3.5">
            <div className="font-display font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>Registrar nueva Boleta o Factura</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">Tipo de documento</span>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as TaxDocumentKind)}
                  className="editorial-input w-full px-3 py-2 text-xs bg-[var(--bg-surface)]"
                >
                  <option value="BOLETA_39">Boleta Electrónica (DTE 39)</option>
                  <option value="FACTURA_33">Factura Electrónica (DTE 33)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">Etapa del pago</span>
                <select
                  value={stage}
                  onChange={(e) => handleStageChange(e.target.value as TaxDocumentStage)}
                  className="editorial-input w-full px-3 py-2 text-xs bg-[var(--bg-surface)]"
                >
                  <option value="DEPOSIT_50">Anticipo 50%</option>
                  <option value="BALANCE_50">Saldo final 50%</option>
                  <option value="TOTAL">Pago Total 100%</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">N° Folio SII *</span>
                <input
                  type="text"
                  value={folio}
                  onChange={(e) => setFolio(e.target.value)}
                  placeholder="Ej. 1042"
                  className="editorial-input w-full px-3 py-2 text-xs font-mono"
                  maxLength={40}
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">Monto (CLP) *</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={amountClp}
                  onChange={(e) => setAmountClp(e.target.value)}
                  className="editorial-input w-full px-3 py-2 text-xs font-mono"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">Fecha emisión *</span>
                <input
                  type="date"
                  value={issuedAt}
                  onChange={(e) => setIssuedAt(e.target.value)}
                  className="editorial-input w-full px-3 py-2 text-xs font-mono"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Enlace PDF (https:// opcional)
                </span>
                <input
                  type="url"
                  value={pdfUrl}
                  onChange={(e) => setPdfUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="editorial-input w-full px-3 py-2 text-xs"
                />
              </label>

              <label className="block space-y-1 sm:col-span-2">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Nota breve (opcional)
                </span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. Enviada al correo del cliente desde el portal SII"
                  className="editorial-input w-full px-3 py-2 text-xs"
                  maxLength={240}
                />
              </label>
            </div>

            {errorMsg && (
              <div
                className="p-2.5 rounded-[var(--radius-control)] border text-[11px] font-semibold flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--status-danger-bg)',
                  borderColor: 'var(--status-danger-border)',
                  color: 'var(--status-danger-text)'
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleAddDocument}
              className="editorial-btn editorial-btn-ink px-4 py-2 text-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar a la lista</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--border-color)] bg-[var(--bg-surface)] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="editorial-btn editorial-btn-ghost px-4 py-2 text-xs"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveAll}
            className="editorial-btn editorial-btn-primary px-5 py-2 text-xs"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Guardando...' : 'Guardar en la orden'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
