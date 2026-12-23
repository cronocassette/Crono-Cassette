import React, { useEffect, useMemo, useState } from 'react';
import {
  Settings,
  Save,
  Plus,
  Trash2,
  CheckCircle,
  Camera,
  RotateCcw,
  Calculator,
  Wallet,
  Loader2
} from 'lucide-react';
import {
  IndexedPricingMatrix,
  StoreRelease,
  TapeFormulationType,
  C0ShellItem,
  ShellCategoryType,
  JCardStyleType,
  ShellPrintMethodType,
  CompensationConfig,
  FactoryOperator
} from '../types';
import {
  DEFAULT_C0_SHELLS,
  DEFAULT_INDEXED_PRICING,
  VOLUME_TIERS,
  calculateCassetteQuote,
  normalizePricingMatrix
} from '../lib/pricingEngine';
import { DEFAULT_COMPENSATION_CONFIG } from '../lib/compensationEngine';
import { AdminCompensationPanel, FourPocketsSummary } from './AdminCompensationPanel';

interface AdminPricingManagerProps {
  pricingMatrix: IndexedPricingMatrix;
  onUpdatePricingMatrix: (updated: IndexedPricingMatrix) => void | Promise<void>;
  releases: StoreRelease[];
  onAddRelease: (release: StoreRelease) => void | Promise<void>;
  onUpdateReleaseStock: (releaseId: string, newStock: number) => void | Promise<void>;
  onDeleteRelease: (releaseId: string) => void | Promise<void>;
  c0Shells?: C0ShellItem[];
  onSaveC0Shell?: (
    shellId: string,
    patch: { stockUnits?: number; imageUrl?: string }
  ) => Promise<boolean> | void;
  onUpdateC0ShellStock?: (shellId: string, newStock: number) => void | Promise<void>;
  onUpdateC0ShellPhoto?: (shellId: string, newImageUrl: string) => void | Promise<void>;
  onAddC0Shell?: (newShell: C0ShellItem) => void | Promise<void>;
  compensationConfig?: CompensationConfig;
  onUpdateCompensationConfig?: (updated: CompensationConfig) => void | Promise<void>;
  operators?: FactoryOperator[];
}

const formatClp = (val: number) => `$${Math.round(val).toLocaleString('es-CL')}`;

const inputCls = 'editorial-input px-2.5 py-1.5 font-mono text-xs tabular-nums';
const highlightInputCls =
  'editorial-input px-2.5 py-1.5 font-mono text-xs font-bold tabular-nums bg-[var(--bg-surface-alt)] border-[var(--border-strong)]';

export const AdminPricingManager: React.FC<AdminPricingManagerProps> = ({
  pricingMatrix,
  onUpdatePricingMatrix,
  releases,
  onAddRelease,
  onUpdateReleaseStock,
  onDeleteRelease,
  c0Shells = DEFAULT_C0_SHELLS,
  onSaveC0Shell,
  onUpdateC0ShellStock,
  onUpdateC0ShellPhoto,
  onAddC0Shell,
  compensationConfig = DEFAULT_COMPENSATION_CONFIG,
  onUpdateCompensationConfig = () => {},
  operators = []
}) => {
  const [activeTab, setActiveTab] = useState<'pricing' | 'compensation' | 'c0-stock' | 'releases'>('pricing');
  const [formData, setFormData] = useState<IndexedPricingMatrix>(() => normalizePricingMatrix(pricingMatrix));
  const [savedAlert, setSavedAlert] = useState<boolean>(false);
  const [confirmDeleteReleaseId, setConfirmDeleteReleaseId] = useState<string | null>(null);

  useEffect(() => {
    setFormData(normalizePricingMatrix(pricingMatrix));
  }, [pricingMatrix]);

  const [simUnits, setSimUnits] = useState<number>(100);
  const [simDuration, setSimDuration] = useState<number>(60);
  const [simJCard, setSimJCard] = useState<JCardStyleType>('J_1_EXTENDED');
  const [simPrint, setSimPrint] = useState<ShellPrintMethodType>('NONE_BLANK');
  const [simSeal, setSimSeal] = useState<boolean>(true);

  const simBaseInput = useMemo(
    () => ({
      quantity: simUnits,
      numberOfTapes: 1,
      audioSourceType: 'DUPLICATE_AUDIO' as const,
      sideAMinutes: Math.floor(simDuration / 2),
      sideASeconds: 0,
      sideBMinutes: Math.ceil(simDuration / 2),
      sideBSeconds: 0,
      tapeFormulation: 'TYPE_I_FERRIC' as const,
      shellType: 'SOLID_COLOR' as const,
      mechanism: 'WELDED_SONIC_SEAL' as const,
      leaderTapeColor: 'STANDARD_CLEAR' as const,
      printMethod: simPrint,
      jCardType: simJCard,
      packagingCase: 'NORELCO_CLEAR_CLEAR' as const,
      includeOCardSlipcase: false,
      polyShrinkwrapped: simSeal,
      analogPreMastering: false,
      shippingCarrier: 'pickup'
    }),
    [simUnits, simDuration, simJCard, simPrint, simSeal]
  );

  const simAuto = useMemo(
    () => calculateCassetteQuote({ ...simBaseInput, assemblyMode: 'AUTO' }, formData),
    [simBaseInput, formData]
  );
  const simManual = useMemo(
    () => calculateCassetteQuote({ ...simBaseInput, assemblyMode: 'MANUAL' }, formData),
    [simBaseInput, formData]
  );

  const [showNewShellForm, setShowNewShellForm] = useState(false);
  const [newShellName, setNewShellName] = useState('');
  const [newShellSku, setNewShellSku] = useState(`C0-CRONO-${c0Shells.length + 1}`);
  const [newShellType, setNewShellType] = useState<ShellCategoryType>('SOLID_COLOR');
  const [newShellHex, setNewShellHex] = useState('#FF5500');
  const [newShellImage, setNewShellImage] = useState(
    'https://images.unsplash.com/photo-1541689592655-f5f52825a3b8?auto=format&fit=crop&w=600&q=80'
  );
  const [newShellStock, setNewShellStock] = useState(2000);
  const [newShellUnitCostClp, setNewShellUnitCostClp] = useState(DEFAULT_INDEXED_PRICING.cassetteBaseClp);
  const [newShellDesc, setNewShellDesc] = useState('Carcasa C-0 de alta precisión importada para duplicación.');

  const [shellDrafts, setShellDrafts] = useState<
    Record<string, { stockUnits: string; imageUrl: string }>
  >({});
  const [savingShellId, setSavingShellId] = useState<string | null>(null);
  const [isSavingAllShells, setIsSavingAllShells] = useState(false);
  const [savedShellFlashId, setSavedShellFlashId] = useState<string | null>(null);

  const getShellDraft = (shell: C0ShellItem) => {
    const draft = shellDrafts[shell.id];
    if (draft) return draft;
    return {
      stockUnits: String(shell.stockUnits),
      imageUrl: shell.imageUrl || ''
    };
  };

  const parseDraftStock = (raw: string) => {
    if (raw.trim() === '') return 0;
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  };

  const updateShellDraft = (
    shell: C0ShellItem,
    patch: Partial<{ stockUnits: string; imageUrl: string }>
  ) => {
    setShellDrafts((prev) => {
      const current = prev[shell.id] || {
        stockUnits: String(shell.stockUnits),
        imageUrl: shell.imageUrl || ''
      };
      const next = { ...current, ...patch };
      const unchanged =
        parseDraftStock(next.stockUnits) === shell.stockUnits &&
        next.stockUnits.trim() !== '' &&
        next.imageUrl.trim() === (shell.imageUrl || '').trim();
      if (unchanged) {
        const copy = { ...prev };
        delete copy[shell.id];
        return copy;
      }
      return { ...prev, [shell.id]: next };
    });
  };

  const isShellDirty = (shell: C0ShellItem) => {
    const draft = shellDrafts[shell.id];
    if (!draft) return false;
    return (
      parseDraftStock(draft.stockUnits) !== shell.stockUnits ||
      draft.imageUrl.trim() !== (shell.imageUrl || '').trim()
    );
  };

  const discardShellDraft = (shellId: string) => {
    setShellDrafts((prev) => {
      const copy = { ...prev };
      delete copy[shellId];
      return copy;
    });
  };

  const saveSingleShell = async (shell: C0ShellItem): Promise<boolean> => {
    const draft = getShellDraft(shell);
    const nextStock = parseDraftStock(draft.stockUnits);
    const nextImageUrl = draft.imageUrl.trim();
    if (nextImageUrl.length > 600) return false;

    setSavingShellId(shell.id);
    try {
      let ok = true;
      if (onSaveC0Shell) {
        const result = await onSaveC0Shell(shell.id, {
          stockUnits: nextStock,
          imageUrl: nextImageUrl
        });
        ok = result !== false;
      } else {
        if (onUpdateC0ShellStock && nextStock !== shell.stockUnits) {
          await onUpdateC0ShellStock(shell.id, nextStock);
        }
        if (onUpdateC0ShellPhoto && nextImageUrl !== (shell.imageUrl || '').trim()) {
          await onUpdateC0ShellPhoto(shell.id, nextImageUrl);
        }
      }
      if (ok) {
        discardShellDraft(shell.id);
        setSavedShellFlashId(shell.id);
        setTimeout(() => {
          setSavedShellFlashId((cur) => (cur === shell.id ? null : cur));
        }, 2500);
      }
      return ok;
    } finally {
      setSavingShellId((cur) => (cur === shell.id ? null : cur));
    }
  };

  const dirtyShells = c0Shells.filter(isShellDirty);

  const saveAllDirtyShells = async () => {
    if (dirtyShells.length === 0 || isSavingAllShells) return;
    setIsSavingAllShells(true);
    try {
      for (const shell of dirtyShells) {
        await saveSingleShell(shell);
      }
    } finally {
      setIsSavingAllShells(false);
    }
  };

  const [newTitle, setNewTitle] = useState('');
  const [newArtist, setNewArtist] = useState('');
  const [newLabel, setNewLabel] = useState('Crono Cassette');
  const [newCatNo, setNewCatNo] = useState(`CRONO-${String(releases.length + 1).padStart(3, '0')}`);
  const [newGenre, setNewGenre] = useState('Synthwave');
  const [newPriceClp, setNewPriceClp] = useState(9500);
  const [newStock, setNewStock] = useState(50);
  const [newColorHex] = useState('#FFD000');
  const [newColorName] = useState('Amarillo Ámbar Hi-Fi');
  const [newFormulation] = useState<TapeFormulationType>('TYPE_I_FERRIC');
  const [newCLength, setNewCLength] = useState(40);
  const [newTracklistA] = useState('Pista 1, Pista 2, Pista 3');
  const [newTracklistB] = useState('Pista 4, Pista 5, Pista 6');

  const updateNum = (field: keyof IndexedPricingMatrix, rawValue: string) => {
    const parsed = parseFloat(rawValue);
    setFormData((prev) => ({
      ...prev,
      [field]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
    }));
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdatePricingMatrix(formData);
    setSavedAlert(true);
    setTimeout(() => setSavedAlert(false), 3500);
  };

  const handleResetDefaults = () => {
    setFormData({ ...DEFAULT_INDEXED_PRICING });
  };

  const handleCreateShell = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShellName) return;

    const newShell: C0ShellItem = {
      id: `c0-${Date.now()}`,
      sku: newShellSku,
      name: newShellName,
      type: newShellType,
      bgHex: newShellHex,
      textColor: '#FFFFFF',
      imageUrl: newShellImage,
      stockUnits: newShellStock,
      unitCostClp: newShellUnitCostClp,
      inStock: newShellStock > 0,
      description: newShellDesc,
      finishLabel:
        newShellType === 'SOLID_COLOR'
          ? 'Sólido Opaco'
          : newShellType === 'FULL_CLEAR'
            ? 'Cristalino'
            : newShellType === 'METALLIC'
              ? 'Metalizado Galvanizado'
              : 'Translúcido Tintado'
    };

    if (onAddC0Shell) await onAddC0Shell(newShell);
    setShowNewShellForm(false);
    setNewShellName('');
  };

  const handleCreateRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newArtist) return;

    const created: StoreRelease = {
      id: `rel-${Date.now()}`,
      title: newTitle,
      artist: newArtist,
      label: newLabel,
      catalogNumber: newCatNo,
      year: new Date().getFullYear(),
      genre: newGenre,
      priceClp: newPriceClp,
      priceUsd: 0,
      stockUnits: newStock,
      isSoldOut: newStock <= 0,
      shellColorHex: newColorHex,
      shellColorName: newColorName,
      tapeFormulation: newFormulation,
      cLength: newCLength,
      packagingDesc: 'Caja Norelco Cristal + J-Card 3 paneles tríptico',
      description: 'Edición física oficial en cassette masterizada y prensada en el taller de Crono Cassette Santiago.',
      tracksSideA: newTracklistA.split(',').map((t) => t.trim()),
      tracksSideB: newTracklistB.split(',').map((t) => t.trim())
    };

    await onAddRelease(created);
    setNewTitle('');
    setNewArtist('');
    setNewCatNo(`CRONO-${String(releases.length + 2).padStart(3, '0')}`);
  };

  return (
    <div className="space-y-6">
      {/* Header del Panel de Control */}
      <div className="editorial-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[var(--radius-control)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] flex items-center justify-center shrink-0">
            <Settings className="w-4 h-4" />
          </div>
          <div>
            <h2 className="type-h2 font-bold text-[var(--text-primary)]">
              Estructura de Costos y Stock de Planta
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Horas de taller, proveedores externalizados de imprenta, márgenes de utilidad y stock físico en CLP
            </p>
          </div>
        </div>

        <div className="editorial-panel-firm flex flex-wrap items-center gap-1 p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('pricing')}
            className={`px-3 py-1.5 rounded-[var(--radius-control)] cursor-pointer font-semibold transition-colors ${
              activeTab === 'pricing'
                ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Matriz de Costos (CLP)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('compensation')}
            className={`px-3 py-1.5 rounded-[var(--radius-control)] cursor-pointer font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'compensation'
                ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Pagos, Etapas &amp; Socios</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('c0-stock')}
            className={`px-3 py-1.5 rounded-[var(--radius-control)] cursor-pointer font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'c0-stock'
                ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Stock Carcasas C-0 ({c0Shells.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('releases')}
            className={`px-3 py-1.5 rounded-[var(--radius-control)] cursor-pointer font-semibold transition-colors ${
              activeTab === 'releases'
                ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Ediciones Tienda ({releases.length})
          </button>
        </div>
      </div>

      {/* Pestaña 1: Matriz completa de costos Excel en CLP */}
      {activeTab === 'pricing' && (
        <form
          onSubmit={handleSavePricing}
          className="editorial-card p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                Estructura de costos indexada al cotizador web (CLP)
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Cada valor guardado actualiza inmediatamente el cálculo de precios para todos los clientes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {savedAlert && (
                <div
                  className="px-3 py-1.5 rounded-[var(--radius-control)] border text-xs font-semibold flex items-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--status-ok-bg)',
                    borderColor: 'var(--status-ok-border)',
                    color: 'var(--status-ok-text)'
                  }}
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Matriz guardada e indexada</span>
                </div>
              )}
              <button
                type="button"
                onClick={handleResetDefaults}
                className="editorial-btn editorial-btn-ghost px-3 py-2 text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Valores base</span>
              </button>
              <button
                type="submit"
                className="editorial-btn editorial-btn-primary px-4 py-2 text-xs"
              >
                <Save className="w-4 h-4" />
                <span>Guardar e indexar a la web</span>
              </button>
            </div>
          </div>

          {/* 4 Bloques de costos (Imprenta unificada en un solo proveedor) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            {/* Bloque 1 */}
            <div className="editorial-panel-firm p-4 space-y-3">
              <div className="border-b border-[var(--border-subtle)] pb-2.5">
                <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)] mb-1.5">
                  01 · Cassette Crono Base y Hardware
                </span>
                <span className="text-[11px] text-[var(--text-secondary)] block">
                  Cassette CRONO + Czero + Norelco + Cinta base
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-primary)] mb-1">
                  Valor Base Cassette CRONO C-60 (CLP / ud)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formData.cassetteBaseClp}
                  onChange={(e) => updateNum('cassetteBaseClp', e.target.value)}
                  className={highlightInputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Delta Min. Cinta (CLP)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.tapeMinuteCostClp}
                    onChange={(e) => updateNum('tapeMinuteCostClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Recargo Tipo II Cromo</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.chromeSurchargeClp}
                    onChange={(e) => updateNum('chromeSurchargeClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Delta Sólida (CLP)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.shellSolidDeltaClp}
                    onChange={(e) => updateNum('shellSolidDeltaClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Delta Tintada (CLP)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.shellTintedDeltaClp}
                    onChange={(e) => updateNum('shellTintedDeltaClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Delta Cristalina (CLP)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.shellClearDeltaClp}
                    onChange={(e) => updateNum('shellClearDeltaClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Delta Metalizada (CLP)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.shellMetallicDeltaClp}
                    onChange={(e) => updateNum('shellMetallicDeltaClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                  Adicional Mecanismo 5 Tornillos (CLP)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formData.fiveScrewDeltaClp}
                  onChange={(e) => updateNum('fiveScrewDeltaClp', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            {/* Bloque 2 */}
            <div className="editorial-panel-firm p-4 space-y-3">
              <div className="border-b border-[var(--border-subtle)] pb-2.5">
                <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)] mb-1.5">
                  02 · Procesos Internos Taller Crono
                </span>
                <span className="text-[11px] text-[var(--text-secondary)] block">
                  Valorización fija por lote de horas y máquinas
                </span>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                  Proceso Gestión Comercial (1 hr)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formData.gestionComercialClp}
                  onChange={(e) => updateNum('gestionComercialClp', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Dimens. Automático</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.dimensionadoAutoClp}
                    onChange={(e) => updateNum('dimensionadoAutoClp', e.target.value)}
                    className={highlightInputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Proceso Manual</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.dimensionadoManualClp}
                    onChange={(e) => updateNum('dimensionadoManualClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                  Modo Dimensionado por Defecto en Web
                </label>
                <select
                  value={formData.dimensionadoModoDefault}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      dimensionadoModoDefault: e.target.value as 'AUTO' | 'MANUAL'
                    }))
                  }
                  className={inputCls}
                >
                  <option value="AUTO">Automático Máquina CRONO ({formatClp(formData.dimensionadoAutoClp)})</option>
                  <option value="MANUAL">Proceso Manual Taller ({formatClp(formData.dimensionadoManualClp)})</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Master + Test (1 hr)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.procesoMasterClp}
                    onChange={(e) => updateNum('procesoMasterClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Cassette Test Sony CCP</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.cassetteTestSonyClp}
                    onChange={(e) => updateNum('cassetteTestSonyClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Duplicación y Ensamble</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.duplicacionEnsambleClp}
                    onChange={(e) => updateNum('duplicacionEnsambleClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Depreciación Máquinas</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.depreciacionMaquinasClp}
                    onChange={(e) => updateNum('depreciacionMaquinasClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                  Otro Adicional Taller (Fijo CLP)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formData.otroTallerClp}
                  onChange={(e) => updateNum('otroTallerClp', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            {/* Bloque 3 Unificado: Proveedor Imprenta (Cassette UV/Tampo + Carátulas J-Card) */}
            <div className="editorial-panel-firm p-4 space-y-4 md:col-span-2">
              <div className="border-b border-[var(--border-subtle)] pb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)] mb-1.5">
                    03 · Proveedor Imprenta Único (Cassette + Carátulas)
                  </span>
                  <span className="text-[11px] text-[var(--text-secondary)] block">
                    Todo el trabajo externalizado en una sola imprenta: impresión UV/tampo sobre cassette, extras y carátulas J-Card con traslado
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Sub-sección: Cassette & Complementos */}
                <div className="space-y-2.5">
                  <div className="text-[11px] font-mono font-bold uppercase tracking-wide text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1">
                    Impresión sobre cassette y extras
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Impresión UV / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.imprentaUvCassetteUnitClp}
                        onChange={(e) => updateNum('imprentaUvCassetteUnitClp', e.target.value)}
                        className={highlightInputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Tampo 1 Color / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.imprentaTampo1UnitClp}
                        onChange={(e) => updateNum('imprentaTampo1UnitClp', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Tampo 2 Col. / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.imprentaTampo2UnitClp}
                        onChange={(e) => updateNum('imprentaTampo2UnitClp', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Adhesivo Cassette / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.adhesivoCassetteUnitClp}
                        onChange={(e) => updateNum('adhesivoCassetteUnitClp', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Faja / Caja Cartón / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.fajaCajaCartonUnitClp}
                        onChange={(e) => updateNum('fajaCajaCartonUnitClp', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Cupón Descarga / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.cuponDescargaUnitClp}
                        onChange={(e) => updateNum('cuponDescargaUnitClp', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Sticker EAN-13 / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.barcodeStickerUnitClp}
                        onChange={(e) => updateNum('barcodeStickerUnitClp', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Otro Adicional Lote</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.otroImprenta1LotClp}
                        onChange={(e) => updateNum('otroImprenta1LotClp', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                {/* Sub-sección: Carátulas J-Card & Traslado */}
                <div className="space-y-2.5">
                  <div className="text-[11px] font-mono font-bold uppercase tracking-wide text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1">
                    Carátulas J-Card, arranques y traslado
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">J-Card 1 Panel / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.caratulaPanel1UnitClp}
                        onChange={(e) => updateNum('caratulaPanel1UnitClp', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">J-Card 2 Paneles / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.caratulaPanel2UnitClp}
                        onChange={(e) => updateNum('caratulaPanel2UnitClp', e.target.value)}
                        className={highlightInputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">J-Card 3 Paneles / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.caratulaPanel3UnitClp}
                        onChange={(e) => updateNum('caratulaPanel3UnitClp', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">J-Card 4-6 Paneles / ud</label>
                      <input
                        type="number"
                        min={0}
                        value={formData.caratulaPanel4PlusUnitClp}
                        onChange={(e) => updateNum('caratulaPanel4PlusUnitClp', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                        Arranque imprenta fijo por orden (CLP · Opción A sin saltos)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.caratulaSetup50a75Clp}
                        onChange={(e) => {
                          const val = Math.max(0, parseFloat(e.target.value) || 0);
                          setFormData((prev) => ({
                            ...prev,
                            caratulaSetup50a75Clp: val,
                            caratulaSetup75a100Clp: val
                          }));
                        }}
                        className={highlightInputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                      Traslado Imprenta (Fijo por lote CLP)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formData.trasladoImprentaClp}
                      onChange={(e) => updateNum('trasladoImprentaClp', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Bloque 4 */}
            <div className="editorial-panel-firm p-4 space-y-3 md:col-span-2">
              <div className="border-b border-[var(--border-subtle)] pb-2.5">
                <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)] mb-1.5">
                  04 · Sellado, Estuches Norelco, Utilidad Crono e IVA
                </span>
                <span className="text-[11px] text-[var(--text-secondary)] block">
                  Márgenes de utilidad por volumen (&lt;50 fijo / ≥50 variable), sellado celofán e IVA web en CLP
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Sellado Unitario (CLP / ud)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.selladoUnitClp}
                    onChange={(e) => updateNum('selladoUnitClp', e.target.value)}
                    className={highlightInputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Delta Norelco Negra / ud</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.norelcoBlackDeltaClp}
                    onChange={(e) => updateNum('norelcoBlackDeltaClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Delta Norelco Neón / ud</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.norelcoFluoDeltaClp}
                    onChange={(e) => updateNum('norelcoFluoDeltaClp', e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Utilidad &lt; 50 Uds (% · default 10%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={formData.utilidadMenor50Pct}
                    onChange={(e) => updateNum('utilidadMenor50Pct', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Utilidad ≥ 50 Uds (% · default 10%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={formData.utilidadMayorIgual50Pct}
                    onChange={(e) => updateNum('utilidadMayorIgual50Pct', e.target.value)}
                    className={highlightInputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Pre-Mastering Analógico (CLP)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.analogPreMasteringClp}
                    onChange={(e) => updateNum('analogPreMasteringClp', e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Otro Terminación (Lote CLP)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.otroFinalClp}
                    onChange={(e) => updateNum('otroFinalClp', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">IVA Aplicado Web (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="1"
                    value={formData.ivaPct}
                    onChange={(e) => updateNum('ivaPct', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Simulador en vivo estilo Excel (Automático vs Manual) */}
          <div className="editorial-panel-firm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] flex items-center justify-center shrink-0">
                  <Calculator className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                    Simulador en vivo: Proceso Automático vs Manual
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Verifica al instante cómo impactan los valores editados en una orden real de fabricación.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 font-mono text-xs">
                <label className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] px-2.5 py-1.5">
                  <span className="text-[var(--text-muted)]">Uds:</span>
                  <input
                    type="number"
                    min={30}
                    value={simUnits}
                    onChange={(e) => setSimUnits(Math.max(30, parseInt(e.target.value) || 100))}
                    className="w-14 bg-transparent font-bold text-right tabular-nums text-[var(--text-primary)] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] px-2.5 py-1.5">
                  <span className="text-[var(--text-muted)]">C-xx:</span>
                  <input
                    type="number"
                    min={10}
                    max={110}
                    value={simDuration}
                    onChange={(e) => setSimDuration(Math.max(10, parseInt(e.target.value) || 60))}
                    className="w-12 bg-transparent font-bold text-right tabular-nums text-[var(--text-primary)] focus:outline-none"
                  />
                </label>
                <select
                  value={simJCard}
                  onChange={(e) => setSimJCard(e.target.value as JCardStyleType)}
                  className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] px-2.5 py-1.5 font-sans font-semibold text-[var(--text-primary)]"
                >
                  <option value="NONE">Sin Carátula</option>
                  <option value="J_0_STANDARD">Carátula 1 Panel (J-0)</option>
                  <option value="J_1_EXTENDED">Carátula 2 Paneles</option>
                  <option value="J_2_EXTENDED">Carátula 3 Paneles</option>
                </select>
                <select
                  value={simPrint}
                  onChange={(e) => setSimPrint(e.target.value as ShellPrintMethodType)}
                  className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] px-2.5 py-1.5 font-sans font-semibold text-[var(--text-primary)]"
                >
                  <option value="NONE_BLANK">Sin Imp. Cassette</option>
                  <option value="DIRECT_UV_LED_4COLOR">UV Directo 4/4</option>
                  <option value="TAMPOGRAPHY_1COLOR">Tampo 1 Color</option>
                  <option value="TAMPOGRAPHY_2COLOR">Tampo 2 Colores</option>
                  <option value="PAPER_LABEL_DIE_CUT">Adhesivo Papel</option>
                </select>
                <label className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] px-2.5 py-1.5 font-sans font-semibold text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simSeal}
                    onChange={(e) => setSimSeal(e.target.checked)}
                    className="accent-[var(--accent-primary)]"
                  />
                  <span>Sellado</span>
                </label>
              </div>
            </div>

            <div className="editorial-card-sm overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-color)] bg-[var(--bg-surface-alt)] text-left font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="py-2.5 px-3 font-semibold">Concepto estructura Excel</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Total Auto</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Total Manual</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Unitario Auto</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Unitario Manual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                  <tr>
                    <td className="py-2.5 px-3 font-sans font-semibold text-[var(--text-primary)]">
                      Cassette CRONO (Kit C-{simAuto.bracketedCLength} × {simUnits} uds)
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold">{formatClp(simAuto.costStructure.cassetteBaseTotalClp)}</td>
                    <td className="py-2.5 px-3 text-right font-bold">{formatClp(simManual.costStructure.cassetteBaseTotalClp)}</td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">{formatClp(simAuto.costStructure.cassetteBaseUnitClp)}</td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">{formatClp(simManual.costStructure.cassetteBaseUnitClp)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-sans text-[var(--text-secondary)]">
                      Procesos Internos Taller (Gestión + Dimensionado + Master + Test Sony + Dup. + Depreciación)
                    </td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simAuto.costStructure.tallerInternalTotalClp)}</td>
                    <td className="py-2.5 px-3 text-right font-bold" style={{ color: 'var(--status-danger-text)' }}>
                      {formatClp(simManual.costStructure.tallerInternalTotalClp)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">{formatClp(simAuto.costStructure.tallerInternalTotalClp / simUnits)}</td>
                    <td className="py-2.5 px-3 text-right font-bold" style={{ color: 'var(--status-danger-text)' }}>
                      {formatClp(simManual.costStructure.tallerInternalTotalClp / simUnits)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-sans text-[var(--text-secondary)]">
                      Proveedor Imprenta (UV / Tampo / Extras + Carátulas J-Card + Traslado)
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {formatClp(simAuto.costStructure.imprentaCassetteTotalClp + simAuto.costStructure.imprentaCaratulasTotalClp)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {formatClp(simManual.costStructure.imprentaCassetteTotalClp + simManual.costStructure.imprentaCaratulasTotalClp)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">
                      {formatClp((simAuto.costStructure.imprentaCassetteTotalClp + simAuto.costStructure.imprentaCaratulasTotalClp) / simUnits)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">
                      {formatClp((simManual.costStructure.imprentaCassetteTotalClp + simManual.costStructure.imprentaCaratulasTotalClp) / simUnits)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-sans text-[var(--text-secondary)]">Sellado Celofán y Terminación</td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simAuto.costStructure.selladoExtrasTotalClp)}</td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simManual.costStructure.selladoExtrasTotalClp)}</td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">{formatClp(simAuto.costStructure.selladoExtrasTotalClp / simUnits)}</td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">{formatClp(simManual.costStructure.selladoExtrasTotalClp / simUnits)}</td>
                  </tr>
                  <tr className="bg-[var(--bg-surface-alt)] font-bold">
                    <td className="py-2.5 px-3 font-sans">Valor Producción (Sin Cassette Base)</td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simAuto.costStructure.productionSubtotalClp)}</td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simManual.costStructure.productionSubtotalClp)}</td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simAuto.costStructure.productionSubtotalClp / simUnits)}</td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simManual.costStructure.productionSubtotalClp / simUnits)}</td>
                  </tr>
                  <tr className="bg-[var(--bg-surface-alt)] font-bold">
                    <td className="py-2.5 px-3 font-sans">Valor Final Cassette Neto (Costo Planta)</td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simAuto.costStructure.netProductionCostClp)}</td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simManual.costStructure.netProductionCostClp)}</td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simAuto.costStructure.netProductionCostClp / simUnits)}</td>
                    <td className="py-2.5 px-3 text-right">{formatClp(simManual.costStructure.netProductionCostClp / simUnits)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-sans font-bold" style={{ color: 'var(--status-warn-text)' }}>
                      Utilidad CRONO ({simAuto.costStructure.utilityPct}%)
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold">{formatClp(simAuto.costStructure.utilityAmountClp)}</td>
                    <td className="py-2.5 px-3 text-right font-bold">{formatClp(simManual.costStructure.utilityAmountClp)}</td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">{formatClp(simAuto.costStructure.utilityAmountClp / simUnits)}</td>
                    <td className="py-2.5 px-3 text-right text-[var(--text-muted)]">{formatClp(simManual.costStructure.utilityAmountClp / simUnits)}</td>
                  </tr>
                  <tr className="bg-[var(--bg-surface-invert)] text-[var(--text-invert)] font-extrabold text-sm border-t border-[var(--border-strong)]">
                    <td className="py-3 px-3 font-sans">
                      Valor Final Cliente ({formData.ivaPct > 0 ? `+ IVA ${formData.ivaPct}%` : 'Neto'})
                    </td>
                    <td className="py-3 px-3 text-right">{formatClp(simAuto.totalAmountClp)} CLP</td>
                    <td className="py-3 px-3 text-right">{formatClp(simManual.totalAmountClp)} CLP</td>
                    <td className="py-3 px-3 text-right">{formatClp(simAuto.unitPriceClp)}</td>
                    <td className="py-3 px-3 text-right">{formatClp(simManual.unitPriceClp)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <FourPocketsSummary
              quote={simAuto}
              pricingMatrix={formData}
              compensationConfig={compensationConfig}
              operators={operators}
              compact
            />

            {/* Escala comparativa de los 9 tramos (Opción A: utilidad pareja + fijos reales diluidos) */}
            <div className="editorial-panel-firm p-4 space-y-3">
              <div>
                <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                  Curva de Precios por Volumen · 9 Tramos (30 a 500 copias)
                </h4>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Con utilidad pareja y arranque fijo único, el unitario baja automáticamente al repartir el tiempo de la Tapematic y la imprenta entre más unidades.
                </p>
              </div>
              <div className="overflow-x-auto border border-[var(--border-color)] rounded-[var(--radius-control)] bg-[var(--bg-surface)]">
                <table className="w-full text-left text-xs border-collapse font-mono tabular-nums">
                  <thead>
                    <tr className="bg-[var(--bg-surface-alt)] border-b border-[var(--border-color)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2 px-3 font-sans">Cantidad</th>
                      <th className="py-2 px-3 text-right">Fijos / ud</th>
                      <th className="py-2 px-3 text-right">Total CLP</th>
                      <th className="py-2 px-3 text-right">Unitario CLP</th>
                      <th className="py-2 px-3 text-right">Ahorro vs 30</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {(() => {
                      const base30 = calculateCassetteQuote(
                        { ...simBaseInput, quantity: 30, assemblyMode: 'AUTO' },
                        formData
                      );
                      return VOLUME_TIERS.map((tierQty) => {
                        const q = calculateCassetteQuote(
                          { ...simBaseInput, quantity: tierQty, assemblyMode: 'AUTO' },
                          formData
                        );
                        const printSetupClp =
                          simJCard !== 'NONE' ? Math.max(0, formData.caratulaSetup50a75Clp || 0) : 0;
                        const fixedPerUnit =
                          (q.costStructure.tallerInternalTotalClp + printSetupClp) / tierQty;
                        const savePct =
                          base30.unitPriceClp > 0
                            ? ((base30.unitPriceClp - q.unitPriceClp) / base30.unitPriceClp) * 100
                            : 0;
                        const isSelected = simUnits === tierQty;
                        return (
                          <tr
                            key={tierQty}
                            onClick={() => setSimUnits(tierQty)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] font-bold'
                                : 'hover:bg-[var(--bg-surface-alt)]'
                            }`}
                          >
                            <td className="py-2 px-3 font-sans font-semibold">
                              {tierQty} uds
                            </td>
                            <td className="py-2 px-3 text-right opacity-80">
                              {formatClp(fixedPerUnit)}
                            </td>
                            <td className="py-2 px-3 text-right font-bold">
                              {formatClp(q.totalAmountClp)}
                            </td>
                            <td className="py-2 px-3 text-right font-bold">
                              {formatClp(q.unitPriceClp)}
                            </td>
                            <td
                              className="py-2 px-3 text-right"
                              style={
                                !isSelected && savePct > 0
                                  ? { color: 'var(--status-ok-text)' }
                                  : undefined
                              }
                            >
                              {tierQty === 30 ? 'Base' : `-${savePct.toFixed(1)}%`}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Pestaña 2: Reglas de Pago por Etapa, Fondo de Máquinas y Socios */}
      {activeTab === 'compensation' && (
        <AdminCompensationPanel
          compensationConfig={compensationConfig}
          onUpdateCompensationConfig={onUpdateCompensationConfig}
          pricingMatrix={formData}
          operators={operators}
        />
      )}

      {/* Pestaña 2: Stock Carcasas C-0 y Fotos */}
      {activeTab === 'c0-stock' && (
        <div className="editorial-card p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                Inventario de Carcasas C-0 y Fotografías
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Ajusta las unidades disponibles o la URL de foto y pulsa <strong>Guardar</strong> para actualizar el stock en todo el sitio.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {dirtyShells.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={isSavingAllShells || savingShellId !== null}
                    onClick={() => setShellDrafts({})}
                    className="editorial-btn editorial-btn-ghost px-3 py-2 text-xs"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Descartar</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSavingAllShells || savingShellId !== null}
                    onClick={saveAllDirtyShells}
                    className="editorial-btn editorial-btn-accent px-4 py-2 text-xs"
                  >
                    {isSavingAllShells ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>
                      {isSavingAllShells
                        ? 'Guardando...'
                        : `Guardar cambios (${dirtyShells.length})`}
                    </span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setShowNewShellForm(!showNewShellForm)}
                className="editorial-btn editorial-btn-primary px-4 py-2 text-xs"
              >
                <Plus className="w-4 h-4" />
                <span>{showNewShellForm ? 'Cerrar formulario' : 'Agregar modelo C-0'}</span>
              </button>
            </div>
          </div>

          {showNewShellForm && (
            <form onSubmit={handleCreateShell} className="editorial-panel-firm p-4 space-y-4 text-xs">
              <span className="font-display font-bold text-sm block text-[var(--text-primary)]">
                Nuevo modelo de carcasa C-0
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Nombre comercial</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Naranja Neón Translúcido"
                    value={newShellName}
                    onChange={(e) => setNewShellName(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Código SKU planta</label>
                  <input
                    type="text"
                    required
                    value={newShellSku}
                    onChange={(e) => setNewShellSku(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Tipo de acabado</label>
                  <select
                    value={newShellType}
                    onChange={(e) => setNewShellType(e.target.value as ShellCategoryType)}
                    className={inputCls}
                  >
                    <option value="SOLID_COLOR">Sólido Opaco</option>
                    <option value="TINTED_TRANSPARENT">Translúcido Tintado</option>
                    <option value="FULL_CLEAR">Cristalino Studio Clear</option>
                    <option value="METALLIC">Metalizado Galvanizado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Valor unitario ref. (CLP)</label>
                  <input
                    type="number"
                    min={0}
                    value={newShellUnitCostClp}
                    onChange={(e) => setNewShellUnitCostClp(parseInt(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">URL fotografía real</label>
                  <input
                    type="url"
                    required
                    value={newShellImage}
                    onChange={(e) => setNewShellImage(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Color HEX</label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      value={newShellHex}
                      onChange={(e) => setNewShellHex(e.target.value)}
                      className="w-8 h-8 rounded-[var(--radius-control)] border border-[var(--border-color)] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={newShellHex}
                      onChange={(e) => setNewShellHex(e.target.value)}
                      className={`${inputCls} uppercase`}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Stock inicial (unidades)</label>
                  <input
                    type="number"
                    min={0}
                    value={newShellStock}
                    onChange={(e) => setNewShellStock(parseInt(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Descripción técnica del acabado</label>
                <input
                  type="text"
                  value={newShellDesc}
                  onChange={(e) => setNewShellDesc(e.target.value)}
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                className="editorial-btn editorial-btn-primary py-2 px-4 text-xs"
              >
                Guardar e indexar carcasa C-0
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {c0Shells.map((shell) => {
              const draft = getShellDraft(shell);
              const dirty = isShellDirty(shell);
              const isSavingThis = savingShellId === shell.id;
              const isFlashed = savedShellFlashId === shell.id;
              const draftStockValue = parseDraftStock(draft.stockUnits);
              const isUrlTooLong = draft.imageUrl.trim().length > 600;
              const statusStyle =
                draftStockValue <= 0
                  ? {
                      label: 'Agotado',
                      bg: 'var(--status-danger-bg)',
                      border: 'var(--status-danger-border)',
                      text: 'var(--status-danger-text)'
                    }
                  : draftStockValue < 100
                    ? {
                        label: 'Stock bajo',
                        bg: 'var(--status-warn-bg)',
                        border: 'var(--status-warn-border)',
                        text: 'var(--status-warn-text)'
                      }
                    : {
                        label: 'Disponible',
                        bg: 'var(--status-ok-bg)',
                        border: 'var(--status-ok-border)',
                        text: 'var(--status-ok-text)'
                      };

              return (
                <div
                  key={shell.id}
                  className={`editorial-card-sm flex flex-col justify-between overflow-hidden group transition-colors ${
                    dirty ? 'border-[var(--border-strong)] ring-2 ring-[var(--accent-primary)]/40' : ''
                  }`}
                >
                  <div className="relative h-44 bg-[#151513] border-b border-[var(--border-color)] overflow-hidden flex items-center justify-center">
                    <img
                      src={draft.imageUrl.trim() || shell.imageUrl}
                      alt={shell.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <div
                      className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-[var(--radius-badge)] border text-[10px] font-mono font-bold"
                      style={{
                        backgroundColor: statusStyle.bg,
                        borderColor: statusStyle.border,
                        color: statusStyle.text
                      }}
                    >
                      {statusStyle.label}
                    </div>
                    <div
                      className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full border-2 border-white shadow-xs"
                      style={{ backgroundColor: shell.bgHex }}
                    />
                  </div>

                  <div className="p-4 space-y-3 text-xs flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                          {shell.sku} · {shell.finishLabel}
                        </span>
                        {dirty && (
                          <span
                            className="text-[10px] font-mono font-bold shrink-0"
                            style={{ color: 'var(--status-warn-text)' }}
                          >
                            Sin guardar
                          </span>
                        )}
                      </div>
                      <h4 className="font-display font-bold text-sm text-[var(--text-primary)] mt-0.5">
                        {shell.name}
                      </h4>
                      <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                        {shell.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--text-secondary)] font-medium">
                          Unidades disponibles
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isSavingThis || isSavingAllShells}
                            onClick={() =>
                              updateShellDraft(shell, {
                                stockUnits: String(Math.max(0, draftStockValue - 50))
                              })
                            }
                            title="Restar 50 unidades"
                            className="editorial-btn editorial-btn-ghost px-1.5 h-7 text-[11px] font-mono font-bold"
                          >
                            -50
                          </button>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            aria-label={`Stock de ${shell.name}`}
                            disabled={isSavingThis || isSavingAllShells}
                            value={draft.stockUnits}
                            onChange={(e) =>
                              updateShellDraft(shell, {
                                stockUnits: e.target.value
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && dirty && !isUrlTooLong) {
                                e.preventDefault();
                                void saveSingleShell(shell);
                              }
                            }}
                            className="editorial-input w-20 py-1 text-center font-mono tabular-nums font-bold text-xs"
                          />
                          <button
                            type="button"
                            disabled={isSavingThis || isSavingAllShells}
                            onClick={() =>
                              updateShellDraft(shell, {
                                stockUnits: String(draftStockValue + 50)
                              })
                            }
                            title="Sumar 50 unidades"
                            className="editorial-btn editorial-btn-ghost px-1.5 h-7 text-[11px] font-mono font-bold"
                          >
                            +50
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Camera className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                          <input
                            type="text"
                            disabled={isSavingThis || isSavingAllShells}
                            value={draft.imageUrl}
                            onChange={(e) =>
                              updateShellDraft(shell, { imageUrl: e.target.value })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && dirty && !isUrlTooLong) {
                                e.preventDefault();
                                void saveSingleShell(shell);
                              }
                            }}
                            placeholder="URL foto..."
                            className="editorial-input flex-1 px-2 py-1 font-mono text-[10px] text-[var(--text-secondary)]"
                          />
                        </div>
                        {isUrlTooLong && (
                          <p
                            className="text-[10px] font-medium"
                            style={{ color: 'var(--status-danger-text)' }}
                          >
                            La URL supera el máximo de 600 caracteres.
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        {dirty && (
                          <button
                            type="button"
                            disabled={isSavingThis || isSavingAllShells}
                            onClick={() => discardShellDraft(shell.id)}
                            className="editorial-btn editorial-btn-ghost px-2.5 py-1.5 text-[11px]"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Descartar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!dirty || isSavingThis || isSavingAllShells || isUrlTooLong}
                          onClick={() => void saveSingleShell(shell)}
                          className={`editorial-btn px-3 py-1.5 text-[11px] flex-1 justify-center ${
                            dirty ? 'editorial-btn-primary' : 'editorial-btn-ghost'
                          }`}
                        >
                          {isSavingThis ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Guardando...</span>
                            </>
                          ) : isFlashed && !dirty ? (
                            <>
                              <CheckCircle className="w-3.5 h-3.5" style={{ color: 'var(--status-ok-text)' }} />
                              <span>Guardado</span>
                            </>
                          ) : (
                            <>
                              <Save className="w-3.5 h-3.5" />
                              <span>{dirty ? 'Guardar cambios' : 'Sin cambios'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pestaña 3: Gestor de ediciones tienda */}
      {activeTab === 'releases' && (
        <div className="editorial-card p-6 space-y-6">
          <div className="pb-4 border-b border-[var(--border-subtle)]">
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Ediciones físicas disponibles en tienda
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Administra el inventario de cassettes editados por Crono y sellos asociados
            </p>
          </div>

          <form onSubmit={handleCreateRelease} className="editorial-panel-firm p-4 space-y-4 text-xs">
            <span className="font-display font-bold text-sm block text-[var(--text-primary)]">
              Publicar nueva edición en cassette
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Título del álbum / EP</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Santiago Vapor 1988"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Artista o banda</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Plaza Italia Dreamers"
                  value={newArtist}
                  onChange={(e) => setNewArtist(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Sello discográfico</label>
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Precio CLP</label>
                <input
                  type="number"
                  min={0}
                  value={newPriceClp}
                  onChange={(e) => setNewPriceClp(parseInt(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Stock de copias</label>
                <input
                  type="number"
                  min={0}
                  value={newStock}
                  onChange={(e) => setNewStock(parseInt(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Longitud C-xx</label>
                <input
                  type="number"
                  min={10}
                  max={110}
                  value={newCLength}
                  onChange={(e) => setNewCLength(parseInt(e.target.value) || 40)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[var(--text-secondary)]">Género</label>
                <input
                  type="text"
                  value={newGenre}
                  onChange={(e) => setNewGenre(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <button
              type="submit"
              className="editorial-btn editorial-btn-primary py-2 px-4 text-xs"
            >
              Publicar edición en tienda
            </button>
          </form>

          <div className="editorial-card-sm divide-y divide-[var(--border-subtle)] overflow-hidden text-xs">
            {releases.map((rel) => (
              <div key={rel.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--bg-surface-alt)] transition-colors">
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-9 h-9 rounded-[var(--radius-control)] border border-[var(--border-color)] shrink-0"
                    style={{ backgroundColor: rel.shellColorHex }}
                  />
                  <div>
                    <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                      {rel.title}
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {rel.artist} · {rel.catalogNumber} · {rel.label} ({rel.year})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span
                    className="font-mono tabular-nums font-bold text-sm"
                    style={{ color: 'var(--status-ok-text)' }}
                  >
                    ${rel.priceClp.toLocaleString('es-CL')} CLP
                  </span>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[var(--text-secondary)]">Stock:</span>
                    <input
                      type="number"
                      min={0}
                      value={rel.stockUnits}
                      onChange={(e) => onUpdateReleaseStock(rel.id, Math.max(0, parseInt(e.target.value) || 0))}
                      className="editorial-input w-16 p-1 text-center font-mono tabular-nums font-bold"
                    />
                  </div>

                  {confirmDeleteReleaseId === rel.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRelease(rel.id);
                          setConfirmDeleteReleaseId(null);
                        }}
                        className="editorial-btn px-2.5 py-1 text-[11px]"
                        style={{
                          backgroundColor: 'var(--status-danger-bg)',
                          borderColor: 'var(--status-danger-border)',
                          color: 'var(--status-danger-text)'
                        }}
                      >
                        Eliminar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteReleaseId(null)}
                        className="editorial-btn editorial-btn-ghost px-2.5 py-1 text-[11px]"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteReleaseId(rel.id)}
                      className="editorial-btn editorial-btn-ghost p-1.5"
                      aria-label={`Eliminar ${rel.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
