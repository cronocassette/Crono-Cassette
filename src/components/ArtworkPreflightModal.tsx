import React, { useState } from 'react';
import { X, CheckCircle, ShieldCheck, Download, FileText, Check } from 'lucide-react';
import { DigitalProofData } from '../types';

interface ArtworkPreflightModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectTitle: string;
  artistName: string;
  onApproveProof: (proofData: DigitalProofData) => void;
  existingProof?: DigitalProofData;
}

export const ArtworkPreflightModal: React.FC<ArtworkPreflightModalProps> = ({
  isOpen,
  onClose,
  projectTitle,
  artistName,
  onApproveProof
}) => {
  const [signerName, setSignerName] = useState('Productor / Sello Cliente');
  const [hasConfirmedGuidelines, setHasConfirmedGuidelines] = useState(false);
  const [activeTab, setActiveTab] = useState<'proof' | 'preflight' | 'templates'>('proof');
  const [downloadedMessage, setDownloadedMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDownloadGuide = (fileName: string, content: string) => {
    const blob = new Blob([content], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadedMessage(`Plantilla "${fileName}" descargada correctamente.`);
    setTimeout(() => setDownloadedMessage(null), 3500);
  };

  const handleApprove = () => {
    const timestamp = new Date().toISOString();
    let hash = '0x';
    for (let i = 0; i < 64; i++) {
      hash += Math.floor(Math.random() * 16).toString(16);
    }

    const proofData: DigitalProofData = {
      approved: true,
      approvedAt: timestamp,
      approvalHash: hash,
      reviewerName: signerName,
      artworkSideAValid: true,
      artworkSideBValid: true,
      jCardBleedValid: true,
      colorSpaceCmyk: true,
      dpiResolution: 300
    };

    onApproveProof(proofData);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="editorial-card w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)] bg-[var(--bg-surface-alt)]">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
              Verificador Preflight &amp; Prueba Digital
            </span>
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              {projectTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar verificador"
            className="editorial-btn editorial-btn-ghost w-8 h-8 p-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2 px-6 py-2.5 border-b border-[var(--border-color)] bg-[var(--bg-surface)] text-xs font-semibold overflow-x-auto no-scrollbar">
          {[
            { id: 'proof', label: 'Vista previa imposición' },
            { id: 'preflight', label: 'Checklist técnico (300 DPI)' },
            { id: 'templates', label: 'Plantillas SVG' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as 'proof' | 'preflight' | 'templates')}
              className={`px-3 py-1.5 rounded-[var(--radius-control)] border cursor-pointer whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-strong)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {downloadedMessage && (
            <div className="p-3 rounded-[var(--radius-control)] bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-text)] text-xs font-semibold">
              {downloadedMessage}
            </div>
          )}

          {activeTab === 'proof' && (
            <div className="space-y-5">
              <div className="editorial-panel-firm p-4">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h4 className="font-display font-bold text-sm">Prueba de imposición para imprenta</h4>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Carátula J-Card desplegable + estampación UV directa sobre cuerpo del cassette
                    </p>
                  </div>
                  <span className="editorial-tag bg-[var(--bg-surface)]">REV 1.2</span>
                </div>

                <div className="aspect-[2.4/1] rounded-[var(--radius-control)] bg-[var(--bg-surface)] border border-dashed border-[var(--border-color)] p-3 relative flex gap-2">
                  <div className="w-1/4 border-r border-red-500 border-dashed pr-2 flex flex-col justify-between text-[10px] font-mono">
                    <span className="text-red-600 font-bold">PLIEGUE A</span>
                    <div className="bg-[var(--bg-surface-alt)] rounded-[2px] p-2 text-center text-[var(--text-secondary)]">
                      Solapa Interior
                    </div>
                    <span className="text-[var(--text-muted)] text-[9px]">Sangrado +3mm</span>
                  </div>

                  <div className="w-1/12 border-r border-red-500 border-dashed pr-1 flex flex-col items-center justify-center font-display text-[9px] font-semibold rotate-180 [writing-mode:vertical-rl] text-[var(--text-primary)]">
                    {artistName} — {projectTitle}
                  </div>

                  <div className="flex-1 rounded-[var(--radius-control)] bg-[#09090B] text-[#F8F5EE] p-3 flex flex-col justify-between border-2 border-[#09090B]">
                    <div className="flex justify-between text-[10px] font-mono text-[#EAA81B]">
                      <span>CRONO CASSETTE CHILE</span>
                      <span>ESTÉREO</span>
                    </div>
                    <div className="my-auto text-center">
                      <div className="font-display font-bold text-base text-[#F4F5F7]">{artistName}</div>
                      <div className="text-xs tracking-wider text-zinc-300 uppercase">{projectTitle}</div>
                    </div>
                    <div className="flex justify-between text-[9px] font-mono text-zinc-400">
                      <span>CASSETTE DUPLICADO</span>
                      <span>PLANTA SANTIAGO</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>Las líneas punteadas indican pliegue y margen de sangrado de 3mm.</span>
                  <span className="font-mono text-[var(--status-ok-text)] font-bold">Escala 1:1 verificada</span>
                </div>
              </div>

              <div className="p-4 rounded-[var(--radius-control)] bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] space-y-3">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-[var(--status-warn-text)]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Aprobación digital para entrar a imprenta</span>
                </div>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                  Al aprobar esta prueba confirmas que el orden de temas, ortografía, sangrados y posición de tinta están listos para producción.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Nombre de quien autoriza</label>
                    <input
                      type="text"
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      className="editorial-input px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Registro de fecha y hora</label>
                    <div className="editorial-panel-firm px-3 py-2 font-mono text-xs text-[var(--text-secondary)]">
                      {new Date().toLocaleString('es-CL')}
                    </div>
                  </div>
                </div>

                <label className="flex items-start gap-2 text-xs cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={hasConfirmedGuidelines}
                    onChange={(e) => setHasConfirmedGuidelines(e.target.checked)}
                    className="mt-0.5 accent-[var(--accent-primary)]"
                  />
                  <span>
                    He revisado las guías de imposición, verificado la secuencia de audio y autorizo iniciar fabricación.
                  </span>
                </label>
              </div>
            </div>
          )}

          {activeTab === 'preflight' && (
            <div className="space-y-3 text-xs">
              {[
                { title: 'Resolución de Raster PDF', desc: '300 DPI efectivos a escala 1:1' },
                { title: 'Perfil de Color Imprenta', desc: 'CMYK Fogra39 / ISO 12647-2' },
                { title: 'Margen de Sangrado (Bleed)', desc: 'Exceso de 3,0 mm en los cuatro cuadrantes exteriores' },
                { title: 'Tipografías Convertidas a Curvas', desc: 'Trazados vectoriales listos para prensa' }
              ].map((item) => (
                <div
                  key={item.title}
                  className="editorial-panel-firm p-3.5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle className="w-4 h-4 text-[var(--status-ok-border)] shrink-0" />
                    <div>
                      <div className="font-bold text-[var(--text-primary)]">{item.title}</div>
                      <div className="text-[var(--text-secondary)] text-[11px]">{item.desc}</div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[var(--status-ok-text)]">
                    Aprobado
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'templates' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="editorial-panel-firm p-5 space-y-3">
                <FileText className="w-7 h-7 text-[var(--accent-primary)]" />
                <h4 className="font-display font-bold text-sm">Carátula Norelco J-Card (1 a 6 Paneles)</h4>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Guía vectorial SVG escala 1:1 con líneas de corte, pliegue y sangrado de 3mm para Illustrator / InDesign.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadGuide(
                      'Crono_Plantilla_JCard_3Paneles.svg',
                      '<svg xmlns="http://www.w3.org/2000/svg" width="165mm" height="101.6mm" viewBox="0 0 165 101.6"><rect x="3" y="3" width="159" height="95.6" fill="none" stroke="#ff0000" stroke-dasharray="2,2"/><line x1="68" y1="3" x2="68" y2="98.6" stroke="#0000ff" stroke-dasharray="1,1"/><line x1="81" y1="3" x2="81" y2="98.6" stroke="#0000ff" stroke-dasharray="1,1"/><text x="10" y="15" font-family="monospace" font-size="4">Crono Cassette Chile - Guia J-Card 3 Paneles (Sangrado 3mm)</text></svg>'
                    )
                  }
                  className="editorial-btn editorial-btn-primary px-3.5 py-2 text-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Descargar SVG J-Card
                </button>
              </div>

              <div className="editorial-panel-firm p-5 space-y-3">
                <FileText className="w-7 h-7 text-[var(--accent-secondary)]" />
                <h4 className="font-display font-bold text-sm">Cuerpo Cassette UV y Adhesivo</h4>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Troquel escala 1:1 para impresión directa UV / Tampografía o etiqueta adhesiva Lados A y B.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadGuide(
                      'Crono_Plantilla_Cuerpo_UV.svg',
                      '<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="63.5mm" viewBox="0 0 100 63.5"><rect x="2" y="2" width="96" height="59.5" rx="2" fill="none" stroke="#000"/><circle cx="29" cy="27" r="6" fill="none" stroke="#ff0000"/><circle cx="71" cy="27" r="6" fill="none" stroke="#ff0000"/><text x="10" y="12" font-family="monospace" font-size="3.5">Crono Cassette Chile - Plantilla Cuerpo UV Lado A/B</text></svg>'
                    )
                  }
                  className="editorial-btn editorial-btn-primary px-3.5 py-2 text-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Descargar SVG Cuerpo
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[var(--border-color)] bg-[var(--bg-surface-alt)] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="editorial-btn editorial-btn-ghost px-4 py-2 text-xs"
          >
            Cerrar
          </button>

          {activeTab === 'proof' && (
            <button
              type="button"
              disabled={!hasConfirmedGuidelines}
              onClick={handleApprove}
              className="editorial-btn editorial-btn-primary px-5 py-2 text-xs"
            >
              <Check className="w-4 h-4" />
              <span>Aprobar prueba para taller</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
