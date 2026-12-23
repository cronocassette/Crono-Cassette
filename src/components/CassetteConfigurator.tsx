import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Disc,
  Layers,
  Volume2,
  Printer,
  Package,
  Sparkles,
  ShieldCheck,
  Clock,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Share2,
  Bookmark,
  FileText,
  Truck,
  Sliders,
  Cloud
} from 'lucide-react';
import {
  calculateCassetteQuote,
  CassetteQuoteInput,
  SHELL_COLOR_PRESETS,
  TapeFormulationType,
  ShellMechanismType,
  LeaderTapeColorType,
  ShellPrintMethodType,
  JCardStyleType,
  NorelcoCaseStyleType,
  DimensionadoModeType,
  DEFAULT_C0_SHELLS,
  VOLUME_TIERS,
  getAdjacentVolumeTier,
  formatJCardLabel
} from '../lib/pricingEngine';
import { AudioMasterInspector } from './AudioMasterInspector';
import {
  AudioInspectionData,
  IndexedPricingMatrix,
  UserProfile,
  SavedQuote,
  ProjectAssetPackage,
  ShippingDetails,
  BillingDetails,
  UploadedAssetFile,
  C0ShellItem
} from '../types';
import { ShareQuotePdfModal } from './ShareQuotePdfModal';
import { buildQuotePdfDocumentData } from '../lib/quotePdf';
import { CloudFileSlotCard } from './CloudFileSlotCard';
import { formatRutChileno, validateRutChileno } from '../services/transbankWebpay';

/**
 * Diagrama de plegado esquemático para carátulas J-Card
 */
const JCardFoldDiagram: React.FC<{ type: string }> = ({ type }) => {
  switch (type) {
    case 'J_0_STANDARD':
      return (
        <div className="h-16 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-control)] p-1.5 flex items-center justify-center">
          <div className="flex h-full border border-[var(--border-color)] overflow-hidden font-mono text-[9px] text-[var(--text-primary)]">
            <div className="w-16 h-full bg-[var(--bg-surface-invert)] text-[var(--text-invert)] font-bold flex flex-col items-center justify-center border-r border-[var(--border-color)]">
              <span>Portada</span>
              <span className="text-[7px] opacity-80">68×102mm</span>
            </div>
            <div className="w-5 h-full bg-[var(--bg-surface)] flex items-center justify-center border-r border-dashed border-[var(--border-color)] text-[8px]">
              <span className="-rotate-90">Lomo</span>
            </div>
            <div className="w-7 h-full bg-[var(--bg-surface-alt)] flex items-center justify-center text-[7px] text-[var(--text-secondary)]">
              <span>Solapa</span>
            </div>
          </div>
        </div>
      );
    case 'J_1_EXTENDED':
      return (
        <div className="h-16 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-control)] p-1.5 flex items-center justify-center overflow-x-auto">
          <div className="flex h-full border border-[var(--border-color)] overflow-hidden font-mono text-[9px] text-[var(--text-primary)]">
            <div className="w-14 h-full bg-[var(--bg-surface-invert)] text-[var(--text-invert)] font-bold flex flex-col items-center justify-center border-r border-[var(--border-color)]">
              <span>Portada</span>
              <span className="text-[7px] opacity-80">Panel 1</span>
            </div>
            <div className="w-5 h-full bg-[var(--bg-surface)] flex items-center justify-center border-r border-dashed border-[var(--border-color)] text-[8px]">
              <span className="-rotate-90">Lomo</span>
            </div>
            <div className="w-6 h-full bg-[var(--bg-surface-alt)] flex items-center justify-center border-r border-dashed border-[var(--border-color)] text-[7px] text-[var(--text-secondary)]">
              <span>Solapa</span>
            </div>
            <div className="w-14 h-full bg-[var(--bg-surface)] flex flex-col items-center justify-center text-[var(--text-primary)] text-[8px] font-bold">
              <span>Panel 2</span>
              <span className="text-[6px] text-[var(--text-muted)]">Créditos</span>
            </div>
          </div>
        </div>
      );
    case 'J_2_EXTENDED':
      return (
        <div className="h-16 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-control)] p-1.5 flex items-center justify-center overflow-x-auto">
          <div className="flex h-full border border-[var(--border-color)] overflow-hidden font-mono text-[9px] text-[var(--text-primary)]">
            <div className="w-12 h-full bg-[var(--bg-surface-invert)] text-[var(--text-invert)] font-bold flex flex-col items-center justify-center border-r border-[var(--border-color)]">
              <span>Frente</span>
              <span className="text-[7px] opacity-80">P.1</span>
            </div>
            <div className="w-4 h-full bg-[var(--bg-surface)] flex items-center justify-center border-r border-dashed border-[var(--border-color)] text-[7px]">
              <span className="-rotate-90">Lomo</span>
            </div>
            <div className="w-5 h-full bg-[var(--bg-surface-alt)] flex items-center justify-center border-r border-dashed border-[var(--border-color)] text-[7px]">
              <span>Sol</span>
            </div>
            <div className="w-11 h-full bg-[var(--bg-surface)] border-r border-dashed border-[var(--border-color)] flex flex-col items-center justify-center text-[7px] font-bold">
              <span>Panel 2</span>
              <span className="text-[6px] text-[var(--text-muted)]">Letras</span>
            </div>
            <div className="w-11 h-full bg-[var(--bg-surface-alt)] flex flex-col items-center justify-center text-[7px] font-bold">
              <span>Panel 3</span>
              <span className="text-[6px] text-[var(--text-muted)]">Fotos</span>
            </div>
          </div>
        </div>
      );
    case 'J_3_EXTENDED':
      return (
        <div className="h-16 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-control)] p-1.5 flex items-center justify-center overflow-x-auto">
          <div className="flex h-full border border-[var(--border-color)] overflow-hidden font-mono text-[8px] text-[var(--text-primary)]">
            <div className="w-10 h-full bg-[var(--bg-surface-invert)] text-[var(--text-invert)] font-bold flex items-center justify-center border-r border-[var(--border-color)]">
              Portada
            </div>
            <div className="w-4 h-full bg-[var(--bg-surface)] flex items-center justify-center border-r border-dashed border-[var(--border-color)] text-[6px]">
              <span className="-rotate-90">Lomo</span>
            </div>
            <div className="w-4 h-full bg-[var(--bg-surface-alt)] flex items-center justify-center border-r border-dashed border-[var(--border-color)] text-[6px]">
              Sol
            </div>
            <div className="w-9 h-full bg-[var(--bg-surface)] border-r border-dashed border-[var(--border-color)] flex items-center justify-center font-bold text-[7px]">
              P.2
            </div>
            <div className="w-9 h-full bg-[var(--bg-surface)] border-r border-dashed border-[var(--border-color)] flex items-center justify-center font-bold text-[7px]">
              P.3
            </div>
            <div className="w-9 h-full bg-[var(--bg-surface-alt)] flex items-center justify-center font-bold text-[7px]">
              P.4
            </div>
          </div>
        </div>
      );
    case 'J_4_EXTENDED':
      return (
        <div className="h-16 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-control)] p-1.5 flex items-center justify-center overflow-x-auto">
          <div className="flex h-full border border-[var(--border-color)] overflow-hidden font-mono text-[8px] text-[var(--text-primary)]">
            <div className="w-12 h-full bg-[var(--bg-surface-invert)] text-[var(--text-invert)] font-bold flex items-center justify-center border-r border-[var(--border-color)]">
              Booklet
            </div>
            <div className="w-4 h-full bg-[var(--bg-surface)] flex items-center justify-center border-r border-dashed border-[var(--border-color)] text-[6px]">
              <span className="-rotate-90">Lomo</span>
            </div>
            <div className="w-28 h-full bg-[var(--bg-surface)] flex flex-col items-center justify-center text-[7px]">
              <span className="font-bold">Folleto 5 Paneles</span>
              <span className="text-[6px] text-[var(--text-muted)]">Plegado en Cruz / Zig-Zag</span>
            </div>
          </div>
        </div>
      );
    case 'J_5_EXTENDED':
      return (
        <div className="h-16 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-control)] p-1.5 flex items-center justify-center overflow-x-auto">
          <div className="flex h-full border border-[var(--border-color)] overflow-hidden font-mono text-[8px] text-[var(--text-primary)]">
            <div className="w-14 h-full bg-[var(--bg-surface-invert)] text-[var(--text-invert)] font-bold flex items-center justify-center border-r border-[var(--border-color)]">
              Panorámica
            </div>
            <div className="w-4 h-full bg-[var(--bg-surface)] flex items-center justify-center border-r border-dashed border-[var(--border-color)] text-[6px]">
              <span className="-rotate-90">Lomo</span>
            </div>
            <div className="w-32 h-full bg-[var(--bg-surface)] flex flex-col items-center justify-center text-[7px]">
              <span className="font-bold">Acordeón 6 Paneles</span>
              <span className="text-[6px] text-[var(--text-muted)]">Lomo + 6 caras de 65mm c/u</span>
            </div>
          </div>
        </div>
      );
    default:
      return (
        <div className="h-16 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-control)] p-1.5 flex items-center justify-center text-[11px] font-mono text-[var(--text-muted)]">
          <span>Sin carátula impresa</span>
        </div>
      );
  }
};

interface CassetteConfiguratorProps {
  onOrderInitiated: (
    config: CassetteQuoteInput,
    meta: {
      artist: string;
      title: string;
      catalogNo: string;
      shellColorHex: string;
      shellColorName: string;
      notes?: string;
    },
    assets: ProjectAssetPackage,
    shipping?: ShippingDetails,
    billing?: BillingDetails,
    quoteSerial?: string,
    audioInspections?: { audioSideA?: AudioInspectionData; audioSideB?: AudioInspectionData }
  ) => void;
  onSaveQuote: (quote: SavedQuote) => void;
  onOpenProofModal?: () => void;
  pricingMatrix: IndexedPricingMatrix;
  currentUser: UserProfile | null;
  onOpenAuthModal: () => void;
  initialQuoteToEdit?: SavedQuote | null;
  c0Shells?: C0ShellItem[];
}

const fieldCls = 'editorial-input px-3 py-2 text-xs';

export const CassetteConfigurator: React.FC<CassetteConfiguratorProps> = ({
  onOrderInitiated,
  onSaveQuote,
  pricingMatrix,
  currentUser,
  onOpenAuthModal,
  initialQuoteToEdit,
  c0Shells = DEFAULT_C0_SHELLS
}) => {
  const [currentStep, setCurrentStep] = useState<number>(initialQuoteToEdit ? 11 : 1);

  const [artistName, setArtistName] = useState(initialQuoteToEdit?.artistName || 'CRONO SOUND LAB');
  const [projectTitle, setProjectTitle] = useState(initialQuoteToEdit?.projectTitle || 'SANTIAGO ANALOG MASTER');
  const [catalogNumber, setCatalogNumber] = useState(initialQuoteToEdit?.catalogNumber || 'CRONO-088');
  const [productionNotes, setProductionNotes] = useState(initialQuoteToEdit?.productionNotes || '');

  const [numberOfTapes, setNumberOfTapes] = useState<number>(initialQuoteToEdit?.config?.numberOfTapes || 1);

  const initialC0Shell = initialQuoteToEdit?.shellColorHex
    ? c0Shells.find((s) => s.bgHex.toLowerCase() === initialQuoteToEdit.shellColorHex.toLowerCase()) || c0Shells[0]
    : c0Shells[0];
  const [selectedC0Shell, setSelectedC0Shell] = useState<C0ShellItem>(initialC0Shell);

  // Mantener la carcasa seleccionada sincronizada con el stock en vivo desde Firestore
  useEffect(() => {
    if (!c0Shells.length) return;
    setSelectedC0Shell((prev) => {
      const updated = c0Shells.find((s) => s.id === prev.id);
      if (updated) return updated;
      return c0Shells.find((s) => s.stockUnits > 0) || c0Shells[0];
    });
  }, [c0Shells]);

  const initialColorPreset = initialQuoteToEdit?.shellColorHex
    ? SHELL_COLOR_PRESETS.find((p) => p.hex.toLowerCase() === initialQuoteToEdit.shellColorHex.toLowerCase()) ||
      SHELL_COLOR_PRESETS[0]
    : {
        id: initialC0Shell.id,
        name: initialC0Shell.name,
        hex: initialC0Shell.bgHex,
        type: initialC0Shell.type,
        bgHex: initialC0Shell.bgHex,
        textColor: initialC0Shell.textColor
      };
  const [selectedColorPreset, setSelectedColorPreset] = useState(initialColorPreset);
  const [mechanism, setMechanism] = useState<ShellMechanismType>(
    initialQuoteToEdit?.config?.mechanism || 'FIVE_SCREW_VINTAGE'
  );
  const [leaderTapeColor, setLeaderTapeColor] = useState<LeaderTapeColorType>(
    initialQuoteToEdit?.config?.leaderTapeColor || 'NEON_RED'
  );

  const [printMethod, setPrintMethod] = useState<ShellPrintMethodType>(
    initialQuoteToEdit?.config?.printMethod || 'NONE_BLANK'
  );

  const [packagingCase, setPackagingCase] = useState<NorelcoCaseStyleType>(
    initialQuoteToEdit?.config?.packagingCase || 'NORELCO_CLEAR_CLEAR'
  );
  const [includeOCardSlipcase, setIncludeOCardSlipcase] = useState<boolean>(
    initialQuoteToEdit?.config?.includeOCardSlipcase || false
  );

  const [jCardType, setJCardType] = useState<JCardStyleType>(
    initialQuoteToEdit?.config?.jCardType || 'NONE'
  );

  const [polyShrinkwrapped, setPolyShrinkwrapped] = useState<boolean>(
    initialQuoteToEdit?.config?.polyShrinkwrapped ?? false
  );
  const [includeBarcodeStickers, setIncludeBarcodeStickers] = useState<boolean>(
    initialQuoteToEdit?.config?.includeBarcodeStickers || false
  );
  const [includeObiStrip, setIncludeObiStrip] = useState<boolean>(
    initialQuoteToEdit?.config?.includeObiStrip || false
  );
  const [includeDownloadCards, setIncludeDownloadCards] = useState<boolean>(
    initialQuoteToEdit?.config?.includeDownloadCards || false
  );
  const [analogPreMastering, setAnalogPreMastering] = useState<boolean>(
    initialQuoteToEdit?.config?.analogPreMastering || false
  );
  const [rushProduction, setRushProduction] = useState<boolean>(
    initialQuoteToEdit?.config?.rushProduction || false
  );

  const [carrierMethod, setCarrierMethod] = useState<'starken' | 'chilexpress' | 'pickup'>(
    (initialQuoteToEdit?.shipping?.carrierMethod as 'starken' | 'chilexpress' | 'pickup') || 'starken'
  );
  const [shippingContactName, setShippingContactName] = useState(
    initialQuoteToEdit?.shipping?.fullName || currentUser?.name || ''
  );
  const [shippingPhone, setShippingPhone] = useState(
    initialQuoteToEdit?.shipping?.phone || currentUser?.phone || ''
  );
  const [shippingAddressLine1, setShippingAddressLine1] = useState(
    initialQuoteToEdit?.shipping?.addressLine1 || currentUser?.addressLine1 || ''
  );
  const [shippingCity, setShippingCity] = useState(
    initialQuoteToEdit?.shipping?.city || currentUser?.city || ''
  );
  const [shippingPostalCode, setShippingPostalCode] = useState(
    initialQuoteToEdit?.shipping?.postalCode || currentUser?.postalCode || ''
  );
  const [sameBilling, setSameBilling] = useState(true);
  const [billingRUT, setBillingRUT] = useState(
    initialQuoteToEdit?.billing?.taxIdRUT || currentUser?.rut || ''
  );

  const hydratedUserIdRef = useRef<string | null>(currentUser?.id || null);

  useEffect(() => {
    if (!currentUser || initialQuoteToEdit) return;
    if (hydratedUserIdRef.current === currentUser.id) return;
    hydratedUserIdRef.current = currentUser.id;
    setShippingContactName((prev) => prev || currentUser.name || '');
    setShippingPhone((prev) => prev || currentUser.phone || '');
    setShippingAddressLine1((prev) => prev || currentUser.addressLine1 || '');
    setShippingCity((prev) => prev || currentUser.city || '');
    setShippingPostalCode((prev) => prev || currentUser.postalCode || '');
    setBillingRUT((prev) => prev || currentUser.rut || '');
  }, [currentUser, initialQuoteToEdit]);

  const [audioSourceType, setAudioSourceType] = useState<'DUPLICATE_AUDIO' | 'BLANK_TAPE'>(
    initialQuoteToEdit?.config?.audioSourceType || 'DUPLICATE_AUDIO'
  );
  const [audioUploadTiming, setAudioUploadTiming] = useState<'NOW' | 'LATER'>('NOW');
  const [quantity, setQuantity] = useState<number>(initialQuoteToEdit?.config?.quantity || 0);
  const [sideAMinutes, setSideAMinutes] = useState<number>(initialQuoteToEdit?.config?.sideAMinutes || 20);
  const [sideASeconds, setSideASeconds] = useState<number>(initialQuoteToEdit?.config?.sideASeconds || 45);
  const [sideBMinutes, setSideBMinutes] = useState<number>(initialQuoteToEdit?.config?.sideBMinutes || 19);
  const [sideBSeconds, setSideBSeconds] = useState<number>(initialQuoteToEdit?.config?.sideBSeconds || 40);
  const [tapeFormulation, setTapeFormulation] = useState<TapeFormulationType>(
    initialQuoteToEdit?.config?.tapeFormulation || 'TYPE_I_FERRIC'
  );
  const [assemblyMode, setAssemblyMode] = useState<DimensionadoModeType>(
    initialQuoteToEdit?.config?.assemblyMode || pricingMatrix.dimensionadoModoDefault || 'AUTO'
  );

  const [assets, setAssets] = useState<ProjectAssetPackage>(initialQuoteToEdit?.assets || {});
  const [audioA, setAudioA] = useState<AudioInspectionData | undefined>(initialQuoteToEdit?.audioSideA);
  const [audioB, setAudioB] = useState<AudioInspectionData | undefined>(initialQuoteToEdit?.audioSideB);

  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);
  const [isSharePdfOpen, setIsSharePdfOpen] = useState(false);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);

  const [quoteSerial] = useState<string>(
    initialQuoteToEdit?.quoteSerial || `COT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
  );

  useEffect(() => {
    let active = true;
    fetch('/assets/aistudio/Crono_d685853b.png')
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob || !active) return;
        const reader = new FileReader();
        reader.onloadend = () => {
          if (active && typeof reader.result === 'string') {
            setLogoDataUrl(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {
        // El PDF funciona sin logo si falla la precarga
      });
    return () => {
      active = false;
    };
  }, []);

  const quoteInput: CassetteQuoteInput = useMemo(
    () => ({
      quantity,
      numberOfTapes,
      audioSourceType,
      assemblyMode,
      sideAMinutes,
      sideASeconds,
      sideBMinutes,
      sideBSeconds,
      tapeFormulation,
      shellType: selectedColorPreset.type,
      mechanism,
      leaderTapeColor,
      printMethod,
      jCardType,
      packagingCase,
      includeOCardSlipcase,
      polyShrinkwrapped,
      includeBarcodeStickers,
      includeObiStrip,
      includeDownloadCards,
      analogPreMastering,
      rushProduction,
      shippingCarrier: carrierMethod
    }),
    [
      quantity,
      numberOfTapes,
      audioSourceType,
      assemblyMode,
      sideAMinutes,
      sideASeconds,
      sideBMinutes,
      sideBSeconds,
      tapeFormulation,
      selectedColorPreset,
      mechanism,
      leaderTapeColor,
      printMethod,
      jCardType,
      packagingCase,
      includeOCardSlipcase,
      polyShrinkwrapped,
      includeBarcodeStickers,
      includeObiStrip,
      includeDownloadCards,
      analogPreMastering,
      rushProduction,
      carrierMethod
    ]
  );

  const quote = useMemo(() => {
    return calculateCassetteQuote(quoteInput, pricingMatrix);
  }, [quoteInput, pricingMatrix]);

  const sharePdfDocData = useMemo(
    () =>
      buildQuotePdfDocumentData({
        quoteSerial,
        artistName,
        projectTitle,
        catalogNumber,
        customerName: shippingContactName || currentUser?.name || 'Cliente / Sello',
        customerEmail: currentUser?.email || '',
        shellColorName: selectedColorPreset.name,
        shellColorHex: selectedColorPreset.hex,
        config: quoteInput,
        quote,
        productionNotes
      }),
    [
      quoteSerial,
      artistName,
      projectTitle,
      catalogNumber,
      shippingContactName,
      currentUser,
      selectedColorPreset,
      quoteInput,
      quote,
      productionNotes
    ]
  );

  const handleAudioAnalyzed = (
    side: 'A' | 'B',
    data: AudioInspectionData,
    uploadedAsset?: UploadedAssetFile
  ) => {
    if (side === 'A') {
      setAudioA(data);
      setAssets((prev) => ({
        ...prev,
        audioMasterSideA: uploadedAsset || prev.audioMasterSideA || {
          name: data.fileName,
          size: data.fileSize,
          type: 'audio/wav',
          uploadedAt: new Date().toISOString(),
          uploadedBy: 'CLIENT'
        }
      }));
      const mins = Math.floor(data.durationSeconds / 60);
      const secs = Math.round(data.durationSeconds % 60);
      setSideAMinutes(mins);
      setSideASeconds(secs);
    } else {
      setAudioB(data);
      setAssets((prev) => ({
        ...prev,
        audioMasterSideB: uploadedAsset || prev.audioMasterSideB || {
          name: data.fileName,
          size: data.fileSize,
          type: 'audio/wav',
          uploadedAt: new Date().toISOString(),
          uploadedBy: 'CLIENT'
        }
      }));
      const mins = Math.floor(data.durationSeconds / 60);
      const secs = Math.round(data.durationSeconds % 60);
      setSideBMinutes(mins);
      setSideBSeconds(secs);
    }
  };

  const showNotification = (msg: string) => {
    setNotificationMsg(msg);
    setTimeout(() => setNotificationMsg(null), 3500);
  };

  const handleSaveToProfile = () => {
    if (quantity < 30) {
      showNotification('Selecciona al menos 30 copias para guardar tu cotización.');
      return;
    }
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    const saved: SavedQuote = {
      id: initialQuoteToEdit?.id || `quot-${Date.now()}`,
      quoteSerial,
      userId: currentUser.id,
      customerName: shippingContactName || currentUser.name,
      customerEmail: currentUser.email,
      projectTitle: projectTitle || 'Proyecto Sin Título',
      artistName: artistName || 'Artista No Especificado',
      catalogNumber: catalogNumber || 'CRONO-S/N',
      config: quoteInput,
      quote,
      shellColorHex: selectedColorPreset.hex,
      shellColorName: selectedColorPreset.name,
      assets,
      audioSideA: audioA,
      audioSideB: audioB,
      shipping: {
        fullName: shippingContactName,
        phone: shippingPhone,
        addressLine1: shippingAddressLine1,
        city: shippingCity,
        postalCode: shippingPostalCode,
        country: 'Chile',
        carrierMethod
      },
      billing: {
        fullName: shippingContactName,
        taxIdRUT: billingRUT,
        phone: shippingPhone,
        addressLine1: shippingAddressLine1,
        city: shippingCity,
        postalCode: shippingPostalCode,
        country: 'Chile'
      },
      productionNotes,
      createdAt: initialQuoteToEdit?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'SAVED'
    };

    onSaveQuote(saved);
    showNotification(`Cotización ${quoteSerial} guardada en tu portal.`);
  };

  const handleShareQuote = () => {
    if (quantity < 30) {
      showNotification('Selecciona al menos 30 copias para compartir la cotización.');
      return;
    }
    setIsSharePdfOpen(true);
  };

  const handleProceedToCheckout = () => {
    if (quantity < 30) {
      showNotification('Selecciona al menos 30 copias para enviar el pedido.');
      return;
    }
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }

    if (!catalogNumber || catalogNumber.trim() === '') {
      showNotification('Introduce un número de catálogo para realizar el pedido.');
      setCurrentStep(11);
      return;
    }

    onOrderInitiated(
      quoteInput,
      {
        artist: artistName,
        title: projectTitle,
        catalogNo: catalogNumber,
        shellColorHex: selectedColorPreset.hex,
        shellColorName: selectedColorPreset.name,
        notes: productionNotes
      },
      assets,
      {
        fullName: shippingContactName,
        phone: shippingPhone,
        addressLine1: shippingAddressLine1,
        city: shippingCity,
        postalCode: shippingPostalCode,
        country: 'Chile',
        carrierMethod
      },
      {
        fullName: shippingContactName,
        taxIdRUT: billingRUT,
        phone: shippingPhone,
        addressLine1: shippingAddressLine1,
        city: shippingCity,
        postalCode: shippingPostalCode,
        country: 'Chile'
      },
      quoteSerial,
      {
        audioSideA: audioA,
        audioSideB: audioB
      }
    );
  };

  const missingValidationItems = useMemo(() => {
    const list: string[] = [];
    if (quantity < 30) {
      list.push('Cantidad de copias (mínimo 30 unidades)');
    }
    if (!catalogNumber || catalogNumber.trim() === '') {
      list.push('Número de Catálogo (requerido para prensado)');
    }
    if (!shippingContactName || shippingContactName.trim() === '') {
      list.push('Nombre de contacto para envío (Paso 8)');
    }
    if (!shippingAddressLine1 || shippingAddressLine1.trim() === '') {
      list.push('Dirección de despacho en Chile (Paso 8)');
    }
    if (!shippingPhone || shippingPhone.trim() === '') {
      list.push('Teléfono de contacto para el transportista (Paso 8)');
    }
    return list;
  }, [quantity, catalogNumber, shippingContactName, shippingAddressLine1, shippingPhone]);

  const stepsList = [
    { number: 1, title: 'Tipo de Pedido', badge: 'Casetes', icon: Disc },
    { number: 2, title: 'Número de cintas', badge: numberOfTapes === 1 ? '1 cinta' : `${numberOfTapes} cintas`, icon: Layers },
    { number: 3, title: 'Carcasa', badge: selectedColorPreset.name, icon: Sliders },
    { number: 4, title: 'Impresión en el cuerpo', badge: printMethod === 'NONE_BLANK' ? 'Sin impresión' : 'UV / Tampo', icon: Printer },
    { number: 5, title: 'Estuche exterior', badge: packagingCase === 'NONE_BULK' ? 'Sin estuche' : 'Norelco', icon: Package },
    { number: 6, title: 'Tarjeta J', badge: formatJCardLabel(jCardType), icon: FileText },
    { number: 7, title: 'Extras', badge: polyShrinkwrapped ? 'Celofán' : 'Ninguno', icon: Sparkles },
    { number: 8, title: 'Envío', badge: carrierMethod.toUpperCase(), icon: Truck },
    { number: 9, title: 'Audio y duración', badge: `C-${quote.bracketedCLength}`, icon: Volume2 },
    { number: 10, title: 'Diseño / Subida', badge: assets.jCardFrontCover ? 'Archivos' : 'Subida', icon: Upload },
    { number: 11, title: 'Revisar y Enviar', badge: 'Cotización', icon: CheckCircle2 }
  ];

  const prevBtnCls = 'editorial-btn editorial-btn-ghost px-4 py-2.5 text-xs';
  const nextBtnCls = 'editorial-btn editorial-btn-primary flex-1 py-2.5 px-4 text-xs';

  return (
    <div className="space-y-5">
      {notificationMsg && (
        <div className="editorial-card-sm fixed top-20 right-6 z-50 bg-[var(--bg-surface-invert)] text-[var(--text-invert)] px-4 py-2.5 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
          <span className="font-medium">{notificationMsg}</span>
        </div>
      )}

      {/* Header técnico del Cotizador */}
      <div className="editorial-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            <span className="w-1.5 h-1.5 bg-[var(--accent-primary)] inline-block" />
            <span>IEC 60094-7 · Serial {quoteSerial}</span>
          </div>
          <h1 className="type-h1 font-bold text-[var(--text-primary)]">
            Configurador de Fabricación
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Configuración paso a paso de tirada analógica · Presupuesto indexado a costos reales de planta
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleShareQuote}
            title="Generar PDF para descargar o compartir por WhatsApp"
            className="editorial-btn editorial-btn-ghost px-3.5 py-2 text-xs"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Compartir</span>
          </button>

          <button
            type="button"
            onClick={handleSaveToProfile}
            className="editorial-btn editorial-btn-primary px-4 py-2 text-xs"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Guardar cotización</span>
          </button>
        </div>
      </div>

      {/* Grid Principal: 3 Columnas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Columna 1: Stepper Izquierdo */}
        <div className="lg:col-span-3 editorial-card overflow-hidden divide-y divide-[var(--border-color)]">
          <div className="px-4 py-3 bg-[var(--bg-surface-alt)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-between">
            <span>Pasos de cotización</span>
            <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)]">
              {currentStep} / 11
            </span>
          </div>

          <div className="p-2 space-y-1">
            {stepsList.map((step) => {
              const isActive = currentStep === step.number;
              const isPast = currentStep > step.number;

              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => setCurrentStep(step.number)}
                  className={`w-full px-2.5 py-2 rounded-[var(--radius-control)] text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer border ${
                    isActive
                      ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-strong)] font-semibold'
                      : 'border-transparent hover:bg-[var(--bg-surface-alt)] text-[var(--text-secondary)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <span
                      className={`w-5 h-5 rounded-[var(--radius-badge)] flex items-center justify-center font-mono text-[11px] tabular-nums font-bold shrink-0 border ${
                        isActive
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]'
                          : isPast
                            ? 'border-[var(--status-ok-border)]'
                            : 'bg-[var(--bg-surface-alt)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                      }`}
                      style={
                        isPast && !isActive
                          ? {
                              backgroundColor: 'var(--status-ok-bg)',
                              color: 'var(--status-ok-text)'
                            }
                          : undefined
                      }
                    >
                      {step.number}
                    </span>
                    <span className="truncate">{step.title}</span>
                  </div>

                  <span
                    className={`text-[10px] font-mono shrink-0 truncate max-w-[82px] ${
                      isActive ? 'opacity-85' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {step.badge}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 bg-[var(--bg-surface-alt)] text-xs space-y-1">
            <span className="text-[11px] font-mono uppercase text-[var(--text-muted)] block">Plantillas de taller</span>
            <a
              href="#descargar-plantillas"
              onClick={(e) => {
                e.preventDefault();
                setCurrentStep(10);
              }}
              className="font-semibold text-[var(--text-primary)] underline underline-offset-2 flex items-center gap-1.5 hover:opacity-80"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Descargar PSD/PDF (J-Card + UV)</span>
            </a>
          </div>
        </div>

        {/* Columna 2: Área de Trabajo del Paso Activo */}
        <div className="lg:col-span-6 space-y-4">
          <div className="editorial-card p-6 space-y-5">
            {/* Header del Paso Actual */}
            <div className="border-b border-[var(--border-subtle)] pb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] font-mono tabular-nums font-bold text-sm flex items-center justify-center shrink-0">
                  {String(currentStep).padStart(2, '0')}
                </span>
                <div>
                  <h2 className="type-h2 font-bold text-[var(--text-primary)]">
                    {stepsList[currentStep - 1].title}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Paso {currentStep} de 11 · Actualización en tiempo real
                  </p>
                </div>
              </div>

              <span className="editorial-tag bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] hidden sm:inline-flex">
                IEC 60094-7
              </span>
            </div>

            {/* Paso 1: Tipo de Pedido */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-secondary)]">
                  Selecciona el formato de manufactura analógica para tu tirada:
                </p>

                <div className="editorial-card-sm p-4 bg-[var(--bg-surface-alt)] border-[var(--border-strong)] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-[var(--radius-control)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] flex items-center justify-center shrink-0">
                      <Disc className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-display font-bold text-sm text-[var(--text-primary)]">
                        Duplicación de Casetes de Audio (Crono Cassette)
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                        Corte en pancake exacto a medida, bancos Otari/Nakamichi, carcasas premium y acabados retail.
                      </div>
                    </div>
                  </div>
                  <span
                    className="editorial-tag shrink-0"
                    style={{
                      backgroundColor: 'var(--status-ok-bg)',
                      borderColor: 'var(--status-ok-border)',
                      color: 'var(--status-ok-text)'
                    }}
                  >
                    Activo
                  </span>
                </div>

                <div className="pt-2 flex">
                  <button type="button" onClick={() => setCurrentStep(2)} className={nextBtnCls}>
                    <span>Siguiente paso: Número de cintas →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Paso 2: Número de Cintas */}
            {currentStep === 2 && (
              <div className="space-y-5">
                <div className="editorial-panel-firm p-4">
                  <h3 className="font-display font-bold text-sm mb-1 text-[var(--text-primary)]">
                    ¿Es un solo cassette o un set doble de 2 cintas?
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Para álbumes extendidos o antologías de más de 90 minutos totales.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                    <button
                      type="button"
                      onClick={() => setNumberOfTapes(1)}
                      className={`p-4 rounded-[var(--radius-control)] border text-xs flex flex-col items-center gap-2 cursor-pointer transition-all ${
                        numberOfTapes === 1
                          ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none font-bold'
                          : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                      }`}
                    >
                      <Disc className="w-7 h-7" />
                      <span>1 Cinta Individual (Estándar)</span>
                      <span className="text-[11px] font-mono opacity-80">Hasta C-90</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setNumberOfTapes(2)}
                      className={`p-4 rounded-[var(--radius-control)] border text-xs flex flex-col items-center gap-2 cursor-pointer transition-all ${
                        numberOfTapes === 2
                          ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none font-bold'
                          : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                      }`}
                    >
                      <Layers className="w-7 h-7" />
                      <span>Set de 2 Cintas (Doble Cassette)</span>
                      <span className="text-[11px] font-mono opacity-80">Caja Norelco Doble</span>
                    </button>
                  </div>
                </div>

                <div className="flex gap-2.5">
                  <button type="button" onClick={() => setCurrentStep(1)} className={prevBtnCls}>
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setCurrentStep(3)} className={nextBtnCls}>
                    <span>Siguiente paso: Carcasa →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Paso 3: Carcasa C-0 */}
            {currentStep === 3 && (
              <div className="space-y-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <label className="text-xs font-bold text-[var(--text-primary)]">
                      Catálogo fotográfico de carcasas C-0 en taller
                    </label>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      Fotografías reales del stock físico
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {c0Shells.map((shell) => {
                      const isSelected = selectedC0Shell.id === shell.id;
                      const isOutOfStock = shell.stockUnits <= 0;
                      const isLowStock = shell.stockUnits > 0 && shell.stockUnits < 100;
                      return (
                        <button
                          key={shell.id}
                          type="button"
                          disabled={isOutOfStock}
                          onClick={() => {
                            if (isOutOfStock) return;
                            setSelectedC0Shell(shell);
                            setSelectedColorPreset({
                              id: shell.id,
                              name: shell.name,
                              hex: shell.bgHex,
                              type: shell.type,
                              bgHex: shell.bgHex,
                              textColor: shell.textColor
                            });
                          }}
                          className={`rounded-[var(--radius-control)] border text-left text-xs flex flex-col justify-between overflow-hidden transition-all ${
                            isOutOfStock
                              ? 'opacity-60 cursor-not-allowed border-[var(--border-color)] bg-[var(--bg-surface)]'
                              : isSelected
                                ? 'cursor-pointer border-[var(--border-strong)] bg-[var(--bg-surface-alt)]'
                                : 'cursor-pointer border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)]'
                          }`}
                        >
                          <div className="relative h-28 bg-[#151513] border-b border-[var(--border-color)] overflow-hidden">
                            <img src={shell.imageUrl} alt={shell.name} className="w-full h-full object-cover" />
                            <div
                              className="absolute top-2 right-2 w-4 h-4 rounded-full border-2 border-white shadow-xs"
                              style={{ backgroundColor: shell.bgHex }}
                            />
                            {isOutOfStock && (
                              <div
                                className="absolute bottom-2 left-2 px-2 py-0.5 rounded-[var(--radius-badge)] border font-mono font-bold text-[10px]"
                                style={{
                                  backgroundColor: 'var(--status-danger-bg)',
                                  borderColor: 'var(--status-danger-border)',
                                  color: 'var(--status-danger-text)'
                                }}
                              >
                                Agotado
                              </div>
                            )}
                            {isSelected && !isOutOfStock && (
                              <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-[var(--radius-badge)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] font-mono font-bold text-[10px]">
                                Seleccionado
                              </div>
                            )}
                          </div>

                          <div className="p-3 space-y-1">
                            <div className="text-[10px] font-mono text-[var(--text-muted)]">
                              {shell.sku} · {shell.finishLabel}
                            </div>
                            <div className="font-display font-bold text-xs text-[var(--text-primary)] truncate">
                              {shell.name}
                            </div>
                            <p className="text-[11px] text-[var(--text-secondary)] line-clamp-1">{shell.description}</p>
                            <div
                              className="text-[11px] font-mono tabular-nums font-bold pt-0.5"
                              style={{
                                color: isOutOfStock
                                  ? 'var(--status-danger-text)'
                                  : isLowStock
                                    ? 'var(--status-warn-text)'
                                    : 'var(--status-ok-text)'
                              }}
                            >
                              {isOutOfStock
                                ? 'Agotado (0 uds)'
                                : isLowStock
                                  ? `Stock bajo: ${shell.stockUnits.toLocaleString('es-CL')} uds`
                                  : `Stock: ${shell.stockUnits.toLocaleString('es-CL')} uds`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedC0Shell.stockUnits <= 0 && (
                    <div
                      className="mt-3 px-3 py-2 rounded-[var(--radius-control)] border text-xs font-medium"
                      style={{
                        backgroundColor: 'var(--status-danger-bg)',
                        borderColor: 'var(--status-danger-border)',
                        color: 'var(--status-danger-text)'
                      }}
                    >
                      La carcasa &ldquo;{selectedC0Shell.name}&rdquo; está agotada en taller. Selecciona otro modelo con stock disponible.
                    </div>
                  )}

                  {quantity > 0 && selectedC0Shell.stockUnits > 0 && quantity > selectedC0Shell.stockUnits && (
                    <div
                      className="mt-3 px-3 py-2 rounded-[var(--radius-control)] border text-xs font-medium"
                      style={{
                        backgroundColor: 'var(--status-warn-bg)',
                        borderColor: 'var(--status-warn-border)',
                        color: 'var(--status-warn-text)'
                      }}
                    >
                      Tu cotización solicita {quantity.toLocaleString('es-CL')} unidades, pero solo quedan{' '}
                      {selectedC0Shell.stockUnits.toLocaleString('es-CL')} uds de &ldquo;{selectedC0Shell.name}&rdquo; en stock.
                    </div>
                  )}
                </div>

                {/* Mecanismo de carcasa */}
                <div className="editorial-panel-firm p-3.5 space-y-2.5">
                  <span className="block text-xs font-bold text-[var(--text-primary)]">
                    Mecanismo de carcasa
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setMechanism('FIVE_SCREW_VINTAGE')}
                      className={`p-3 rounded-[var(--radius-control)] border text-xs text-left cursor-pointer transition-all ${
                        mechanism === 'FIVE_SCREW_VINTAGE'
                          ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none'
                          : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                      }`}
                    >
                      <div className="font-bold">5 Tornillos Metálicos Vintage</div>
                      <div className="text-[11px] opacity-80 mt-0.5">Carcasa registrable de precisión audiófila</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMechanism('WELDED_SONIC_SEAL')}
                      className={`p-3 rounded-[var(--radius-control)] border text-xs text-left cursor-pointer transition-all ${
                        mechanism === 'WELDED_SONIC_SEAL'
                          ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none'
                          : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                      }`}
                    >
                      <div className="font-bold">Sellado Sónico (Soldadura)</div>
                      <div className="text-[11px] opacity-80 mt-0.5">Unión permanente por ultrasonido</div>
                    </button>
                  </div>
                </div>

                {/* Color de Cinta Guía */}
                <div className="editorial-panel-firm p-3.5 space-y-2.5">
                  <span className="block text-xs font-bold text-[var(--text-primary)]">
                    Color de cinta guía inicial (Leader Tape)
                  </span>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { id: 'STANDARD_CLEAR', name: 'Transparente', color: '#E2E8F0' },
                      { id: 'NEON_RED', name: 'Rojo Neón', color: '#EF4444' },
                      { id: 'COBALT_BLUE', name: 'Azul Cobalto', color: '#3B82F6' }
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setLeaderTapeColor(item.id as LeaderTapeColorType)}
                        className={`p-2.5 rounded-[var(--radius-control)] border text-xs flex items-center gap-2 cursor-pointer transition-all ${
                          leaderTapeColor === item.id
                            ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none font-bold'
                            : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-[var(--border-color)] shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate">{item.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2.5">
                  <button type="button" onClick={() => setCurrentStep(2)} className={prevBtnCls}>
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setCurrentStep(4)} className={nextBtnCls}>
                    <span>Siguiente paso: Impresión en el cuerpo →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Paso 4: Impresión en el Cuerpo */}
            {currentStep === 4 && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-secondary)]">
                  Selecciona la técnica de estampado gráfico sobre las caras A y B del cassette:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: 'DIRECT_UV_LED_4COLOR',
                      title: 'Impresión Directa UV LED 4/4',
                      subtitle: '1200 DPI Full Color con tinta blanca de soporte',
                      tag: 'Recomendado'
                    },
                    {
                      id: 'TAMPOGRAPHY_1COLOR',
                      title: 'Tampografía Clásica 1 Color',
                      subtitle: 'Tinta monocroma al solvente de alta adherencia',
                      tag: 'Vintage'
                    },
                    {
                      id: 'TAMPOGRAPHY_2COLOR',
                      title: 'Tampografía Registrada 2 Colores',
                      subtitle: 'Doble tinta serigráfica con registro milimétrico',
                      tag: 'Pro'
                    },
                    {
                      id: 'PAPER_LABEL_DIE_CUT',
                      title: 'Etiquetas de Papel Troqueladas',
                      subtitle: 'Stickers a todo color offset aplicados sobre el cuerpo',
                      tag: 'Clásico'
                    },
                    {
                      id: 'NONE_BLANK',
                      title: 'Sin Impresión en Cassette',
                      subtitle: 'Carcasa lisa sin gráfica exterior para estética minimal',
                      tag: 'Liso'
                    }
                  ].map((option) => {
                    const isSelected = printMethod === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setPrintMethod(option.id as ShellPrintMethodType)}
                        className={`p-4 rounded-[var(--radius-control)] border text-left text-xs flex flex-col justify-between gap-2 cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none'
                            : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                        }`}
                      >
                        <div>
                          <div className="flex justify-between items-start gap-2">
                            <span className="font-display font-bold text-xs">{option.title}</span>
                            <span className="text-[10px] font-mono uppercase opacity-80">{option.tag}</span>
                          </div>
                          <p className="text-[11px] mt-1 opacity-80">{option.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button type="button" onClick={() => setCurrentStep(3)} className={prevBtnCls}>
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setCurrentStep(5)} className={nextBtnCls}>
                    <span>Siguiente paso: Estuche exterior →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Paso 5: Estuche Exterior */}
            {currentStep === 5 && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-secondary)]">
                  Selecciona la caja de almacenamiento o estuche para tu edición:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: 'NORELCO_CLEAR_CLEAR',
                      title: 'Estuche Norelco Transparente Cristal',
                      subtitle: 'Frente transparente y fondo transparente (estándar)'
                    },
                    {
                      id: 'NORELCO_CLEAR_BLACK',
                      title: 'Estuche Norelco Transparente + Negro',
                      subtitle: 'Frente cristalino con fondo negro texturado clásico'
                    },
                    {
                      id: 'NORELCO_ALL_BLACK',
                      title: 'Estuche Norelco Negro Sólido',
                      subtitle: 'Caja opaca negra para proyectos industriales y metal'
                    },
                    {
                      id: 'NORELCO_FLUORESCENT',
                      title: 'Estuche Norelco Neón Fluorescente',
                      subtitle: 'Caja verde o roja fluorescente reactiva a luz UV'
                    },
                    {
                      id: 'CARDBOARD_O_CARD_ONLY',
                      title: 'Funda O-Card en Cartulina Maule',
                      subtitle: 'Alternativa ecológica deslizable de 350g impresa'
                    },
                    {
                      id: 'NONE_BULK',
                      title: 'Sin Caja (Spindle a Granel)',
                      subtitle: 'Tirada sin estuche para empaques propios'
                    }
                  ].map((c) => {
                    const isSelected = packagingCase === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setPackagingCase(c.id as NorelcoCaseStyleType)}
                        className={`p-4 rounded-[var(--radius-control)] border text-left text-xs flex flex-col justify-between gap-1 cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none'
                            : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                        }`}
                      >
                        <span className="font-display font-bold text-xs">{c.title}</span>
                        <span className="text-[11px] opacity-80">{c.subtitle}</span>
                      </button>
                    );
                  })}
                </div>

                {packagingCase !== 'CARDBOARD_O_CARD_ONLY' && packagingCase !== 'NONE_BULK' && (
                  <label className="editorial-panel-firm p-3.5 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="font-display font-bold text-xs block text-[var(--text-primary)]">
                        Agregar Funda O-Card Exterior Adicional (350g)
                      </span>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        Cubre la caja Norelco con un estuche deslizable impreso a todo color.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={includeOCardSlipcase}
                      onChange={(e) => setIncludeOCardSlipcase(e.target.checked)}
                      className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer shrink-0"
                    />
                  </label>
                )}

                <div className="flex gap-2.5 pt-2">
                  <button type="button" onClick={() => setCurrentStep(4)} className={prevBtnCls}>
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setCurrentStep(6)} className={nextBtnCls}>
                    <span>Siguiente paso: Tarjeta J →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Paso 6: Tarjeta J */}
            {currentStep === 6 && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-secondary)]">
                  Selecciona la cantidad de paneles desplegables de la carátula J-Card (papel couché 170g):
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {[
                    {
                      id: 'J_0_STANDARD',
                      title: 'J-Card Simple (1 Panel J-0)',
                      desc: 'Portada frontal y lomo estándar',
                      dimensions: 'Frontal 68×102mm + Lomo 13mm'
                    },
                    {
                      id: 'J_1_EXTENDED',
                      title: 'J-Card de 2 Paneles (J+1)',
                      desc: 'Frente y solapa trasera con créditos',
                      dimensions: 'Frontal + 1 solapa desplegable 65mm'
                    },
                    {
                      id: 'J_2_EXTENDED',
                      title: 'J-Card de 3 Paneles (J+2 Tríptico)',
                      desc: '3 paneles plegados (opción recomendada)',
                      dimensions: 'Frontal + 2 paneles desplegables (165mm)'
                    },
                    {
                      id: 'J_3_EXTENDED',
                      title: 'J-Card de 4 Paneles (J+3 Fuelle)',
                      desc: '4 paneles plegables para arte e info',
                      dimensions: 'Frontal + 3 paneles desplegables'
                    },
                    {
                      id: 'J_4_EXTENDED',
                      title: 'J-Card de 5 Paneles (J+4 Folleto)',
                      desc: '5 paneles con espacio amplio de letras',
                      dimensions: 'Formato librillo plegado con 5 caras'
                    },
                    {
                      id: 'J_5_EXTENDED',
                      title: 'J-Card de 6 Paneles (J+5 Acordeón)',
                      desc: '6 paneles en acordeón con letras y fotos',
                      dimensions: 'Despliegue panorámico continuo'
                    },
                    {
                      id: 'NONE',
                      title: 'Sin J-Cards',
                      desc: 'Sin carátula impresa en papel (solo carcasa)',
                      dimensions: 'Tirada a granel o con funda O-Card'
                    }
                  ].map((j) => {
                    const isSelected = jCardType === j.id;
                    return (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => setJCardType(j.id as JCardStyleType)}
                        className={`p-3.5 rounded-[var(--radius-control)] border text-left text-xs flex flex-col justify-between gap-3 cursor-pointer transition-all ${
                          isSelected
                            ? 'border-[var(--border-strong)] bg-[var(--bg-surface-alt)]'
                            : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)]'
                        }`}
                      >
                        <div className="w-full">
                          <JCardFoldDiagram type={j.id} />
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-xs text-[var(--text-primary)]">
                              {j.title}
                            </span>
                            {isSelected && (
                              <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)]">
                                Seleccionado
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{j.desc}</p>
                          <span className="text-[10px] font-mono text-[var(--text-muted)] block mt-1">{j.dimensions}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button type="button" onClick={() => setCurrentStep(5)} className={prevBtnCls}>
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setCurrentStep(7)} className={nextBtnCls}>
                    <span>Siguiente paso: Extras →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Paso 7: Extras */}
            {currentStep === 7 && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-secondary)]">
                  Agrega complementos coleccionables y servicios técnicos de taller:
                </p>

                <div className="space-y-2.5">
                  {[
                    {
                      key: 'poly',
                      title: 'Retractilado Celofán Retail con Tira Dorada',
                      desc: 'Sellado hermético de fábrica con cinta abre-fácil para tiendas y distribución.',
                      checked: polyShrinkwrapped,
                      onChange: () => setPolyShrinkwrapped(!polyShrinkwrapped)
                    },
                    {
                      key: 'barcode',
                      title: 'Pegatinas con Código de Barras EAN-13 / UPC',
                      desc: 'Código de barras oficial para ventas en disquerías y distribución minorista.',
                      checked: includeBarcodeStickers,
                      onChange: () => setIncludeBarcodeStickers(!includeBarcodeStickers)
                    },
                    {
                      key: 'obi',
                      title: 'Faja Obi Vertical Estilo Japonés (Papel 200g)',
                      desc: 'Faja exterior envolvente con catálogo y tipografía japonesa para coleccionistas.',
                      checked: includeObiStrip,
                      onChange: () => setIncludeObiStrip(!includeObiStrip)
                    },
                    {
                      key: 'download',
                      title: 'Tarjetas de Descarga Digital Numeradas (Laminado Mate)',
                      desc: 'Tarjeta individual con enlace y código único de descarga.',
                      checked: includeDownloadCards,
                      onChange: () => setIncludeDownloadCards(!includeDownloadCards)
                    },
                    {
                      key: 'analog',
                      title: 'Sesión de Pre-Mastering Analógico en Taller',
                      desc: 'Ingeniero de Crono calibra la curva de ecualización y azimut para optimizar saturación.',
                      checked: analogPreMastering,
                      onChange: () => setAnalogPreMastering(!analogPreMastering)
                    },
                    {
                      key: 'rush',
                      title: 'Tirada Express Prioritaria (8 Días Hábiles)',
                      desc: 'Prioridad de taller para lanzamientos con fecha inminente.',
                      checked: rushProduction,
                      onChange: () => setRushProduction(!rushProduction)
                    }
                  ].map((extra) => (
                    <label
                      key={extra.key}
                      className={`p-3.5 rounded-[var(--radius-control)] border flex items-center justify-between gap-4 cursor-pointer transition-all ${
                        extra.checked
                          ? 'bg-[var(--bg-surface-alt)] border-[var(--border-strong)]'
                          : 'bg-[var(--bg-surface)] border-[var(--border-color)] hover:bg-[var(--bg-surface-alt)]'
                      }`}
                    >
                      <div>
                        <span className="font-display font-bold text-xs block text-[var(--text-primary)]">
                          {extra.title}
                        </span>
                        <span className="text-[11px] text-[var(--text-secondary)]">{extra.desc}</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={extra.checked}
                        onChange={extra.onChange}
                        className="w-4 h-4 accent-[var(--accent-primary)] shrink-0 cursor-pointer"
                      />
                    </label>
                  ))}
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button type="button" onClick={() => setCurrentStep(6)} className={prevBtnCls}>
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setCurrentStep(8)} className={nextBtnCls}>
                    <span>Siguiente paso: Envío y facturación →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Paso 8: Envío y Facturación */}
            {currentStep === 8 && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-secondary)]">
                  Configura el método de despacho en Chile y los datos para guía de transporte:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  {[
                    { id: 'starken', name: 'Starken', cost: '$3.900 CLP base', time: '2-3 días hábiles' },
                    { id: 'chilexpress', name: 'Chilexpress', cost: '$5.200 CLP base', time: '1-2 días hábiles' },
                    { id: 'pickup', name: 'Retiro en Taller', cost: 'Gratis ($0)', time: 'Santiago Centro' }
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCarrierMethod(c.id as 'starken' | 'chilexpress' | 'pickup')}
                      className={`p-3.5 rounded-[var(--radius-control)] border text-left cursor-pointer transition-all ${
                        carrierMethod === c.id
                          ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none'
                          : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                      }`}
                    >
                      <div className="font-bold">{c.name}</div>
                      <div className="text-[11px] font-mono opacity-85 mt-0.5">{c.cost}</div>
                      <div className="text-[10px] opacity-75 mt-1">{c.time}</div>
                    </button>
                  ))}
                </div>

                <div className="editorial-panel-firm p-4 space-y-3 text-xs">
                  <div className="font-display font-bold text-xs text-[var(--text-primary)]">
                    Dirección de entrega (Chile)
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                        Nombre de contacto / sello *
                      </label>
                      <input
                        type="text"
                        value={shippingContactName}
                        onChange={(e) => setShippingContactName(e.target.value)}
                        placeholder="Ej. Camila Silva"
                        className={fieldCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                        Teléfono de contacto (+56) *
                      </label>
                      <input
                        type="text"
                        value={shippingPhone}
                        onChange={(e) => setShippingPhone(e.target.value)}
                        placeholder="+56 9 8765 4321"
                        className={fieldCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                      Dirección (calle, número, depto) *
                    </label>
                    <input
                      type="text"
                      value={shippingAddressLine1}
                      onChange={(e) => setShippingAddressLine1(e.target.value)}
                      placeholder="Ej. Av. Providencia 1240, Depto 402"
                      className={fieldCls}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                        Comuna / Ciudad *
                      </label>
                      <input
                        type="text"
                        value={shippingCity}
                        onChange={(e) => setShippingCity(e.target.value)}
                        placeholder="Santiago"
                        className={fieldCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                        Código postal
                      </label>
                      <input
                        type="text"
                        value={shippingPostalCode}
                        onChange={(e) => setShippingPostalCode(e.target.value)}
                        placeholder="7500000"
                        className={fieldCls}
                      />
                    </div>
                  </div>
                </div>

                <div className="editorial-panel-firm p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display font-bold text-xs text-[var(--text-primary)]">
                      Datos de facturación / RUT
                    </span>
                    <div className="flex items-center gap-3">
                      {currentUser?.taxDocPreference && (
                        <span className="editorial-tag bg-[var(--bg-surface-alt)] text-[var(--text-primary)]">
                          {currentUser.taxDocPreference === 'FACTURA' ? 'Factura DTE 33' : 'Boleta DTE 39'}
                        </span>
                      )}
                      <label className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sameBilling}
                          onChange={(e) => setSameBilling(e.target.checked)}
                          className="accent-[var(--accent-primary)]"
                        />
                        <span>Misma dirección que envío</span>
                      </label>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                        RUT o Pasaporte *
                      </label>
                      {billingRUT.trim().length > 0 && validateRutChileno(billingRUT) && (
                        <span className="font-mono text-[10px] font-bold text-[var(--status-ok-text)]">
                          RUT válido
                        </span>
                      )}
                      {billingRUT.trim().length >= 8 &&
                        /^[0-9.\-kK]+$/.test(billingRUT.trim()) &&
                        !validateRutChileno(billingRUT) && (
                          <span className="font-mono text-[10px] font-bold text-[var(--status-danger-text)]">
                            Revisar dígito verificador
                          </span>
                        )}
                    </div>
                    <input
                      type="text"
                      value={billingRUT}
                      onChange={(e) => setBillingRUT(e.target.value)}
                      onBlur={() => {
                        if (billingRUT.trim() && validateRutChileno(billingRUT)) {
                          setBillingRUT(formatRutChileno(billingRUT));
                        }
                      }}
                      placeholder="Ej. 76.543.210-K"
                      className={fieldCls}
                    />
                  </div>
                  {currentUser && (!currentUser.addressLine1 || !currentUser.rut) && (
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Tip: puedes guardar estos datos una sola vez en{' '}
                      <strong className="text-[var(--text-primary)]">
                        Portal del Cliente → Mis Datos y Facturación
                      </strong>{' '}
                      para autocompletar futuras cotizaciones.
                    </p>
                  )}
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button type="button" onClick={() => setCurrentStep(7)} className={prevBtnCls}>
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setCurrentStep(9)} className={nextBtnCls}>
                    <span>Siguiente paso: Audio y duración →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Paso 9: Audio y Duración */}
            {currentStep === 9 && (
              <div className="space-y-5">
                <p className="text-xs text-[var(--text-secondary)]">
                  Cuéntanos qué va en la cinta. Cada cassette se bobina a la longitud exacta de tu programa:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setAudioSourceType('DUPLICATE_AUDIO')}
                    className={`p-4 rounded-[var(--radius-control)] border text-left flex flex-col justify-between cursor-pointer transition-all ${
                      audioSourceType === 'DUPLICATE_AUDIO'
                        ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none'
                        : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Volume2 className="w-4 h-4" />
                      <span className="font-display font-bold text-xs">Grabado (Duplicamos tu audio)</span>
                    </div>
                    <span className="text-[11px] opacity-80">
                      Duplicación de alta fidelidad en cinta magnética calibrada
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAudioSourceType('BLANK_TAPE')}
                    className={`p-4 rounded-[var(--radius-control)] border text-left flex flex-col justify-between cursor-pointer transition-all ${
                      audioSourceType === 'BLANK_TAPE'
                        ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none'
                        : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Disc className="w-4 h-4" />
                      <span className="font-display font-bold text-xs">En blanco (Cinta virgen)</span>
                    </div>
                    <span className="text-[11px] opacity-80">
                      Bobinada a la medida exacta, lista para grabar en casa
                    </span>
                  </button>
                </div>

                <div className="editorial-panel-firm p-3.5 text-xs space-y-2">
                  <span className="font-bold block text-[var(--text-primary)]">Momento de entrega del audio</span>
                  <div className="flex flex-wrap gap-4 text-[var(--text-secondary)]">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="uploadTiming"
                        checked={audioUploadTiming === 'NOW'}
                        onChange={() => setAudioUploadTiming('NOW')}
                        className="accent-[var(--accent-primary)]"
                      />
                      <span>Subir audio ahora (analizador Web Audio)</span>
                    </label>

                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="uploadTiming"
                        checked={audioUploadTiming === 'LATER'}
                        onChange={() => setAudioUploadTiming('LATER')}
                        className="accent-[var(--accent-primary)]"
                      />
                      <span>Enviar más tarde (fijar duración manual)</span>
                    </label>
                  </div>
                </div>

                <div className="editorial-card-sm p-4 space-y-4 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-display font-bold text-sm text-[var(--text-primary)]">
                      Duración de programa y corte de pancake
                    </span>
                    <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)] text-xs">
                      Corte C-{quote.bracketedCLength}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="editorial-panel-firm p-3.5">
                      <div className="font-bold mb-2 flex justify-between text-[var(--text-primary)]">
                        <span>Lado A</span>
                        <span className="font-mono tabular-nums">
                          {String(sideAMinutes).padStart(2, '0')}:{String(sideASeconds).padStart(2, '0')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <input
                          type="number"
                          min="0"
                          max="55"
                          value={sideAMinutes}
                          onChange={(e) => setSideAMinutes(Math.max(0, parseInt(e.target.value) || 0))}
                          className="editorial-input w-16 p-1.5 text-center tabular-nums font-bold"
                        />
                        <span className="text-[var(--text-muted)]">min</span>
                        <input
                          type="number"
                          min="0"
                          max="59"
                          value={sideASeconds}
                          onChange={(e) => setSideASeconds(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                          className="editorial-input w-16 p-1.5 text-center tabular-nums font-bold"
                        />
                        <span className="text-[var(--text-muted)]">seg</span>
                      </div>
                    </div>

                    <div className="editorial-panel-firm p-3.5">
                      <div className="font-bold mb-2 flex justify-between text-[var(--text-primary)]">
                        <span>Lado B</span>
                        <span className="font-mono tabular-nums">
                          {String(sideBMinutes).padStart(2, '0')}:{String(sideBSeconds).padStart(2, '0')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <input
                          type="number"
                          min="0"
                          max="55"
                          value={sideBMinutes}
                          onChange={(e) => setSideBMinutes(Math.max(0, parseInt(e.target.value) || 0))}
                          className="editorial-input w-16 p-1.5 text-center tabular-nums font-bold"
                        />
                        <span className="text-[var(--text-muted)]">min</span>
                        <input
                          type="number"
                          min="0"
                          max="59"
                          value={sideBSeconds}
                          onChange={(e) => setSideBSeconds(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                          className="editorial-input w-16 p-1.5 text-center tabular-nums font-bold"
                        />
                        <span className="text-[var(--text-muted)]">seg</span>
                      </div>
                    </div>
                  </div>

                  {/* Formulación magnética */}
                  <div className="pt-3 border-t border-[var(--border-subtle)]">
                    <span className="block font-bold mb-2 text-[var(--text-primary)]">Formulación magnética</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setTapeFormulation('TYPE_I_FERRIC')}
                        className={`p-3 rounded-[var(--radius-control)] border text-left cursor-pointer transition-all ${
                          tapeFormulation === 'TYPE_I_FERRIC'
                            ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none'
                            : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                        }`}
                      >
                        <div className="font-bold">Tipo I Normal (Férrico)</div>
                        <div className="text-[11px] opacity-80">Saturación cálida clásica (120μs)</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTapeFormulation('TYPE_II_CHROME_COBALT')}
                        className={`p-3 rounded-[var(--radius-control)] border text-left cursor-pointer transition-all ${
                          tapeFormulation === 'TYPE_II_CHROME_COBALT'
                            ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] shadow-none'
                            : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                        }`}
                      >
                        <div className="font-bold">Tipo II Alto Sesgo (Cromo/Cobalto)</div>
                        <div className="text-[11px] opacity-80">Audiófilo con mínimo ruido de piso (70μs)</div>
                      </button>
                    </div>
                  </div>

                  {audioUploadTiming === 'NOW' && (
                    <div className="pt-3 border-t border-[var(--border-subtle)]">
                      <AudioMasterInspector
                        onAudioAnalyzed={handleAudioAnalyzed}
                        sideAData={audioA}
                        sideBData={audioB}
                        sideAAsset={assets.audioMasterSideA || assets.audioSideA}
                        sideBAsset={assets.audioMasterSideB || assets.audioSideB}
                        catalogNumber={catalogNumber}
                        quoteSerial={quoteSerial}
                        onNotify={(msg) => showNotification(msg)}
                      />
                    </div>
                  )}
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button type="button" onClick={() => setCurrentStep(8)} className={prevBtnCls}>
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setCurrentStep(10)} className={nextBtnCls}>
                    <span>Siguiente paso: Diseño / Subida de archivos →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Paso 10: Diseño / Subida */}
            {currentStep === 10 && (
              <div className="space-y-5">
                <div className="editorial-panel-firm p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Upload className="w-4 h-4 text-[var(--text-primary)]" />
                      <h3 className="font-display font-bold text-sm text-[var(--text-primary)]">
                        Subir archivos de arte y gráficas a la nube
                      </h3>
                    </div>

                    {!currentUser && (
                      <button
                        type="button"
                        onClick={onOpenAuthModal}
                        className="editorial-btn editorial-btn-ink px-3 py-1.5 text-xs"
                      >
                        <Cloud className="w-3.5 h-3.5" />
                        <span>Iniciar sesión para subir</span>
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Formatos aceptados: <span className="font-mono font-bold text-[var(--text-primary)]">PSD, AI, PDF, EPS, SVG, PNG o TIFF</span>. Tus archivos se guardan de forma privada y segura en Crono Cassette (o puedes pegar un enlace HTTPS externo de Drive, Dropbox o WeTransfer).
                  </p>
                  <div
                    className="flex items-center gap-2 text-xs font-semibold px-2.5 py-1.5 rounded-[var(--radius-control)] border"
                    style={{
                      backgroundColor: 'var(--status-ok-bg)',
                      borderColor: 'var(--status-ok-border)',
                      color: 'var(--status-ok-text)'
                    }}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Revisamos cada archivo técnicamente y enviamos prueba digital antes de producir.</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <CloudFileSlotCard
                    slotPrefix="JCard-Tiro"
                    title="01. Carátula J-Card (Tiro) *"
                    description="Arte exterior frontal, lomo y solapa (300 DPI con 3mm de sangre)."
                    category="ARTWORK"
                    asset={assets.jCardFrontCover || assets.jCardArtwork}
                    catalogNumber={catalogNumber}
                    quoteSerial={quoteSerial}
                    buttonLabel="Elegir archivo J-Card"
                    replaceLabel="Reemplazar J-Card"
                    onUploaded={(file) => setAssets((prev) => ({ ...prev, jCardFrontCover: file }))}
                    onNotify={(msg) => showNotification(msg)}
                  />

                  <CloudFileSlotCard
                    slotPrefix="JCard-Retiro"
                    title="02. Carátula J-Card (Retiro)"
                    description="Interior con letras de canciones, fotos y créditos adicionales."
                    category="ARTWORK"
                    asset={assets.jCardInsideCover}
                    catalogNumber={catalogNumber}
                    quoteSerial={quoteSerial}
                    buttonLabel="Elegir retiro opcional"
                    replaceLabel="Reemplazar retiro"
                    onUploaded={(file) => setAssets((prev) => ({ ...prev, jCardInsideCover: file }))}
                    onNotify={(msg) => showNotification(msg)}
                  />

                  <CloudFileSlotCard
                    slotPrefix="Arte-LadoA"
                    title="03. Arte Impresión Lado A *"
                    description="Vector UV o Tampografía cara frontal del cassette (plantilla oficial)."
                    category="ARTWORK"
                    asset={assets.shellPrintSideA}
                    catalogNumber={catalogNumber}
                    quoteSerial={quoteSerial}
                    buttonLabel="Elegir arte Lado A"
                    replaceLabel="Reemplazar Lado A"
                    onUploaded={(file) => setAssets((prev) => ({ ...prev, shellPrintSideA: file }))}
                    onNotify={(msg) => showNotification(msg)}
                  />

                  <CloudFileSlotCard
                    slotPrefix="Arte-LadoB"
                    title="04. Arte Impresión Lado B *"
                    description="Vector UV o Tampografía cara posterior con tracklist."
                    category="ARTWORK"
                    asset={assets.shellPrintSideB}
                    catalogNumber={catalogNumber}
                    quoteSerial={quoteSerial}
                    buttonLabel="Elegir arte Lado B"
                    replaceLabel="Reemplazar Lado B"
                    onUploaded={(file) => setAssets((prev) => ({ ...prev, shellPrintSideB: file }))}
                    onNotify={(msg) => showNotification(msg)}
                  />
                </div>

                <div className="editorial-panel p-3.5 text-xs text-[var(--text-secondary)] flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <span>
                    La subida de archivos es opcional durante la cotización inicial. Puedes guardar tu cotización hoy y subir los archivos finales más tarde.
                  </span>
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button type="button" onClick={() => setCurrentStep(9)} className={prevBtnCls}>
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setCurrentStep(11)} className={nextBtnCls}>
                    <span>Siguiente paso: Revisar y enviar →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Paso 11: Revisar y Enviar */}
            {currentStep === 11 && (
              <div className="space-y-5">
                {missingValidationItems.length > 0 && (
                  <div
                    className="p-4 rounded-[var(--radius-control)] border text-xs space-y-1.5"
                    style={{
                      backgroundColor: 'var(--status-warn-bg)',
                      borderColor: 'var(--status-warn-border)',
                      color: 'var(--status-warn-text)'
                    }}
                  >
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Completa las siguientes secciones antes de enviar el pedido:</span>
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 pl-1 text-xs">
                      {missingValidationItems.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="editorial-panel-firm p-4 space-y-4 text-xs">
                  <div className="flex justify-between items-baseline border-b border-[var(--border-subtle)] pb-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                        Resumen de especificaciones
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">Copia de producción asignada a planta Santiago</p>
                    </div>
                    <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)] text-xs">
                      {quantity} uds
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5 text-[var(--text-primary)]">
                      Número de Catálogo (Obligatorio para iniciar fabricación) *
                    </label>
                    <input
                      type="text"
                      value={catalogNumber}
                      onChange={(e) => setCatalogNumber(e.target.value.toUpperCase())}
                      placeholder="Ej. CRONO-015 / LAB-004"
                      className={`${fieldCls} font-mono uppercase font-bold`}
                    />
                    <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
                      Código de referencia de tu sello o banda.
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                        Nombre de banda / artista
                      </label>
                      <input
                        type="text"
                        value={artistName}
                        onChange={(e) => setArtistName(e.target.value)}
                        placeholder="Ej. Antiplano Cósmico"
                        className={fieldCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                        Título del álbum / EP
                      </label>
                      <input
                        type="text"
                        value={projectTitle}
                        onChange={(e) => setProjectTitle(e.target.value)}
                        placeholder="Ej. Ecos del Desierto"
                        className={fieldCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                      Notas del pedido (Opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={productionNotes}
                      onChange={(e) => setProductionNotes(e.target.value)}
                      placeholder="Indicaciones de entrega, detalles de mastering u observaciones..."
                      className={fieldCls}
                    />
                  </div>
                </div>

                {/* Desglose de costos sincronizado con matriz Excel */}
                <div className="editorial-card-sm p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                    <span className="font-display font-bold text-sm text-[var(--text-primary)]">
                      Desglose de producción ({quantity} uds · C-{quote.bracketedCLength})
                    </span>
                    <div className="editorial-panel-firm flex items-center gap-1 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setAssemblyMode('AUTO')}
                        className={`px-2.5 py-1 rounded-[var(--radius-badge)] cursor-pointer font-semibold transition-colors ${
                          assemblyMode === 'AUTO'
                            ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        Ensamble Automático
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssemblyMode('MANUAL')}
                        className={`px-2.5 py-1 rounded-[var(--radius-badge)] cursor-pointer font-semibold transition-colors ${
                          assemblyMode === 'MANUAL'
                            ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        Ensamble Manual
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)]">
                        Cassette Base CRONO + Cinta + Carcasa ({quantity} × ${quote.costStructure.cassetteBaseUnitClp.toLocaleString('es-CL')})
                      </span>
                      <span className="font-mono tabular-nums font-bold shrink-0">
                        ${quote.costStructure.cassetteBaseTotalClp.toLocaleString('es-CL')} CLP
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)]">
                        Procesos Internos Taller (Gestión, Dimensionado {assemblyMode === 'MANUAL' ? 'Manual' : 'Máquina'}, Master, Test Sony, Dup.)
                      </span>
                      <span className="font-mono tabular-nums font-bold shrink-0">
                        ${quote.costStructure.tallerInternalTotalClp.toLocaleString('es-CL')} CLP
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)]">
                        Proveedor Imprenta (Impresión Cassette + Carátulas {formatJCardLabel(jCardType)} + Traslado)
                      </span>
                      <span className="font-mono tabular-nums font-bold shrink-0">
                        ${(quote.costStructure.imprentaCassetteTotalClp + quote.costStructure.imprentaCaratulasTotalClp).toLocaleString('es-CL')} CLP
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)]">Sellado Celofán y Terminación</span>
                      <span className="font-mono tabular-nums font-bold shrink-0">
                        ${quote.costStructure.selladoExtrasTotalClp.toLocaleString('es-CL')} CLP
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
                      <span className="text-[var(--text-secondary)]">
                        Utilidad Operativa CRONO ({quote.costStructure.utilityPct}%)
                      </span>
                      <span className="font-mono tabular-nums font-bold shrink-0">
                        ${quote.costStructure.utilityAmountClp.toLocaleString('es-CL')} CLP
                      </span>
                    </div>
                    {quote.costStructure.preMasteringClp > 0 && (
                      <div className="flex justify-between gap-4">
                        <span className="text-[var(--text-secondary)]">Pre-Mastering Analógico en Taller</span>
                        <span className="font-mono tabular-nums font-bold shrink-0">
                          ${quote.costStructure.preMasteringClp.toLocaleString('es-CL')} CLP
                        </span>
                      </div>
                    )}
                    {quote.estimatedTaxClp > 0 && (
                      <div className="flex justify-between gap-4">
                        <span className="text-[var(--text-secondary)]">IVA ({pricingMatrix.ivaPct}%)</span>
                        <span className="font-mono tabular-nums font-bold shrink-0">
                          ${quote.estimatedTaxClp.toLocaleString('es-CL')} CLP
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)]">Despacho estimado ({carrierMethod.toUpperCase()})</span>
                      <span className="font-mono tabular-nums font-bold shrink-0">
                        ${quote.estimatedShippingClp.toLocaleString('es-CL')} CLP
                      </span>
                    </div>
                    <div
                      className="flex justify-between items-baseline pt-3 border-t border-[var(--border-color)] text-sm font-bold"
                      style={{ color: 'var(--status-ok-text)' }}
                    >
                      <span>Total final presupuesto</span>
                      <span className="font-mono tabular-nums text-base">
                        ${quote.totalAmountClp.toLocaleString('es-CL')} CLP
                      </span>
                    </div>
                  </div>
                </div>

                {/* Plazo de Entrega */}
                <div className="editorial-panel-firm p-4 text-xs space-y-1.5">
                  <div className="font-display font-bold text-xs text-[var(--text-primary)] flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    <span>Plazo de entrega estimado</span>
                  </div>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    Con el anticipo pagado y las piezas aprobadas (audio master y gráficas), estimamos que tu tirada estará terminada en{' '}
                    <span className="font-bold text-[var(--text-primary)]">{quote.estimatedCompletionWeeks}</span>.
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Basado en la cola de producción actual y calibración azimutal en grabadoras Otari/Nakamichi.
                  </p>
                </div>

                {/* Botones de Finalización */}
                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleSaveToProfile}
                    className="editorial-btn editorial-btn-ghost flex-1 py-3 px-4 text-xs"
                  >
                    <Bookmark className="w-4 h-4" />
                    <span>Guardar cotización</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleProceedToCheckout}
                    disabled={missingValidationItems.length > 0}
                    className="editorial-btn editorial-btn-primary flex-1 py-3 px-4 text-xs"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Pagar 50% Anticipo (${quote.depositAmountClp.toLocaleString('es-CL')} CLP)
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Columna 3: Resumen Flotante Derecho */}
        <div className="lg:col-span-3 space-y-4 sticky top-20">
          <div className="editorial-card p-5 space-y-4">
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleSaveToProfile}
                disabled={quantity < 30}
                className="editorial-btn editorial-btn-primary w-full py-2.5 px-3 text-xs disabled:opacity-50"
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{currentUser ? 'Guardar cotización' : 'Iniciar sesión y guardar'}</span>
              </button>

              <button
                type="button"
                onClick={handleShareQuote}
                disabled={quantity < 30}
                className="editorial-btn editorial-btn-ghost w-full py-2 px-3 text-xs disabled:opacity-50"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Compartir cotización</span>
              </button>
            </div>

            <div className="editorial-panel-firm p-4 text-center space-y-1">
              <span className="font-mono text-[11px] text-[var(--text-muted)] uppercase tracking-wide block">
                Precio estimado
              </span>
              <div className="font-mono text-xl xl:text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                ${quote.totalAmountClp.toLocaleString('es-CL')}
                <span className="ml-1.5 text-xs font-semibold text-[var(--text-muted)]">
                  CLP
                </span>
              </div>
              <div className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                Unitario: ${quote.unitPriceClp.toLocaleString('es-CL')} CLP
              </div>
            </div>

            <div className="text-center text-xs">
              <span className="font-mono text-[11px] text-[var(--text-muted)] uppercase block">Entrega estimada</span>
              <span className="font-bold text-[var(--text-primary)]">{quote.estimatedCompletionWeeks}</span>
            </div>

            {/* Selector de Cantidad */}
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
              <span className="font-mono text-[11px] uppercase text-[var(--text-muted)] block">
                Cantidad de copias (mín. 30)
              </span>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => getAdjacentVolumeTier(q, 'prev'))}
                  disabled={quantity === 0}
                  className="editorial-btn editorial-btn-ghost w-9 h-9 font-mono text-base disabled:opacity-40"
                  aria-label="Bajar al tramo anterior de copias"
                >
                  -
                </button>
                <div className="flex-1 text-center font-mono tabular-nums text-lg font-bold border border-[var(--border-color)] rounded-[var(--radius-control)] py-1 bg-[var(--bg-surface-alt)] text-[var(--text-primary)]">
                  {quantity} <span className="text-xs font-normal text-[var(--text-muted)]">uds</span>
                </div>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => getAdjacentVolumeTier(q, 'next'))}
                  disabled={quantity >= VOLUME_TIERS[VOLUME_TIERS.length - 1]}
                  className="editorial-btn editorial-btn-ghost w-9 h-9 font-mono text-base disabled:opacity-40"
                  aria-label="Subir al siguiente tramo de copias"
                >
                  +
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-1 font-mono text-[11px] tabular-nums">
                {VOLUME_TIERS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setQuantity(amt)}
                    className={`py-1.5 rounded-[var(--radius-badge)] border cursor-pointer transition-colors ${
                      quantity === amt
                        ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-color)] font-bold'
                        : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]'
                    }`}
                  >
                    {amt}
                  </button>
                ))}
              </div>
              {quantity === 0 && (
                <p className="text-[11px] text-center text-[var(--text-muted)] pt-0.5">
                  Elige desde 30 copias para ver el total en vivo.
                </p>
              )}
            </div>

            {/* Desglose 50/50 */}
            <div className="editorial-panel-firm p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Anticipo (50%)</span>
                <span className="font-mono tabular-nums font-bold" style={{ color: 'var(--status-ok-text)' }}>
                  ${quote.depositAmountClp.toLocaleString('es-CL')} CLP
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Saldo QA (50%)</span>
                <span className="font-mono tabular-nums font-bold" style={{ color: 'var(--status-warn-text)' }}>
                  ${quote.balanceDueAmountClp.toLocaleString('es-CL')} CLP
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleProceedToCheckout}
              disabled={missingValidationItems.length > 0}
              className={`editorial-btn w-full py-3 text-xs ${
                missingValidationItems.length > 0 ? 'editorial-btn-ink' : 'editorial-btn-primary'
              }`}
            >
              <span>Enviar pedido →</span>
            </button>
            {missingValidationItems.length > 0 && (
              <button
                type="button"
                onClick={() => setCurrentStep(shippingContactName ? 11 : 8)}
                className="w-full text-center text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2 cursor-pointer"
              >
                Completa {missingValidationItems.length} dato(s) requerido(s) (Paso 8 / 11)
              </button>
            )}
          </div>
        </div>
      </div>

      <ShareQuotePdfModal
        isOpen={isSharePdfOpen}
        onClose={() => setIsSharePdfOpen(false)}
        docData={sharePdfDocData}
        logoDataUrl={logoDataUrl}
      />
    </div>
  );
};
