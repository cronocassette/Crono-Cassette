import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  Auth,
  User as FirebaseUser
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  Firestore,
  Timestamp
} from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import firebaseOAuthConfig from '../firebase-applet-config.json';

export const BOOTSTRAP_ADMIN_EMAIL = 'cronocassette@gmail.com';

interface CronoFirebaseConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
  oAuthClientId?: string;
}

const DEFAULT_FIRESTORE_CONFIG: CronoFirebaseConfig = {
  projectId: 'crono-web-2423c',
  appId: '1:553726665445:web:27afbb2a89cb1313572a0c',
  apiKey: 'AIzaSyCN9-JwQXTWkRqJ3wdoB4IZNESWpuq6uKE',
  authDomain: 'crono-web-2423c.firebaseapp.com',
  firestoreDatabaseId: '(default)',
  storageBucket: 'crono-web-2423c.firebasestorage.app',
  messagingSenderId: '553726665445',
  measurementId: 'G-R2RWBK47DZ'
};

const rawConfig = firebaseOAuthConfig as Partial<CronoFirebaseConfig>;
const primaryFirebaseConfig: CronoFirebaseConfig =
  rawConfig.firestoreDatabaseId && rawConfig.projectId && rawConfig.apiKey
    ? (rawConfig as CronoFirebaseConfig)
    : DEFAULT_FIRESTORE_CONFIG;

export interface CronoDebugLogEntry {
  prefix: 'CRONO_DEBUG';
  timestamp: string;
  context: string;
  projectId?: string;
  databaseId?: string;
  authDomain?: string;
  code?: string;
  errorName?: string;
  errorMessage?: string;
  details?: Record<string, unknown>;
}

/**
 * Registra errores y diagnósticos de inicialización o conexión de Firebase
 * en la consola del navegador con el prefijo 'CRONO_DEBUG'.
 */
export function logCronoDebug(
  context: string,
  error?: unknown,
  details?: Record<string, unknown>
): CronoDebugLogEntry {
  const errObj = error as { name?: string; message?: string; code?: string } | undefined;
  const entry: CronoDebugLogEntry = {
    prefix: 'CRONO_DEBUG',
    timestamp: new Date().toISOString(),
    context,
    projectId: primaryFirebaseConfig.projectId,
    databaseId: primaryFirebaseConfig.firestoreDatabaseId,
    authDomain: primaryFirebaseConfig.authDomain,
    ...(errObj?.code ? { code: errObj.code } : {}),
    ...(error instanceof Error
      ? { errorName: error.name, errorMessage: error.message }
      : error !== undefined
        ? { errorMessage: String(error) }
        : {}),
    ...(details ? { details } : {})
  };

  if (error !== undefined) {
    console.error('CRONO_DEBUG', context, entry, error);
  } else {
    console.info('CRONO_DEBUG', context, entry);
  }

  return entry;
}

let app!: FirebaseApp;
let db!: Firestore;
let auth!: Auth;
let storage!: FirebaseStorage;
let googleProvider!: GoogleAuthProvider;

let driveApp!: FirebaseApp;
let driveAuth!: Auth;
let driveProvider!: GoogleAuthProvider;

try {
  if (!primaryFirebaseConfig.apiKey || !primaryFirebaseConfig.projectId || !primaryFirebaseConfig.firestoreDatabaseId) {
    throw new Error('Configuración incompleta de Firebase / Firestore');
  }

  app = getApps().some((a) => a.name === '[DEFAULT]') ? getApp() : initializeApp(primaryFirebaseConfig);
  db =
    primaryFirebaseConfig.firestoreDatabaseId && primaryFirebaseConfig.firestoreDatabaseId !== '(default)'
      ? getFirestore(app, primaryFirebaseConfig.firestoreDatabaseId)
      : getFirestore(app);
  auth = getAuth(app);
  storage = getStorage(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({
    prompt: 'select_account'
  });

  // App dedicada para OAuth de Google Drive (drive.file) configurada en firebase-applet-config.json
  const existingDriveApp = getApps().find((a) => a.name === 'crono-drive-oauth');
  driveApp = existingDriveApp || initializeApp(firebaseOAuthConfig, 'crono-drive-oauth');
  driveAuth = getAuth(driveApp);
  driveProvider = new GoogleAuthProvider();
  driveProvider.addScope('https://www.googleapis.com/auth/drive.file');
  driveProvider.setCustomParameters({
    prompt: 'select_account'
  });
} catch (error) {
  logCronoDebug('Error al inicializar Firebase (App / Firestore / Auth)', error, {
    hasApiKey: Boolean(primaryFirebaseConfig.apiKey),
    hasAuthDomain: Boolean(primaryFirebaseConfig.authDomain),
    hasProjectId: Boolean(primaryFirebaseConfig.projectId),
    hasDatabaseId: Boolean(primaryFirebaseConfig.firestoreDatabaseId)
  });
  throw error;
}

export { app, db, auth, storage, googleProvider, driveAuth };

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  const serialized = JSON.stringify(errInfo);
  logCronoDebug(`Error de operación Firestore (${operationType}) en "${path || 'desconocido'}"`, error, {
    operationType,
    path,
    userId: auth.currentUser?.uid || null
  });
  console.error('Error de Firestore:', serialized);
  throw new Error(serialized);
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const message = error instanceof Error ? error.message : String(error);
    const isExpectedPermissionDenial =
      code === 'permission-denied' || message.includes('Missing or insufficient permissions');

    if (message.includes('the client is offline') || code === 'unavailable') {
      logCronoDebug(
        'Fallo de conexión inicial con Firestore (cliente sin conexión o configuración inválida)',
        error,
        { code: code || 'offline' }
      );
    } else if (!isExpectedPermissionDenial) {
      logCronoDebug('Error inesperado al validar la conexión inicial con Firestore', error, {
        code: code || 'unknown'
      });
    }
  }
}
void testConnection();

export function toIsoDate(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function stripUndefined<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (typeof input === 'object' && !(input instanceof Date) && !(input instanceof Timestamp)) {
    const proto = Object.getPrototypeOf(input);
    if (proto !== Object.prototype && proto !== null) {
      // Conservar sentinelas de Firestore (como FieldValue / serverTimestamp) intactos
      return input;
    }
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      if (val !== undefined) {
        result[key] = stripUndefined(val);
      }
    }
    return result as T;
  }
  return input;
}

let cachedDriveAccessToken: string | null = null;
let driveTokenExpiresAt = 0;

export function getDriveAccessToken(): string | null {
  if (!cachedDriveAccessToken || Date.now() >= driveTokenExpiresAt) {
    return null;
  }
  return cachedDriveAccessToken;
}

export function clearDriveAccessToken(): void {
  cachedDriveAccessToken = null;
  driveTokenExpiresAt = 0;
}

function storeDriveCredentialFromResult(credentialResult: unknown): string | null {
  const credential = GoogleAuthProvider.credentialFromResult(
    credentialResult as Parameters<typeof GoogleAuthProvider.credentialFromResult>[0]
  );
  if (credential?.accessToken) {
    cachedDriveAccessToken = credential.accessToken;
    driveTokenExpiresAt = Date.now() + 50 * 60 * 1000;
    return credential.accessToken;
  }
  return null;
}

export async function signInWithGoogle(): Promise<FirebaseUser> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    return credential.user;
  } catch (error) {
    logCronoDebug('Error al iniciar sesión con Google Auth', error, {
      origin: typeof window !== 'undefined' ? window.location.origin : undefined
    });
    throw error;
  }
}

export async function ensureDriveAccessToken(): Promise<string> {
  const existing = getDriveAccessToken();
  if (existing) {
    return existing;
  }

  try {
    const result = await signInWithPopup(driveAuth, driveProvider);
    const token = storeDriveCredentialFromResult(result);
    if (!token) {
      throw new Error('Google no entregó permiso de acceso a Google Drive.');
    }
    return token;
  } catch (error) {
    logCronoDebug('Error al autorizar Google Drive', error, {
      origin: typeof window !== 'undefined' ? window.location.origin : undefined
    });
    throw error;
  }
}

export async function signOutFirebase(): Promise<void> {
  try {
    clearDriveAccessToken();
    await Promise.all([signOut(auth), signOut(driveAuth).catch(() => undefined)]);
  } catch (error) {
    logCronoDebug('Error al cerrar sesión en Firebase Auth', error);
    throw error;
  }
}
