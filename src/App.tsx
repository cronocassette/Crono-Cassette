import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  clearDriveAccessToken,
  db,
  handleFirestoreError,
  logCronoDebug,
  OperationType,
  signOutFirebase,
  stripUndefined,
  toIsoDate
} from './firebase';
import { Navbar } from './components/Navbar';
import { HomeHero } from './components/HomeHero';
import { StoreCatalog } from './components/StoreCatalog';
import { CassetteConfigurator } from './components/CassetteConfigurator';
import { ClientDashboard } from './components/ClientDashboard';
import { FactoryKanban } from './components/FactoryKanban';
import { AdminPricingManager } from './components/AdminPricingManager';
import { AdminCRM } from './components/AdminCRM';
import { AuthModal } from './components/AuthModal';
import { CartDrawer, StoreCheckoutPayload } from './components/CartDrawer';
import { ArtworkPreflightModal } from './components/ArtworkPreflightModal';
import { PaymentModal } from './components/PaymentModal';
import type { WebpayVoucherData } from './services/transbankWebpay';
import {
  fetchWebpayStatus,
  mapStatusResponseToVoucher,
  parseWebpayReturnParams,
  stripWebpayReturnParamsFromUrl
} from './lib/webpayHelpers';
import {
  UserProfile,
  StoreRelease,
  CartItem,
  CassetteOrder,
  IndexedPricingMatrix,
  DigitalProofData,
  SavedQuote,
  FactoryOperator,
  ProjectAssetPackage,
  ShippingDetails,
  BillingDetails,
  UploadedAssetFile,
  C0ShellItem,
  OrderStatus,
  StoreOrder,
  AudioInspectionData,
  CompensationConfig,
  OrderStageAssignment,
  TaxDocumentRecord
} from './types';
import {
  DEFAULT_INDEXED_PRICING,
  DEFAULT_C0_SHELLS,
  CassetteQuoteInput,
  calculateCassetteQuote,
  normalizePricingMatrix
} from './lib/pricingEngine';
import {
  DEFAULT_COMPENSATION_CONFIG,
  normalizeCompensationConfig
} from './lib/compensationEngine';

const FACTORY_OPERATORS: FactoryOperator[] = [
  {
    id: 'op-1',
    name: 'Rodrigo Morales',
    roleTitle: 'Jefe de Taller / Duplicación Otari DP-80',
    station: 'DUPLICATION',
    email: 'rodrigo@cronocassette.cl',
    active: true
  },
  {
    id: 'op-2',
    name: 'Camila Soto',
    roleTitle: 'Control de Calidad (QC) & Preprensa Digital',
    station: 'PREFLIGHT_QC',
    email: 'camila@cronocassette.cl',
    active: true
  },
  {
    id: 'op-3',
    name: 'Matías Valdés',
    roleTitle: 'Ingeniero de Mastering Analógico & Corte Cinta',
    station: 'MASTERING',
    email: 'matias@cronocassette.cl',
    active: true
  },
  {
    id: 'op-4',
    name: 'Crono Admin General',
    roleTitle: 'Administrador de Planta / ERP & Precios',
    station: 'ADMIN_GENERAL',
    email: BOOTSTRAP_ADMIN_EMAIL,
    active: true
  }
];

const DEFAULT_RELEASES: StoreRelease[] = [
  {
    id: 'rel-1',
    title: 'Santiago Vapor 1988',
    artist: 'Plaza Italia Dreamers',
    label: 'Crono Cassette',
    catalogNumber: 'CRONO-001',
    year: 2026,
    genre: 'Vaporwave / Synth',
    priceClp: 9500,
    priceUsd: 10.0,
    stockUnits: 45,
    isSoldOut: false,
    shellColorHex: '#FFD000',
    shellColorName: 'Amarillo Ámbar Hi-Fi',
    tapeFormulation: 'TYPE_I_FERRIC',
    cLength: 40,
    packagingDesc: 'Caja Norelco Cristal + J-Card 3 paneles tríptico + celofán dorado',
    description:
      'Paisajes sonoros nostálgicos inspirados en el metro de Santiago en los años 80, sintetizadores analógicos Roland Juno-106 y cajas de ritmos LinnDrum.',
    tracksSideA: ['Avenida Libertador', 'Paseo Ahumada 8PM', 'Lluvia en Providencia'],
    tracksSideB: ['Telekinesis FM', 'Fin de Turno', 'Retorno a Estación Central'],
    isFeatured: true
  },
  {
    id: 'rel-2',
    title: 'Distorsión de Cordillera',
    artist: 'Los Condorios',
    label: 'Discos Subterráneos',
    catalogNumber: 'CRONO-002',
    year: 2026,
    genre: 'Post-Punk / Garage',
    priceClp: 8900,
    priceUsd: 9.5,
    stockUnits: 28,
    isSoldOut: false,
    shellColorHex: '#DC2626',
    shellColorName: 'Rojo Férrico',
    tapeFormulation: 'TYPE_I_FERRIC',
    cLength: 36,
    packagingDesc: 'Caja Norelco Negra + J-Card con inserto de letras desplegable',
    description:
      'Sonido crudo grabado en cinta de carrete abierto de 8 pistas en Valparaíso. Guitarras afiladas y bajo pulsante con saturación analógica.',
    tracksSideA: ['Cerro Arriba', 'Noche Porteña', 'Niebla Marina'],
    tracksSideB: ['Adoquines Mojados', 'Viento Sur', 'Último Furgón'],
    isFeatured: true
  },
  {
    id: 'rel-3',
    title: 'Ecos del Desierto Atacama',
    artist: 'Antiplano Cósmico',
    label: 'Sello Astral Chile',
    catalogNumber: 'CRONO-003',
    year: 2026,
    genre: 'Ambient / Dron',
    priceClp: 11000,
    priceUsd: 11.5,
    stockUnits: 18,
    isSoldOut: false,
    shellColorHex: '#27272A',
    shellColorName: 'Ahumado Transparente',
    tapeFormulation: 'TYPE_II_CHROME_COBALT',
    cLength: 60,
    packagingDesc: 'Carcasa translúcida ahumada + O-Card de cartulina 350g mate',
    description:
      'Grabaciones de campo bajo los cielos más limpios del planeta en San Pedro de Atacama, procesadas con filtros analógicos Moog en cinta de cromo.',
    tracksSideA: ['Horizonte de Sal', 'Constelación Lickanantai', 'Viento Puna'],
    tracksSideB: ['Silencio de la Quebrada', 'Vía Láctea en 70μs', 'Amanecer en el Valle'],
    isFeatured: true
  },
  {
    id: 'rel-4',
    title: 'Frecuencias de Maquinaria',
    artist: 'Sector Industrial',
    label: 'Crono Cassette',
    catalogNumber: 'CRONO-004',
    year: 2026,
    genre: 'Electro / Industrial',
    priceClp: 9500,
    priceUsd: 10.0,
    stockUnits: 32,
    isSoldOut: false,
    shellColorHex: '#94A3B8',
    shellColorName: 'Cromo Plateado Metal',
    tapeFormulation: 'TYPE_I_FERRIC',
    cLength: 44,
    packagingDesc: 'Carcasa metalizada cromo con 5 tornillos y serigrafía UV',
    description:
      'Bajos modulares pesados y secuenciadores analógicos grabados al límite de saturación de cinta férrica.',
    tracksSideA: ['Turbina 01', 'Prensadora Hidráulica', 'Cadena de Montaje'],
    tracksSideB: ['Bobina de Cobre', 'Alambre Recocido', 'Despacho Nocturno'],
    isFeatured: false
  }
];

function pickPricingConfigPayload(raw: IndexedPricingMatrix) {
  const n = normalizePricingMatrix(raw);
  return {
    cassetteBaseClp: Number(n.cassetteBaseClp) || 0,
    tapeMinuteCostClp: Number(n.tapeMinuteCostClp) || 0,
    chromeSurchargeClp: Number(n.chromeSurchargeClp) || 0,
    shellSolidDeltaClp: Number(n.shellSolidDeltaClp) || 0,
    shellTintedDeltaClp: Number(n.shellTintedDeltaClp) || 0,
    shellClearDeltaClp: Number(n.shellClearDeltaClp) || 0,
    shellMetallicDeltaClp: Number(n.shellMetallicDeltaClp) || 0,
    fiveScrewDeltaClp: Number(n.fiveScrewDeltaClp) || 0,
    gestionComercialClp: Number(n.gestionComercialClp) || 0,
    dimensionadoModoDefault: n.dimensionadoModoDefault,
    dimensionadoAutoClp: Number(n.dimensionadoAutoClp) || 0,
    dimensionadoManualClp: Number(n.dimensionadoManualClp) || 0,
    procesoMasterClp: Number(n.procesoMasterClp) || 0,
    cassetteTestSonyClp: Number(n.cassetteTestSonyClp) || 0,
    duplicacionEnsambleClp: Number(n.duplicacionEnsambleClp) || 0,
    depreciacionMaquinasClp: Number(n.depreciacionMaquinasClp) || 0,
    otroTallerClp: Number(n.otroTallerClp) || 0,
    imprentaUvCassetteUnitClp: Number(n.imprentaUvCassetteUnitClp) || 0,
    imprentaTampo1UnitClp: Number(n.imprentaTampo1UnitClp) || 0,
    imprentaTampo2UnitClp: Number(n.imprentaTampo2UnitClp) || 0,
    adhesivoCassetteUnitClp: Number(n.adhesivoCassetteUnitClp) || 0,
    fajaCajaCartonUnitClp: Number(n.fajaCajaCartonUnitClp) || 0,
    cuponDescargaUnitClp: Number(n.cuponDescargaUnitClp) || 0,
    barcodeStickerUnitClp: Number(n.barcodeStickerUnitClp) || 0,
    otroImprenta1LotClp: Number(n.otroImprenta1LotClp) || 0,
    caratulaPanel1UnitClp: Number(n.caratulaPanel1UnitClp) || 0,
    caratulaPanel2UnitClp: Number(n.caratulaPanel2UnitClp) || 0,
    caratulaPanel3UnitClp: Number(n.caratulaPanel3UnitClp) || 0,
    caratulaPanel4PlusUnitClp: Number(n.caratulaPanel4PlusUnitClp) || 0,
    caratulaSetup50a75Clp: Number(n.caratulaSetup50a75Clp) || 0,
    caratulaSetup75a100Clp: Number(n.caratulaSetup75a100Clp) || 0,
    trasladoImprentaClp: Number(n.trasladoImprentaClp) || 0,
    norelcoBlackDeltaClp: Number(n.norelcoBlackDeltaClp) || 0,
    norelcoFluoDeltaClp: Number(n.norelcoFluoDeltaClp) || 0,
    selladoUnitClp: Number(n.selladoUnitClp) || 0,
    otroFinalClp: Number(n.otroFinalClp) || 0,
    utilidadMenor50Pct: Number(n.utilidadMenor50Pct) || 0,
    utilidadMayorIgual50Pct: Number(n.utilidadMayorIgual50Pct) || 0,
    analogPreMasteringClp: Number(n.analogPreMasteringClp) || 0,
    ivaPct: Number(n.ivaPct) || 0,
    usdToClpRate: Number(n.usdToClpRate) > 0 ? Number(n.usdToClpRate) : 960
  };
}

function sanitizeC0ShellPayload(shell: C0ShellItem) {
  const stock = Math.max(0, Math.round(Number(shell.stockUnits) || 0));
  return stripUndefined({
    id: shell.id,
    sku: shell.sku,
    name: shell.name,
    type: shell.type,
    bgHex: shell.bgHex || '#18181B',
    textColor: shell.textColor || '#FFFFFF',
    imageUrl: shell.imageUrl || '',
    stockUnits: stock,
    unitCostClp: Math.max(0, Math.round(Number(shell.unitCostClp) || 0)),
    inStock: stock > 0,
    description: shell.description || '',
    finishLabel: shell.finishLabel || ''
  });
}

function sanitizeReleasePayload(rel: StoreRelease) {
  const stock = Math.max(0, Math.round(Number(rel.stockUnits) || 0));
  return stripUndefined({
    id: rel.id,
    title: rel.title,
    artist: rel.artist,
    label: rel.label || 'Crono Cassette',
    catalogNumber: rel.catalogNumber,
    year: Math.round(Number(rel.year) || 2026),
    genre: rel.genre || 'Synth',
    priceClp: Math.max(0, Math.round(Number(rel.priceClp) || 0)),
    priceUsd: Number(rel.priceUsd) || 0,
    stockUnits: stock,
    isSoldOut: stock <= 0,
    shellColorHex: rel.shellColorHex || '#18181B',
    shellColorName: rel.shellColorName || 'Negro Onyx',
    tapeFormulation: rel.tapeFormulation || 'TYPE_I_FERRIC',
    cLength: Math.max(10, Math.round(Number(rel.cLength) || 40)),
    packagingDesc: rel.packagingDesc || '',
    description: rel.description || '',
    coverImage: rel.coverImage,
    tracksSideA: Array.isArray(rel.tracksSideA) ? rel.tracksSideA : [],
    tracksSideB: Array.isArray(rel.tracksSideB) ? rel.tracksSideB : [],
    isFeatured: Boolean(rel.isFeatured)
  });
}

function sanitizeOperatorPayload(op: FactoryOperator) {
  return stripUndefined({
    id: op.id,
    name: op.name.trim().slice(0, 120),
    roleTitle: op.roleTitle.trim().slice(0, 160),
    station: op.station,
    email: (op.email || '').trim().toLowerCase().slice(0, 160),
    active: op.active !== false,
    ...(op.avatar ? { avatar: op.avatar } : {})
  });
}

export default function App() {
  const [currentView, setCurrentView] = useState<
    'home' | 'store' | 'configurator' | 'dashboard' | 'admin-erp' | 'admin-pricing' | 'admin-crm'
  >('home');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pendingViewAfterAuth, setPendingViewAfterAuth] = useState<
    'configurator' | 'dashboard' | 'admin-erp' | 'admin-pricing' | 'admin-crm' | null
  >(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isProofModalOpen, setIsProofModalOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [operators, setOperators] = useState<FactoryOperator[]>(FACTORY_OPERATORS);
  const [activeOperator, setActiveOperator] = useState<FactoryOperator>(FACTORY_OPERATORS[0]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [adminEmails, setAdminEmails] = useState<string[]>([BOOTSTRAP_ADMIN_EMAIL]);
  const [c0Shells, setC0Shells] = useState<C0ShellItem[]>(DEFAULT_C0_SHELLS);
  const [quoteToEdit, setQuoteToEdit] = useState<SavedQuote | null>(null);
  const [pricingMatrix, setPricingMatrix] = useState<IndexedPricingMatrix>(DEFAULT_INDEXED_PRICING);
  const [compensationConfig, setCompensationConfig] = useState<CompensationConfig>(
    DEFAULT_COMPENSATION_CONFIG
  );
  const [releases, setReleases] = useState<StoreRelease[]>(DEFAULT_RELEASES);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [savedQuotes, setSavedQuotes] = useState<SavedQuote[]>([]);
  const [orders, setOrders] = useState<CassetteOrder[]>([]);
  const [pendingStoreCheckout, setPendingStoreCheckout] = useState<StoreCheckoutPayload | null>(null);

  const [paymentModalState, setPaymentModalState] = useState<{
    isOpen: boolean;
    orderId: string;
    orderNumber: string;
    projectTitle: string;
    artistName: string;
    stage: 'DEPOSIT_50' | 'BALANCE_50' | 'STORE_PURCHASE';
    amountClp: number;
    customerEmail: string;
    initialVoucher?: WebpayVoucherData | null;
  }>({
    isOpen: false,
    orderId: '',
    orderNumber: '',
    projectTitle: '',
    artistName: '',
    stage: 'DEPOSIT_50',
    amountClp: 0,
    customerEmail: 'contacto@cronocassette.cl',
    initialVoucher: null
  });

  const webpayReturnHandledRef = useRef(false);

  const seededRef = useRef(false);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  // 1. Listeners públicos (Matriz de Precios, Carcasas C-0, Tienda de Ediciones)
  useEffect(() => {
    const unsubPricing = onSnapshot(
      doc(db, 'config', 'pricing'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<IndexedPricingMatrix>;
          setPricingMatrix(normalizePricingMatrix(data));
        }
      },
      (err) => {
        logCronoDebug('Error al escuchar /config/pricing en Firestore', err);
      }
    );

    const unsubShells = onSnapshot(
      collection(db, 'c0Shells'),
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs.map((d) => {
            const data = d.data() as Partial<C0ShellItem>;
            return {
              ...DEFAULT_C0_SHELLS[0],
              ...data,
              id: d.id,
              unitCostClp: Number(data.unitCostClp ?? 4100),
              stockUnits: Number(data.stockUnits ?? 0),
              inStock: Boolean(data.inStock ?? (Number(data.stockUnits ?? 0) > 0))
            } as C0ShellItem;
          });
          items.sort((a, b) => a.sku.localeCompare(b.sku));
          setC0Shells(items);
        }
      },
      (err) => {
        logCronoDebug('Error al escuchar /c0Shells en Firestore', err);
      }
    );

    const unsubReleases = onSnapshot(
      collection(db, 'releases'),
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs.map((d) => {
            const data = d.data() as Partial<StoreRelease>;
            return {
              ...DEFAULT_RELEASES[0],
              ...data,
              id: d.id
            } as StoreRelease;
          });
          items.sort((a, b) => a.catalogNumber.localeCompare(b.catalogNumber));
          setReleases(items);
        }
      },
      (err) => {
        logCronoDebug('Error al escuchar /releases en Firestore', err);
      }
    );

    return () => {
      unsubPricing();
      unsubShells();
      unsubReleases();
    };
  }, []);

  // 2. Autenticación real con Firebase + Sincronización de perfil & rol
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        clearDriveAccessToken();
        setCurrentUser(null);
        setSavedQuotes([]);
        setOrders([]);
        setUsers([]);
        setIsAuthReady(true);
        return;
      }

      const emailLower = (fbUser.email || '').trim().toLowerCase();
      const isBootstrap = emailLower === BOOTSTRAP_ADMIN_EMAIL;
      const safeAvatar =
        fbUser.photoURL && fbUser.photoURL.length <= 500 ? fbUser.photoURL : undefined;
      const fallbackName = (fbUser.displayName || emailLower.split('@')[0] || 'Usuario Crono')
        .trim()
        .slice(0, 120) || 'Usuario Crono';
      const fallbackEmail = (fbUser.email || '').trim().slice(0, 160);

      let isAdminUser = isBootstrap;
      if (!isAdminUser) {
        try {
          const [adminDoc, adminEmailDoc] = await Promise.all([
            getDoc(doc(db, 'admins', fbUser.uid)),
            emailLower ? getDoc(doc(db, 'adminEmails', emailLower)) : Promise.resolve(null)
          ]);
          isAdminUser = adminDoc.exists() || Boolean(adminEmailDoc && adminEmailDoc.exists());
        } catch {
          isAdminUser = false;
        }
      }

      let finalProfile: UserProfile = {
        id: fbUser.uid,
        email: fallbackEmail,
        name: fallbackName,
        role: isAdminUser ? 'ADMIN' : 'CLIENT',
        avatar: safeAvatar
      };

      // Mostrar sesión iniciada de inmediato en la interfaz (evita quedar "desconectado" si Firestore falla)
      setCurrentUser(finalProfile);

      try {
        const userDocRef = doc(db, 'users', fbUser.uid);
        const existingUserSnap = await getDoc(userDocRef);

        if (!existingUserSnap.exists()) {
          if (fallbackEmail.length >= 3) {
            await setDoc(
              userDocRef,
              stripUndefined({
                id: fbUser.uid,
                email: fallbackEmail,
                name: fallbackName,
                role: isAdminUser ? 'ADMIN' : 'CLIENT',
                avatar: safeAvatar,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              })
            );
          }
        } else {
          const existing = existingUserSnap.data() as UserProfile;
          const resolvedRole: 'ADMIN' | 'CLIENT' = isAdminUser
            ? 'ADMIN'
            : existing.role === 'ADMIN'
              ? 'ADMIN'
              : 'CLIENT';
          const mergedName = (existing.name || fallbackName).trim().slice(0, 120) || 'Usuario Crono';
          const mergedAvatar = safeAvatar || (existing.avatar && existing.avatar.length <= 500 ? existing.avatar : undefined);

          finalProfile = {
            ...existing,
            id: fbUser.uid,
            email: (existing.email || fallbackEmail).slice(0, 160),
            name: mergedName,
            role: resolvedRole,
            avatar: mergedAvatar
          };

          const needsProfileUpdate =
            mergedName !== existing.name ||
            (mergedAvatar && mergedAvatar !== existing.avatar) ||
            (isAdminUser && existing.role !== 'ADMIN');

          if (needsProfileUpdate) {
            await updateDoc(
              userDocRef,
              stripUndefined({
                name: mergedName,
                avatar: mergedAvatar,
                ...(isAdminUser ? { role: 'ADMIN' } : {}),
                updatedAt: serverTimestamp()
              })
            );
          }
        }
      } catch (profileErr) {
        const code = (profileErr as { code?: string })?.code || 'firestore-error';
        logCronoDebug(`Error sincronizando perfil en users/${fbUser.uid}`, profileErr);
        showToast(
          `Sesión conectada, pero no se pudo sincronizar tu perfil en Firestore (${code}).`,
          'error'
        );
      }

      // Si es el propietario / admin inicial, asegurar su registro en /admins y datos base si faltan
      if (isAdminUser) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
          if (!adminSnap.exists()) {
            await setDoc(doc(db, 'admins', fbUser.uid), {
              uid: fbUser.uid,
              email: emailLower,
              name: finalProfile.name.slice(0, 120),
              createdAt: serverTimestamp()
            });
          }

          if (isBootstrap && emailLower) {
            const emailDocSnap = await getDoc(doc(db, 'adminEmails', emailLower));
            if (!emailDocSnap.exists()) {
              await setDoc(doc(db, 'adminEmails', emailLower), {
                email: emailLower,
                addedBy: fbUser.uid,
                createdAt: serverTimestamp()
              });
            }
          }
        } catch (adminErr) {
          logCronoDebug('Error asegurando documento admin en Firestore', adminErr);
        }

        if (!seededRef.current) {
          seededRef.current = true;
          try {
            const pricingSnap = await getDoc(doc(db, 'config', 'pricing'));
            if (!pricingSnap.exists()) {
              await setDoc(doc(db, 'config', 'pricing'), {
                ...pickPricingConfigPayload(DEFAULT_INDEXED_PRICING),
                updatedAt: serverTimestamp()
              });
            }

            // Verificar si la colección c0Shells tiene un ítem base
            const firstShellSnap = await getDoc(doc(db, 'c0Shells', DEFAULT_C0_SHELLS[0].id));
            if (!firstShellSnap.exists()) {
              await Promise.all(
                DEFAULT_C0_SHELLS.map((shell) =>
                  setDoc(doc(db, 'c0Shells', shell.id), {
                    ...sanitizeC0ShellPayload(shell),
                    updatedAt: serverTimestamp()
                  })
                )
              );
            }

            const firstRelSnap = await getDoc(doc(db, 'releases', DEFAULT_RELEASES[0].id));
            if (!firstRelSnap.exists()) {
              await Promise.all(
                DEFAULT_RELEASES.map((rel) =>
                  setDoc(doc(db, 'releases', rel.id), {
                    ...sanitizeReleasePayload(rel),
                    updatedAt: serverTimestamp()
                  })
                )
              );
            }

            const firstOpSnap = await getDoc(doc(db, 'operators', FACTORY_OPERATORS[0].id));
            if (!firstOpSnap.exists()) {
              await Promise.all(
                FACTORY_OPERATORS.map((op) =>
                  setDoc(doc(db, 'operators', op.id), {
                    ...sanitizeOperatorPayload(op),
                    updatedAt: serverTimestamp()
                  })
                )
              );
            }

            const compSnap = await getDoc(doc(db, 'config', 'compensation'));
            if (!compSnap.exists()) {
              await setDoc(doc(db, 'config', 'compensation'), {
                ...DEFAULT_COMPENSATION_CONFIG,
                updatedAt: serverTimestamp()
              });
            }
          } catch (seedErr) {
            console.warn('No se requirió sembrado inicial:', seedErr);
          }
        }
      }

      setCurrentUser(finalProfile);
      setIsAuthReady(true);

      if (pendingViewAfterAuth) {
        if (pendingViewAfterAuth.startsWith('admin-') && finalProfile.role !== 'ADMIN') {
          setCurrentView('dashboard');
          showToast('Tu cuenta no tiene permisos de operador administrador.', 'error');
        } else {
          setCurrentView(pendingViewAfterAuth);
        }
        setPendingViewAfterAuth(null);
      }
    }, (authErr) => {
      logCronoDebug('Error en el observador onAuthStateChanged de Firebase Auth', authErr);
      setIsAuthReady(true);
    });

    return () => unsubAuth();
  }, [pendingViewAfterAuth]);

  // 3. Listeners autenticados en tiempo real (Cotizaciones, Órdenes ERP, Usuarios CRM)
  useEffect(() => {
    if (!isAuthReady || !currentUser) return;

    const isAdmin = currentUser.role === 'ADMIN';

    const quotesQuery = isAdmin
      ? collection(db, 'quotes')
      : query(collection(db, 'quotes'), where('userId', '==', currentUser.id));

    const unsubQuotes = onSnapshot(
      quotesQuery,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...data,
            id: d.id,
            createdAt: toIsoDate(data.createdAt),
            updatedAt: toIsoDate(data.updatedAt)
          } as SavedQuote;
        });
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setSavedQuotes(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'quotes');
      }
    );

    const ordersQuery = isAdmin
      ? collection(db, 'orders')
      : query(collection(db, 'orders'), where('userId', '==', currentUser.id));

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...data,
            id: d.id,
            createdAt: toIsoDate(data.createdAt),
            updatedAt: toIsoDate(data.updatedAt)
          } as CassetteOrder;
        });
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setOrders(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    let unsubUsers: (() => void) | undefined;
    let unsubAdminEmails: (() => void) | undefined;
    let unsubOperators: (() => void) | undefined;
    let unsubCompensation: (() => void) | undefined;

    if (isAdmin) {
      unsubUsers = onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as UserProfile);
          setUsers(list);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'users');
        }
      );

      unsubAdminEmails = onSnapshot(
        collection(db, 'adminEmails'),
        (snap) => {
          const emails = Array.from(
            new Set([BOOTSTRAP_ADMIN_EMAIL, ...snap.docs.map((d) => d.id.toLowerCase())])
          );
          setAdminEmails(emails);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'adminEmails');
        }
      );

      unsubOperators = onSnapshot(
        collection(db, 'operators'),
        (snap) => {
          if (!snap.empty) {
            const list = snap.docs.map((d) => {
              const data = d.data() as Partial<FactoryOperator>;
              return {
                id: d.id,
                name: data.name || 'Operador',
                roleTitle: data.roleTitle || 'Planta Crono',
                station: data.station || 'DUPLICATION',
                email: data.email || '',
                active: data.active !== false,
                ...(data.avatar ? { avatar: data.avatar } : {})
              } as FactoryOperator;
            });
            list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
            setOperators(list);
            setActiveOperator((prev) => {
              const updated = list.find((op) => op.id === prev.id && op.active !== false);
              if (updated) return updated;
              return list.find((op) => op.active !== false) || list[0];
            });
          }
        },
        (err) => {
          logCronoDebug('Error al escuchar /operators en Firestore (¿falta publicar firestore.rules?)', err);
        }
      );

      unsubCompensation = onSnapshot(
        doc(db, 'config', 'compensation'),
        (snap) => {
          if (snap.exists()) {
            setCompensationConfig(
              normalizeCompensationConfig(snap.data() as Partial<CompensationConfig>)
            );
          }
        },
        (err) => {
          logCronoDebug(
            'Error al escuchar /config/compensation en Firestore (¿falta publicar firestore.rules?)',
            err
          );
        }
      );
    }

    return () => {
      unsubQuotes();
      unsubOrders();
      if (unsubUsers) unsubUsers();
      if (unsubAdminEmails) unsubAdminEmails();
      if (unsubOperators) unsubOperators();
      if (unsubCompensation) unsubCompensation();
    };
  }, [isAuthReady, currentUser?.id, currentUser?.role]);

  // Navegación protegida
  const handleNavigate = (
    view: 'home' | 'store' | 'configurator' | 'dashboard' | 'admin-erp' | 'admin-pricing' | 'admin-crm'
  ) => {
    if (view === 'dashboard' && !currentUser) {
      setPendingViewAfterAuth(view);
      setIsAuthModalOpen(true);
      return;
    }
    if ((view === 'admin-erp' || view === 'admin-pricing' || view === 'admin-crm') && currentUser?.role !== 'ADMIN') {
      setPendingViewAfterAuth(view);
      setIsAuthModalOpen(true);
      return;
    }
    setCurrentView(view);
  };

  // Carrito
  const handleAddToCart = (release: StoreRelease) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.release.id === release.id);
      if (existing) {
        return prev.map((item) =>
          item.release.id === release.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { release, quantity: 1 }];
    });
    setIsCartOpen(true);
  };

  const handleUpdateCartQuantity = (releaseId: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveCartItem(releaseId);
      return;
    }
    setCart((prev) => prev.map((item) => (item.release.id === releaseId ? { ...item, quantity } : item)));
  };

  const handleRemoveCartItem = (releaseId: string) => {
    setCart((prev) => prev.filter((item) => item.release.id !== releaseId));
  };

  const handleStartStoreCheckout = (payload: StoreCheckoutPayload) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    const orderNo = `CR-TIENDA-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const storeOrderId = `sto-${Date.now()}`;
    setPendingStoreCheckout(payload);
    setIsCartOpen(false);
    setPaymentModalState({
      isOpen: true,
      orderId: storeOrderId,
      orderNumber: orderNo,
      projectTitle: `${payload.items.reduce((s, i) => s + i.quantity, 0)} cassette(s) de Tienda Crono`,
      artistName: payload.buyerName,
      stage: 'STORE_PURCHASE',
      amountClp: Math.round(payload.totalClp),
      customerEmail: payload.buyerEmail
    });
  };

  const handleLogout = async () => {
    await signOutFirebase();
    setCurrentUser(null);
    setQuoteToEdit(null);
    setCurrentView('home');
    showToast('Sesión cerrada correctamente.');
  };

  // CRM: Roles Admin
  const handleAddAdminEmail = async (email: string) => {
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes('@') || !currentUser) return;
    try {
      await setDoc(doc(db, 'adminEmails', clean), {
        email: clean,
        addedBy: currentUser.id,
        createdAt: serverTimestamp()
      });
      const matchedUser = users.find((u) => u.email.toLowerCase() === clean);
      if (matchedUser) {
        await updateDoc(doc(db, 'users', matchedUser.id), {
          role: 'ADMIN',
          updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, 'admins', matchedUser.id), {
          uid: matchedUser.id,
          email: clean,
          name: matchedUser.name,
          createdAt: serverTimestamp()
        });
      }
      showToast(`Acceso administrador otorgado a ${clean}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `adminEmails/${clean}`);
    }
  };

  const handleRemoveAdminEmail = async (email: string) => {
    const clean = email.trim().toLowerCase();
    if (clean === BOOTSTRAP_ADMIN_EMAIL) return;
    try {
      await deleteDoc(doc(db, 'adminEmails', clean));
      const matchedUser = users.find((u) => u.email.toLowerCase() === clean);
      if (matchedUser) {
        await updateDoc(doc(db, 'users', matchedUser.id), {
          role: 'CLIENT',
          updatedAt: serverTimestamp()
        });
        await deleteDoc(doc(db, 'admins', matchedUser.id));
      }
      showToast(`Permiso de administrador revocado para ${clean}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `adminEmails/${clean}`);
    }
  };

  // CRM: Nómina editable de operadores de planta (/operators)
  const handleSaveOperator = async (op: FactoryOperator) => {
    const clean = sanitizeOperatorPayload(op);
    try {
      await setDoc(doc(db, 'operators', clean.id), {
        ...clean,
        updatedAt: serverTimestamp()
      });
      setOperators((prev) => {
        const exists = prev.some((item) => item.id === clean.id);
        const next = exists
          ? prev.map((item) => (item.id === clean.id ? clean : item))
          : [...prev, clean];
        next.sort((a, b) => a.name.localeCompare(b.name, 'es'));
        return next;
      });
      setActiveOperator((prev) => (prev.id === clean.id ? clean : prev));
      showToast(`Integrante "${clean.name}" guardado en la nómina.`);
    } catch (err) {
      logCronoDebug(`Error guardando operador operators/${clean.id}`, err);
      showToast(
        'No se pudo guardar en Firestore. Recuerda publicar las nuevas reglas (firestore.rules) en Firebase Console.',
        'error'
      );
    }
  };

  const handleToggleOperatorActive = async (operatorId: string, active: boolean) => {
    const target = operators.find((op) => op.id === operatorId);
    if (!target) return;
    await handleSaveOperator({ ...target, active });
  };

  const handleDeleteOperator = async (operatorId: string) => {
    if (operators.length <= 1) {
      showToast('Debe permanecer al menos un operador en la nómina.', 'error');
      return;
    }
    const target = operators.find((op) => op.id === operatorId);
    try {
      await deleteDoc(doc(db, 'operators', operatorId));
      setOperators((prev) => {
        const remaining = prev.filter((op) => op.id !== operatorId);
        setActiveOperator((curr) =>
          curr.id === operatorId
            ? remaining.find((op) => op.active !== false) || remaining[0]
            : curr
        );
        return remaining;
      });
      showToast(`Integrante "${target?.name || 'operador'}" eliminado de la nómina.`);
    } catch (err) {
      logCronoDebug(`Error eliminando operador operators/${operatorId}`, err);
      showToast(
        'No se pudo eliminar en Firestore. Recuerda publicar las nuevas reglas (firestore.rules) en Firebase Console.',
        'error'
      );
    }
  };

  const handleToggleUserRole = async (userId: string, newRole: 'ADMIN' | 'CLIENT') => {
    const target = users.find((u) => u.id === userId);
    if (!target || !currentUser) return;
    const cleanEmail = target.email.toLowerCase();
    if (cleanEmail === BOOTSTRAP_ADMIN_EMAIL && newRole === 'CLIENT') {
      showToast('El propietario principal de Crono no puede degradarse.', 'error');
      return;
    }

    try {
      await updateDoc(doc(db, 'users', userId), {
        role: newRole,
        updatedAt: serverTimestamp()
      });
      if (newRole === 'ADMIN') {
        await setDoc(doc(db, 'admins', userId), {
          uid: userId,
          email: cleanEmail,
          name: target.name,
          createdAt: serverTimestamp()
        });
        await setDoc(doc(db, 'adminEmails', cleanEmail), {
          email: cleanEmail,
          addedBy: currentUser.id,
          createdAt: serverTimestamp()
        });
      } else {
        await deleteDoc(doc(db, 'admins', userId));
        await deleteDoc(doc(db, 'adminEmails', cleanEmail));
      }
      showToast(`Rol de ${target.name} actualizado a ${newRole}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
  };

  // Admin Pricing Matrix & Stock C-0 & Tienda
  const handleUpdatePricingMatrix = async (updated: IndexedPricingMatrix) => {
    setPricingMatrix(updated);
    try {
      await setDoc(doc(db, 'config', 'pricing'), {
        ...pickPricingConfigPayload(updated),
        updatedAt: serverTimestamp()
      });
      showToast('Matriz de costos Excel guardada e indexada en Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/pricing');
    }
  };

  const handleUpdateCompensationConfig = async (updated: CompensationConfig) => {
    const clean = normalizeCompensationConfig(updated);
    setCompensationConfig(clean);
    try {
      await setDoc(doc(db, 'config', 'compensation'), {
        ...clean,
        updatedAt: serverTimestamp()
      });
      showToast('Reglas de pago por etapa y reparto entre socios guardadas.');
    } catch (err) {
      logCronoDebug('Error guardando config/compensation', err);
      showToast(
        'No se pudo guardar en Firestore. Recuerda publicar las nuevas reglas (firestore.rules) en Firebase Console.',
        'error'
      );
    }
  };

  const handleSaveC0Shell = async (
    shellId: string,
    patch: { stockUnits?: number; imageUrl?: string }
  ): Promise<boolean> => {
    const prevShell = c0Shells.find((s) => s.id === shellId);
    if (!prevShell) {
      showToast('No se encontró la carcasa C-0 seleccionada.', 'error');
      return false;
    }

    const nextStock =
      patch.stockUnits !== undefined
        ? Math.max(0, Math.round(Number(patch.stockUnits) || 0))
        : Math.max(0, Math.round(Number(prevShell.stockUnits) || 0));

    const nextImageUrl =
      patch.imageUrl !== undefined ? patch.imageUrl.trim() : (prevShell.imageUrl || '');

    if (nextImageUrl.length > 600) {
      showToast('La URL de la foto no puede superar los 600 caracteres.', 'error');
      return false;
    }

    const nextShell: C0ShellItem = {
      ...prevShell,
      stockUnits: nextStock,
      inStock: nextStock > 0,
      imageUrl: nextImageUrl
    };

    setC0Shells((prev) => prev.map((s) => (s.id === shellId ? nextShell : s)));

    try {
      await setDoc(doc(db, 'c0Shells', shellId), {
        ...sanitizeC0ShellPayload(nextShell),
        updatedAt: serverTimestamp()
      });
      showToast(
        `Cambios guardados: "${nextShell.name}" · ${nextShell.stockUnits.toLocaleString('es-CL')} uds en stock.`
      );
      return true;
    } catch (err) {
      // Revertir estado local si Firestore rechaza el guardado
      setC0Shells((prev) => prev.map((s) => (s.id === shellId ? prevShell : s)));
      handleFirestoreError(err, OperationType.WRITE, `c0Shells/${shellId}`);
      return false;
    }
  };

  const handleUpdateC0ShellStock = async (shellId: string, newStock: number) => {
    await handleSaveC0Shell(shellId, { stockUnits: newStock });
  };

  const handleUpdateC0ShellPhoto = async (shellId: string, newImageUrl: string) => {
    await handleSaveC0Shell(shellId, { imageUrl: newImageUrl });
  };

  const handleAddC0Shell = async (newShell: C0ShellItem) => {
    setC0Shells((prev) => [newShell, ...prev]);
    try {
      await setDoc(doc(db, 'c0Shells', newShell.id), {
        ...sanitizeC0ShellPayload(newShell),
        updatedAt: serverTimestamp()
      });
      showToast(`Carcasa ${newShell.name} agregada al inventario.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `c0Shells/${newShell.id}`);
    }
  };

  const handleAddRelease = async (newRel: StoreRelease) => {
    setReleases((prev) => [newRel, ...prev]);
    try {
      await setDoc(doc(db, 'releases', newRel.id), {
        ...sanitizeReleasePayload(newRel),
        updatedAt: serverTimestamp()
      });
      showToast(`Edición "${newRel.title}" publicada en Tienda Crono.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `releases/${newRel.id}`);
    }
  };

  const handleUpdateReleaseStock = async (relId: string, newStock: number) => {
    const safeStock = Math.max(0, Math.round(newStock));
    const current = releases.find((r) => r.id === relId);
    setReleases((prev) =>
      prev.map((r) => (r.id === relId ? { ...r, stockUnits: safeStock, isSoldOut: safeStock <= 0 } : r))
    );
    if (!current) return;
    try {
      await setDoc(doc(db, 'releases', relId), {
        ...sanitizeReleasePayload({ ...current, stockUnits: safeStock, isSoldOut: safeStock <= 0 }),
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `releases/${relId}`);
    }
  };

  const handleDeleteRelease = async (relId: string) => {
    setReleases((prev) => prev.filter((r) => r.id !== relId));
    try {
      await deleteDoc(doc(db, 'releases', relId));
      showToast('Edición eliminada del catálogo.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `releases/${relId}`);
    }
  };

  // Cotizaciones guardadas (Firestore /quotes)
  const handleSaveQuote = async (quote: SavedQuote) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    const existing = savedQuotes.find((q) => q.id === quote.id);
    const cleanQuote = stripUndefined({
      id: quote.id,
      quoteSerial: quote.quoteSerial,
      userId: existing?.userId || currentUser.id,
      customerName: quote.customerName || currentUser.name,
      customerEmail: quote.customerEmail || currentUser.email,
      projectTitle: quote.projectTitle || 'Proyecto Sin Título',
      artistName: quote.artistName || 'Artista Independiente',
      catalogNumber: quote.catalogNumber || 'CRONO-S/N',
      config: quote.config,
      quote: quote.quote,
      shellColorHex: quote.shellColorHex,
      shellColorName: quote.shellColorName,
      assets: quote.assets || {},
      audioSideA: quote.audioSideA,
      audioSideB: quote.audioSideB,
      shipping: quote.shipping,
      billing: quote.billing,
      productionNotes: quote.productionNotes,
      status: quote.status || 'SAVED',
      convertedOrderId: quote.convertedOrderId
    });

    try {
      if (existing) {
        await updateDoc(doc(db, 'quotes', quote.id), {
          ...cleanQuote,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(doc(db, 'quotes', quote.id), {
          ...cleanQuote,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      setQuoteToEdit(null);
      setCurrentView('dashboard');
      showToast(`Cotización ${quote.quoteSerial} guardada en la nube.`);
    } catch (err) {
      handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, `quotes/${quote.id}`);
    }
  };

  const handleEditQuote = (quote: SavedQuote) => {
    setQuoteToEdit(quote);
    setCurrentView('configurator');
  };

  const handleUpdateQuotePricing = async (quoteId: string) => {
    const target = savedQuotes.find((q) => q.id === quoteId);
    if (!target) return;
    const updatedQuoteResult = calculateCassetteQuote(target.config, pricingMatrix);
    try {
      await updateDoc(doc(db, 'quotes', quoteId), stripUndefined({
        quote: updatedQuoteResult,
        updatedAt: serverTimestamp()
      }));
      showToast(`Valores de ${target.quoteSerial} actualizados según matriz vigente.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quotes/${quoteId}`);
    }
  };

  const handleDeleteQuote = async (quoteId: string) => {
    try {
      await deleteDoc(doc(db, 'quotes', quoteId));
      showToast('Cotización eliminada.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `quotes/${quoteId}`);
    }
  };

  const handleConvertQuoteToOrder = async (quote: SavedQuote) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    const orderNo = `CR-88-${String(Math.floor(Math.random() * 900) + 100)}`;
    const newOrderId = `ord-${Date.now()}`;

    const newOrderData = stripUndefined({
      id: newOrderId,
      orderNumber: orderNo,
      quoteSerial: quote.quoteSerial,
      userId: currentUser.id,
      customerName: currentUser.name || quote.customerName || 'Productor Musical',
      customerEmail: currentUser.email || quote.customerEmail || 'contacto@cronocassette.cl',
      projectTitle: quote.projectTitle,
      artistName: quote.artistName,
      catalogNumber: quote.catalogNumber || `CAT-${Math.floor(Math.random() * 900 + 100)}`,
      status: 'ORDER_PLACED_DEPOSIT_OK' as OrderStatus,
      priority: (quote.config.rushProduction ? 'RUSH' : 'NORMAL') as 'RUSH' | 'NORMAL',
      config: quote.config,
      quote: quote.quote,
      shellColorHex: quote.shellColorHex,
      shellColorName: quote.shellColorName,
      assets: quote.assets || {},
      audioSideA: quote.audioSideA,
      audioSideB: quote.audioSideB,
      shipping: quote.shipping,
      billing: quote.billing,
      preflightReview: {
        status: 'PENDING_REVIEW' as const,
        audioValid: Boolean(quote.assets?.audioMasterSideA && quote.assets?.audioMasterSideB),
        artworkValid: Boolean(quote.assets?.jCardFrontCover || quote.assets?.jCardArtwork),
        issues: []
      },
      digitalProof: {
        approved: false,
        artworkSideAValid: true,
        artworkSideBValid: true,
        jCardBleedValid: true,
        colorSpaceCmyk: true,
        dpiResolution: 300
      },
      depositPaid: false,
      balancePaid: false,
      factoryNotes: `Proyecto concretado a partir de la Cotización ${quote.quoteSerial}.`,
      qaPhotos: [],
      productionLogs: [
        {
          id: `log-${Date.now()}`,
          orderId: newOrderId,
          fromStatus: null,
          toStatus: 'ORDER_PLACED_DEPOSIT_OK' as OrderStatus,
          notes: `Cotización ${quote.quoteSerial} convertida a orden de producción en taller.`,
          operatorName: 'Web Crono',
          timestamp: new Date().toISOString()
        }
      ]
    });

    try {
      await setDoc(doc(db, 'orders', newOrderId), {
        ...newOrderData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      await updateDoc(doc(db, 'quotes', quote.id), {
        status: 'CONVERTED_TO_ORDER',
        convertedOrderId: newOrderId,
        updatedAt: serverTimestamp()
      });

      setPaymentModalState({
        isOpen: true,
        orderId: newOrderId,
        orderNumber: orderNo,
        projectTitle: quote.projectTitle,
        artistName: quote.artistName,
        stage: 'DEPOSIT_50',
        amountClp: Math.round(quote.quote.depositAmountClp),
        customerEmail: quote.customerEmail || currentUser.email
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${newOrderId}`);
    }
  };

  const handleOrderInitiated = async (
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
  ) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }

    const quote = calculateCassetteQuote(config, pricingMatrix);
    const orderNo = `CR-88-${String(Math.floor(Math.random() * 900) + 100)}`;
    const newOrderId = `ord-${Date.now()}`;
    const effectiveSerial = quoteSerial || `COT-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;

    const newOrderData = stripUndefined({
      id: newOrderId,
      orderNumber: orderNo,
      quoteSerial: effectiveSerial,
      userId: currentUser.id,
      customerName: currentUser.name || shipping?.fullName || 'Productor Musical',
      customerEmail: currentUser.email || shipping?.email || 'contacto@cronocassette.cl',
      projectTitle: meta.title || 'Proyecto Sin Título',
      artistName: meta.artist || 'Artista Independiente',
      catalogNumber: meta.catalogNo || 'CRONO-S/N',
      status: 'ORDER_PLACED_DEPOSIT_OK' as OrderStatus,
      priority: (config.rushProduction ? 'RUSH' : 'NORMAL') as 'RUSH' | 'NORMAL',
      config,
      quote,
      shellColorHex: meta.shellColorHex,
      shellColorName: meta.shellColorName,
      assets: assets || {},
      audioSideA: audioInspections?.audioSideA,
      audioSideB: audioInspections?.audioSideB,
      shipping,
      billing,
      preflightReview: {
        status: 'PENDING_REVIEW' as const,
        audioValid: Boolean(assets?.audioMasterSideA && assets?.audioMasterSideB),
        artworkValid: Boolean(assets?.jCardFrontCover || assets?.jCardArtwork),
        issues: []
      },
      digitalProof: {
        approved: false,
        artworkSideAValid: true,
        artworkSideBValid: true,
        jCardBleedValid: true,
        colorSpaceCmyk: true,
        dpiResolution: 300
      },
      depositPaid: false,
      balancePaid: false,
      factoryNotes: meta.notes || 'Pedido ingresado desde el configurador paso a paso Crono Cassette.',
      qaPhotos: [],
      productionLogs: [
        {
          id: `log-${Date.now()}`,
          orderId: newOrderId,
          fromStatus: null,
          toStatus: 'ORDER_PLACED_DEPOSIT_OK' as OrderStatus,
          notes: 'Cliente completó cotización de 11 pasos para anticipo 50% en Webpay.',
          operatorName: 'Web Crono',
          timestamp: new Date().toISOString()
        }
      ]
    });

    try {
      await setDoc(doc(db, 'orders', newOrderId), {
        ...newOrderData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      setPaymentModalState({
        isOpen: true,
        orderId: newOrderId,
        orderNumber: orderNo,
        projectTitle: meta.title,
        artistName: meta.artist,
        stage: 'DEPOSIT_50',
        amountClp: Math.round(quote.depositAmountClp),
        customerEmail: shipping?.email || currentUser.email
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${newOrderId}`);
    }
  };

  // Gestión Preflight y Estados Kanban (Operadores Admin)
  const handleUpdateOrderStatus = async (orderId: string, newStatus: OrderStatus, notes?: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const updatedLogs = [
      ...(order.productionLogs || []),
      {
        id: `log-${Date.now()}`,
        orderId,
        fromStatus: order.status,
        toStatus: newStatus,
        notes: notes || `Etapa actualizada a ${newStatus}`,
        operatorName: activeOperator.name,
        timestamp: new Date().toISOString()
      }
    ];
    try {
      await updateDoc(doc(db, 'orders', orderId), stripUndefined({
        status: newStatus,
        productionLogs: updatedLogs,
        updatedAt: serverTimestamp()
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleSaveOrderStageAssignments = async (
    orderId: string,
    assignments: OrderStageAssignment[]
  ) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, stageAssignments: assignments } : o))
    );
    try {
      await updateDoc(doc(db, 'orders', orderId), stripUndefined({
        stageAssignments: assignments,
        updatedAt: serverTimestamp()
      }));
      showToast('Operadores y horas reales guardados en la orden.');
    } catch (err) {
      logCronoDebug(`Error guardando stageAssignments en orders/${orderId}`, err);
      showToast(
        'No se pudo guardar en Firestore. Recuerda publicar las nuevas reglas (firestore.rules) en Firebase Console.',
        'error'
      );
    }
  };

  const handleUpdateUserProfile = async (patch: Partial<UserProfile>) => {
    if (!currentUser) return;
    const prevUser = currentUser;
    const nextUser: UserProfile = {
      ...currentUser,
      ...patch
    };
    setCurrentUser(nextUser);
    try {
      await updateDoc(
        doc(db, 'users', currentUser.id),
        stripUndefined({
          name: patch.name,
          companyOrLabel: patch.companyOrLabel,
          phone: patch.phone,
          rut: patch.rut,
          giro: patch.giro,
          addressLine1: patch.addressLine1,
          city: patch.city,
          postalCode: patch.postalCode,
          taxDocPreference: patch.taxDocPreference,
          updatedAt: serverTimestamp()
        })
      );
      showToast('Tus datos de despacho y facturación quedaron guardados.');
    } catch (err) {
      setCurrentUser(prevUser);
      logCronoDebug(`Error actualizando perfil en users/${currentUser.id}`, err);
      showToast(
        'No se pudo guardar tu perfil. Recuerda publicar las nuevas reglas (firestore.rules) en Firebase Console.',
        'error'
      );
    }
  };

  const handleSaveOrderTaxDocuments = async (
    orderId: string,
    docs: TaxDocumentRecord[]
  ) => {
    const prevDocs = orders.find((o) => o.id === orderId)?.taxDocuments;
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, taxDocuments: docs } : o))
    );
    try {
      await updateDoc(
        doc(db, 'orders', orderId),
        stripUndefined({
          taxDocuments: docs,
          updatedAt: serverTimestamp()
        })
      );
      showToast('Boletas / facturas actualizadas en la orden.');
    } catch (err) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, taxDocuments: prevDocs } : o))
      );
      logCronoDebug(`Error guardando taxDocuments en orders/${orderId}`, err);
      showToast(
        'No se pudo guardar en Firestore. Recuerda publicar las nuevas reglas (firestore.rules) en Firebase Console.',
        'error'
      );
    }
  };

  const handleApprovePreflight = async (orderId: string, operatorNotes: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    try {
      await updateDoc(doc(db, 'orders', orderId), stripUndefined({
        status: 'MASTERING_AND_TAPE_CUT',
        preflightReview: {
          ...order.preflightReview,
          status: 'APPROVED',
          reviewedBy: activeOperator.name,
          reviewedAt: new Date().toISOString(),
          audioValid: true,
          artworkValid: true,
          operatorNotes
        },
        productionLogs: [
          ...(order.productionLogs || []),
          {
            id: `log-${Date.now()}`,
            orderId,
            fromStatus: order.status,
            toStatus: 'MASTERING_AND_TAPE_CUT',
            notes: `Preflight técnico aprobado por ${activeOperator.name}: ${operatorNotes}`,
            operatorName: activeOperator.name,
            timestamp: new Date().toISOString()
          }
        ],
        updatedAt: serverTimestamp()
      }));
      showToast(`Preflight de orden ${order.orderNumber} aprobado.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleRejectPreflight = async (orderId: string, issues: string[], operatorNotes: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    try {
      await updateDoc(doc(db, 'orders', orderId), stripUndefined({
        preflightReview: {
          ...order.preflightReview,
          status: 'REJECTED_NEEDS_CHANGES',
          reviewedBy: activeOperator.name,
          reviewedAt: new Date().toISOString(),
          issues,
          operatorNotes
        },
        productionLogs: [
          ...(order.productionLogs || []),
          {
            id: `log-${Date.now()}`,
            orderId,
            fromStatus: order.status,
            toStatus: order.status,
            notes: `Observaciones técnicas de ${activeOperator.name}: ${issues.join(' | ')}`,
            operatorName: activeOperator.name,
            timestamp: new Date().toISOString()
          }
        ],
        updatedAt: serverTimestamp()
      }));
      showToast(`Observaciones enviadas al cliente de ${order.orderNumber}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleReplaceFileByAdmin = async (orderId: string, assetKey: string, file: UploadedAssetFile) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    try {
      await updateDoc(doc(db, 'orders', orderId), stripUndefined({
        assets: {
          ...order.assets,
          [assetKey]: file
        },
        preflightReview: {
          ...order.preflightReview,
          adminReplacedFiles: true,
          operatorNotes: `${order.preflightReview?.operatorNotes || ''}\n[Archivo corregido por taller (${activeOperator.name}): ${file.name}]`
        },
        productionLogs: [
          ...(order.productionLogs || []),
          {
            id: `log-${Date.now()}`,
            orderId,
            fromStatus: order.status,
            toStatus: order.status,
            notes: `Archivo ${assetKey} corregido directamente en taller por ${activeOperator.name}`,
            operatorName: activeOperator.name,
            timestamp: new Date().toISOString()
          }
        ],
        updatedAt: serverTimestamp()
      }));
      showToast(`Archivo actualizado en taller para ${order.orderNumber}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleApproveOrderProof = async (orderId: string, proof: DigitalProofData) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), stripUndefined({
        digitalProof: proof,
        updatedAt: serverTimestamp()
      }));
      showToast(`Prueba digital aprobada con firma ${proof.approvalHash?.substring(0, 14)}...`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleUpdateQuoteAsset = async (
    quoteId: string,
    assetKey: keyof ProjectAssetPackage,
    file: UploadedAssetFile
  ) => {
    const target = savedQuotes.find((q) => q.id === quoteId);
    if (!target) return;
    try {
      await updateDoc(doc(db, 'quotes', quoteId), stripUndefined({
        assets: {
          ...(target.assets || {}),
          [assetKey]: file
        },
        updatedAt: serverTimestamp()
      }));
      showToast(`Archivo actualizado en la nube para cotización ${target.quoteSerial}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quotes/${quoteId}`);
    }
  };

  const handleUpdateOrderAsset = async (
    orderId: string,
    assetKey: keyof ProjectAssetPackage,
    file: UploadedAssetFile
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    try {
      await updateDoc(doc(db, 'orders', orderId), stripUndefined({
        assets: {
          ...(target.assets || {}),
          [assetKey]: file
        },
        updatedAt: serverTimestamp()
      }));
      showToast(`Archivo actualizado en la nube para orden ${target.orderNumber}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  // Éxito de pago en Transbank Webpay Plus (Fabricación 50/50 o Compra Tienda)
  const handlePaymentSuccess = async (
    stage: 'DEPOSIT_50' | 'BALANCE_50' | 'STORE_PURCHASE',
    authCode: string,
    targetOrderId?: string
  ) => {
    if (stage === 'STORE_PURCHASE') {
      if (!currentUser || !pendingStoreCheckout) return;
      const storeId = targetOrderId || paymentModalState.orderId;
      const storeOrderPayload: Omit<StoreOrder, 'createdAt'> = {
        id: storeId,
        orderNumber: paymentModalState.orderNumber,
        userId: currentUser.id,
        buyerName: pendingStoreCheckout.buyerName,
        buyerEmail: pendingStoreCheckout.buyerEmail,
        shippingMethod: pendingStoreCheckout.shippingMethod,
        shippingAddress: pendingStoreCheckout.shippingAddress,
        totalClp: Math.round(pendingStoreCheckout.totalClp),
        authCode,
        items: pendingStoreCheckout.items.map((item) => ({
          releaseId: item.release.id,
          title: item.release.title,
          artist: item.release.artist,
          catalogNumber: item.release.catalogNumber,
          quantity: item.quantity,
          unitPriceClp: item.release.priceClp
        }))
      };

      try {
        await setDoc(doc(db, 'storeOrders', storeId), stripUndefined({
          ...storeOrderPayload,
          createdAt: serverTimestamp()
        }));

        if (currentUser.role === 'ADMIN') {
          await Promise.all(
            pendingStoreCheckout.items.map((item) =>
              handleUpdateReleaseStock(item.release.id, Math.max(0, item.release.stockUnits - item.quantity))
            )
          );
        }

        setCart([]);
        setPendingStoreCheckout(null);
        showToast(`¡Compra ${paymentModalState.orderNumber} confirmada! Código autorización: ${authCode}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `storeOrders/${storeId}`);
      }
      return;
    }

    const activeOrderId = targetOrderId || paymentModalState.orderId;
    try {
      if (stage === 'DEPOSIT_50') {
        await updateDoc(doc(db, 'orders', activeOrderId), {
          depositPaid: true,
          depositPaidAt: new Date().toISOString(),
          depositIntentId: authCode,
          status: 'ORDER_PLACED_DEPOSIT_OK',
          updatedAt: serverTimestamp()
        });
        setCurrentView('dashboard');
        showToast(`Anticipo 50% confirmado (${authCode}). Tu proyecto pasó a cola de taller.`);
      } else {
        await updateDoc(doc(db, 'orders', activeOrderId), {
          balancePaid: true,
          balancePaidAt: new Date().toISOString(),
          balanceIntentId: authCode,
          status: 'BALANCE_SETTLED',
          trackingNumber: `STARKEN-CL-${Math.floor(Math.random() * 8999999 + 1000000)}`,
          updatedAt: serverTimestamp()
        });
        showToast(`Saldo 50% liquidado (${authCode}). Despacho en preparación.`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${activeOrderId}`);
    }
  };

  // Maneja el retorno desde Transbank Webpay Plus (?webpay=ok|rejected|aborted|timeout|error)
  useEffect(() => {
    if (webpayReturnHandledRef.current) return;
    const ret = parseWebpayReturnParams(window.location.search);
    if (!ret) return;

    const cleanUrl = stripWebpayReturnParamsFromUrl(window.location.href);

    if (ret.outcome === 'aborted') {
      webpayReturnHandledRef.current = true;
      window.history.replaceState({}, '', cleanUrl);
      showToast('Pago cancelado en Transbank. No se realizó ningún cobro.', 'error');
      return;
    }
    if (ret.outcome === 'timeout') {
      webpayReturnHandledRef.current = true;
      window.history.replaceState({}, '', cleanUrl);
      showToast('La sesión de pago en Transbank expiró. Intenta nuevamente.', 'error');
      return;
    }
    if (ret.outcome === 'rejected') {
      webpayReturnHandledRef.current = true;
      window.history.replaceState({}, '', cleanUrl);
      showToast('El pago fue rechazado por tu banco o Transbank.', 'error');
      return;
    }
    if (ret.outcome === 'error' || !ret.token) {
      webpayReturnHandledRef.current = true;
      window.history.replaceState({}, '', cleanUrl);
      showToast('No pudimos confirmar el pago con Transbank. Revisa tu portal o escríbenos.', 'error');
      return;
    }

    // Para resultado 'ok', esperamos a que Firebase Auth cargue la sesión del usuario
    const fbUser = auth.currentUser;
    if (!currentUser || !fbUser) return;

    webpayReturnHandledRef.current = true;
    window.history.replaceState({}, '', cleanUrl);

    (async () => {
      try {
        const idToken = await fbUser.getIdToken();
        const statusResp = await fetchWebpayStatus(idToken, ret.token!);
        const voucher = mapStatusResponseToVoucher(statusResp);
        if (statusResp.stage === 'STORE_PURCHASE') {
          setCart([]);
          setPendingStoreCheckout(null);
        } else {
          setCurrentView('dashboard');
        }
        setPaymentModalState({
          isOpen: true,
          orderId: statusResp.orderId,
          orderNumber: statusResp.orderNumber,
          projectTitle: statusResp.projectTitle,
          artistName: statusResp.artistName,
          stage: statusResp.stage,
          amountClp: voucher?.amountClp || 0,
          customerEmail: currentUser.email,
          initialVoucher: voucher
        });
        showToast(`¡Pago confirmado por Transbank! Orden ${statusResp.orderNumber}.`);
      } catch (err) {
        logCronoDebug('Error consultando comprobante Webpay', err);
        showToast('Tu pago fue recibido, pero no pudimos cargar el comprobante ahora.', 'error');
      }
    })();
  }, [currentUser]);

  // Enlace directo desde el correo ("Pagar saldo 50% ahora →") -> ?view=dashboard&payOrder=<orderId>
  const payOrderDeepLinkHandledRef = useRef(false);
  useEffect(() => {
    if (payOrderDeepLinkHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const payOrderId = params.get('payOrder')?.trim();
    if (viewParam !== 'dashboard' && !payOrderId) return;

    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }

    if (viewParam === 'dashboard') {
      setCurrentView('dashboard');
    }

    if (!payOrderId) {
      payOrderDeepLinkHandledRef.current = true;
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('view');
      window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
      return;
    }

    const targetOrder = orders.find((o) => o.id === payOrderId);
    if (!targetOrder) return;

    payOrderDeepLinkHandledRef.current = true;
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('payOrder');
    cleanUrl.searchParams.delete('view');
    window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);

    if (targetOrder.status === 'QA_PASSED_AWAITING_BALANCE' && !targetOrder.balancePaid) {
      setPaymentModalState({
        isOpen: true,
        orderId: targetOrder.id,
        orderNumber: targetOrder.orderNumber,
        projectTitle: targetOrder.projectTitle,
        artistName: targetOrder.artistName,
        stage: 'BALANCE_50',
        amountClp: Math.round(targetOrder.quote.balanceDueAmountClp),
        customerEmail: targetOrder.customerEmail,
        initialVoucher: null
      });
    } else if (targetOrder.balancePaid) {
      showToast(`La orden ${targetOrder.orderNumber} ya tiene su saldo 50% pagado.`);
    }
  }, [currentUser, orders]);

  return (
    <div className={`min-h-screen bg-archival-canvas transition-colors duration-150 ${isDarkMode ? 'dark' : ''}`}>
      {toast && (
        <div
          className={`fixed top-16 right-4 sm:right-6 z-50 px-4 py-3 rounded-[var(--radius-card)] border text-xs font-medium flex items-center gap-2.5 max-w-md ${
            toast.type === 'error'
              ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]'
              : 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-strong)]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-[var(--status-danger-border)] shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <Navbar
        currentView={currentView}
        onNavigate={handleNavigate}
        currentUser={currentUser}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
        cart={cart}
        onOpenCart={() => setIsCartOpen(true)}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
        ordersCount={orders.length}
        quotesCount={savedQuotes.length}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentView === 'home' && (
          <HomeHero
            onGoToStore={() => setCurrentView('store')}
            onGoToFabrication={() => handleNavigate('configurator')}
          />
        )}

        {currentView === 'store' && (
          <StoreCatalog
            releases={releases}
            onAddToCart={handleAddToCart}
            onGoToFabrication={() => handleNavigate('configurator')}
          />
        )}

        {currentView === 'configurator' && (
          <CassetteConfigurator
            onOrderInitiated={handleOrderInitiated}
            onSaveQuote={handleSaveQuote}
            onOpenProofModal={() => setIsProofModalOpen(true)}
            pricingMatrix={pricingMatrix}
            currentUser={currentUser}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
            initialQuoteToEdit={quoteToEdit}
            c0Shells={c0Shells}
          />
        )}

        {currentView === 'dashboard' && (
          <ClientDashboard
            orders={orders}
            savedQuotes={savedQuotes}
            currentUser={currentUser}
            onUpdateUserProfile={handleUpdateUserProfile}
            onNewProject={() => {
              setQuoteToEdit(null);
              handleNavigate('configurator');
            }}
            onEditQuote={handleEditQuote}
            onUpdateQuotePricing={handleUpdateQuotePricing}
            onDeleteQuote={handleDeleteQuote}
            onConvertQuoteToOrder={handleConvertQuoteToOrder}
            onUpdateQuoteAsset={handleUpdateQuoteAsset}
            onUpdateOrderAsset={handleUpdateOrderAsset}
            onNotify={showToast}
            pricingMatrix={pricingMatrix}
            onOpenPaymentModal={(order) => {
              setPaymentModalState({
                isOpen: true,
                orderId: order.id,
                orderNumber: order.orderNumber,
                projectTitle: order.projectTitle,
                artistName: order.artistName,
                stage: 'BALANCE_50',
                amountClp: Math.round(order.quote.balanceDueAmountClp),
                customerEmail: order.customerEmail
              });
            }}
            onApproveProof={handleApproveOrderProof}
          />
        )}

        {currentView === 'admin-erp' && currentUser?.role === 'ADMIN' && (
          <FactoryKanban
            orders={orders}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onApprovePreflight={handleApprovePreflight}
            onRejectPreflight={handleRejectPreflight}
            onReplaceFileByAdmin={handleReplaceFileByAdmin}
            onSaveOrderStageAssignments={handleSaveOrderStageAssignments}
            onSaveOrderTaxDocuments={handleSaveOrderTaxDocuments}
            operators={operators}
            pricingMatrix={pricingMatrix}
            compensationConfig={compensationConfig}
            activeOperatorName={activeOperator.name}
            onOpenPaymentModal={(order) => {
              setPaymentModalState({
                isOpen: true,
                orderId: order.id,
                orderNumber: order.orderNumber,
                projectTitle: order.projectTitle,
                artistName: order.artistName,
                stage: 'BALANCE_50',
                amountClp: Math.round(order.quote.balanceDueAmountClp),
                customerEmail: order.customerEmail
              });
            }}
          />
        )}

        {currentView === 'admin-pricing' && currentUser?.role === 'ADMIN' && (
          <AdminPricingManager
            pricingMatrix={pricingMatrix}
            onUpdatePricingMatrix={handleUpdatePricingMatrix}
            releases={releases}
            onAddRelease={handleAddRelease}
            onUpdateReleaseStock={handleUpdateReleaseStock}
            onDeleteRelease={handleDeleteRelease}
            c0Shells={c0Shells}
            onSaveC0Shell={handleSaveC0Shell}
            onUpdateC0ShellStock={handleUpdateC0ShellStock}
            onUpdateC0ShellPhoto={handleUpdateC0ShellPhoto}
            onAddC0Shell={handleAddC0Shell}
            compensationConfig={compensationConfig}
            onUpdateCompensationConfig={handleUpdateCompensationConfig}
            operators={operators}
          />
        )}

        {currentView === 'admin-crm' && currentUser?.role === 'ADMIN' && (
          <AdminCRM
            users={users}
            savedQuotes={savedQuotes}
            orders={orders}
            operators={operators}
            activeOperator={activeOperator}
            onSwitchOperator={setActiveOperator}
            onSaveOperator={handleSaveOperator}
            onDeleteOperator={handleDeleteOperator}
            onToggleOperatorActive={handleToggleOperatorActive}
            onInspectQuote={handleEditQuote}
            onToggleUserRole={handleToggleUserRole}
            adminEmails={adminEmails}
            onAddAdminEmail={handleAddAdminEmail}
            onRemoveAdminEmail={handleRemoveAdminEmail}
            pricingMatrix={pricingMatrix}
            compensationConfig={compensationConfig}
          />
        )}
      </main>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        currentUser={currentUser}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onStartStoreCheckout={handleStartStoreCheckout}
      />

      {paymentModalState.isOpen && (
        <PaymentModal
          isOpen={paymentModalState.isOpen}
          onClose={() =>
            setPaymentModalState((prev) => ({ ...prev, isOpen: false, initialVoucher: null }))
          }
          orderNumber={paymentModalState.orderNumber}
          orderId={paymentModalState.orderId}
          projectTitle={paymentModalState.projectTitle}
          artistName={paymentModalState.artistName}
          stage={paymentModalState.stage}
          amountClp={paymentModalState.amountClp}
          customerEmail={paymentModalState.customerEmail}
          defaultRut={currentUser?.rut}
          storeCheckoutPayload={pendingStoreCheckout}
          initialVoucher={paymentModalState.initialVoucher}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      <ArtworkPreflightModal
        isOpen={isProofModalOpen}
        onClose={() => setIsProofModalOpen(false)}
        projectTitle="PROYECTO CRONO CASSETTE"
        artistName="SELLO INDEPENDIENTE"
        onApproveProof={(proof) => {
          showToast(
            `Prueba digital aprobada con firma ${proof.approvalHash?.substring(0, 14)}... Lista para taller.`
          );
          setIsProofModalOpen(false);
        }}
      />
    </div>
  );
}
