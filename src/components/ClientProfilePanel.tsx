import React, { useEffect, useState } from 'react';
import {
  Save,
  UserCheck,
  ReceiptText,
  Truck,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import type { TaxDocPreference, UserProfile } from '../types';
import { formatRutChileno, validateRutChileno } from '../services/transbankWebpay';
import { isProfileBillingComplete, normalizeUserProfilePatch } from '../lib/taxDocuments';

interface ClientProfilePanelProps {
  user: UserProfile;
  onSave: (patch: Partial<UserProfile>) => Promise<void> | void;
}

export const ClientProfilePanel: React.FC<ClientProfilePanelProps> = ({ user, onSave }) => {
  const [name, setName] = useState(user.name || '');
  const [companyOrLabel, setCompanyOrLabel] = useState(user.companyOrLabel || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [rut, setRut] = useState(user.rut || '');
  const [giro, setGiro] = useState(user.giro || '');
  const [addressLine1, setAddressLine1] = useState(user.addressLine1 || '');
  const [city, setCity] = useState(user.city || '');
  const [postalCode, setPostalCode] = useState(user.postalCode || '');
  const [taxDocPreference, setTaxDocPreference] = useState<TaxDocPreference>(
    user.taxDocPreference === 'FACTURA' ? 'FACTURA' : 'BOLETA'
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name || '');
    setCompanyOrLabel(user.companyOrLabel || '');
    setPhone(user.phone || '');
    setRut(user.rut || '');
    setGiro(user.giro || '');
    setAddressLine1(user.addressLine1 || '');
    setCity(user.city || '');
    setPostalCode(user.postalCode || '');
    setTaxDocPreference(user.taxDocPreference === 'FACTURA' ? 'FACTURA' : 'BOLETA');
  }, [user]);

  const complete = isProfileBillingComplete({
    name,
    phone,
    addressLine1,
    city,
    rut
  });

  const rutTrimmed = rut.trim();
  const rutIsValid = rutTrimmed.length === 0 ? null : validateRutChileno(rutTrimmed);

  const handleRutBlur = () => {
    if (rutTrimmed && validateRutChileno(rutTrimmed)) {
      setRut(formatRutChileno(rutTrimmed));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedAt(null);

    const { patch, error } = normalizeUserProfilePatch({
      name,
      companyOrLabel,
      phone,
      rut,
      giro,
      addressLine1,
      city,
      postalCode,
      taxDocPreference
    });

    if (error) {
      setErrorMsg(error);
      return;
    }

    setIsSaving(true);
    try {
      await onSave(patch);
      setSavedAt(new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="editorial-card p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            <UserCheck className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>Perfil de cliente</span>
          </div>
          <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
            Mis Datos de Despacho y Facturación
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Estos datos se cargan automáticamente en cada nueva cotización y se usan para emitir tu Boleta o Factura en el SII.
          </p>
        </div>

        <span
          className="editorial-tag px-3 py-1.5"
          style={
            complete
              ? {
                  backgroundColor: 'var(--status-ok-bg)',
                  borderColor: 'var(--status-ok-border)',
                  color: 'var(--status-ok-text)'
                }
              : {
                  backgroundColor: 'var(--status-warn-bg)',
                  borderColor: 'var(--status-warn-border)',
                  color: 'var(--status-warn-text)'
                }
          }
        >
          {complete ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Perfil listo para cotizar</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Faltan datos por completar</span>
            </>
          )}
        </span>
      </div>

      {/* Bloque 1: Identidad y documento tributario */}
      <div className="editorial-panel-firm p-5 space-y-4 text-xs">
        <div className="flex items-center gap-2 font-display font-bold text-sm text-[var(--text-primary)]">
          <ReceiptText className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>Identificación y Documento Tributario (SII)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              Correo de cuenta (Google)
            </span>
            <input
              type="email"
              value={user.email}
              disabled
              className="editorial-input w-full px-3 py-2 text-xs opacity-70 cursor-not-allowed"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              Nombre completo o Razón Social *
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Camila Silva / Sello Sur SpA"
              className="editorial-input w-full px-3 py-2 text-xs"
              maxLength={120}
              required
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              Sello, banda o empresa (opcional)
            </span>
            <input
              type="text"
              value={companyOrLabel}
              onChange={(e) => setCompanyOrLabel(e.target.value)}
              placeholder="Ej. Discos Austral"
              className="editorial-input w-full px-3 py-2 text-xs"
              maxLength={140}
            />
          </label>

          <div className="space-y-1">
            <span className="block font-semibold text-[var(--text-secondary)]">
              Documento preferido para tus pagos
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTaxDocPreference('BOLETA')}
                className={`px-3 py-2 rounded-[var(--radius-control)] border text-xs font-semibold cursor-pointer transition-colors ${
                  taxDocPreference === 'BOLETA'
                    ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-strong)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-color)] hover:bg-[var(--bg-surface-alt)]'
                }`}
              >
                Boleta (DTE 39)
              </button>
              <button
                type="button"
                onClick={() => setTaxDocPreference('FACTURA')}
                className={`px-3 py-2 rounded-[var(--radius-control)] border text-xs font-semibold cursor-pointer transition-colors ${
                  taxDocPreference === 'FACTURA'
                    ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-strong)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-color)] hover:bg-[var(--bg-surface-alt)]'
                }`}
              >
                Factura (DTE 33)
              </button>
            </div>
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-secondary)]">
                RUT {taxDocPreference === 'FACTURA' ? '*' : '(recomendado)'}
              </span>
              {rutIsValid === true && (
                <span className="font-mono text-[10px] font-bold text-[var(--status-ok-text)]">
                  RUT válido
                </span>
              )}
              {rutIsValid === false && (
                <span className="font-mono text-[10px] font-bold text-[var(--status-danger-text)]">
                  Revisar dígito verificador
                </span>
              )}
            </div>
            <input
              type="text"
              value={rut}
              onChange={(e) => setRut(e.target.value)}
              onBlur={handleRutBlur}
              placeholder="Ej. 76.543.210-K"
              className="editorial-input w-full px-3 py-2 text-xs font-mono"
              maxLength={30}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              Giro comercial {taxDocPreference === 'FACTURA' ? '*' : '(solo si pides Factura)'}
            </span>
            <input
              type="text"
              value={giro}
              onChange={(e) => setGiro(e.target.value)}
              placeholder="Ej. Producción musical y edición discográfica"
              className="editorial-input w-full px-3 py-2 text-xs"
              maxLength={140}
            />
          </label>
        </div>
      </div>

      {/* Bloque 2: Despacho */}
      <div className="editorial-panel-firm p-5 space-y-4 text-xs">
        <div className="flex items-center gap-2 font-display font-bold text-sm text-[var(--text-primary)]">
          <Truck className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>Dirección de Despacho en Chile</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              Teléfono de contacto (+56) *
            </span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ej. +56 9 1234 5678"
              className="editorial-input w-full px-3 py-2 text-xs"
              maxLength={40}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              Comuna / Ciudad *
            </span>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ej. Providencia, Santiago"
              className="editorial-input w-full px-3 py-2 text-xs"
              maxLength={80}
            />
          </label>

          <label className="block space-y-1 sm:col-span-2">
            <span className="font-semibold text-[var(--text-secondary)]">
              Calle, número y depto / oficina *
            </span>
            <input
              type="text"
              value={addressLine1}
              onChange={(e) => setAddressLine1(e.target.value)}
              placeholder="Ej. Av. Providencia 1240, Depto 402"
              className="editorial-input w-full px-3 py-2 text-xs"
              maxLength={200}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">
              Código postal (opcional)
            </span>
            <input
              type="text"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="Ej. 7500000"
              className="editorial-input w-full px-3 py-2 text-xs font-mono"
              maxLength={20}
            />
          </label>
        </div>
      </div>

      {errorMsg && (
        <div
          className="p-3 rounded-[var(--radius-control)] border text-xs font-semibold flex items-center gap-2"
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

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
        <div className="text-xs text-[var(--text-secondary)]">
          {savedAt ? (
            <span className="font-semibold text-[var(--status-ok-text)] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Datos guardados a las {savedAt}
            </span>
          ) : (
            <span>Tus datos se guardan de forma privada y solo los ve el equipo de taller.</span>
          )}
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="editorial-btn editorial-btn-primary px-5 py-2.5 text-xs"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Guardando...' : 'Guardar mis datos'}</span>
        </button>
      </div>
    </form>
  );
};
