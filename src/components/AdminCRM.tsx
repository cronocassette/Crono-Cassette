import React, { useState } from 'react';
import {
  Users,
  Search,
  Filter,
  Mail,
  UserCheck,
  KeyRound,
  UserPlus,
  Trash2,
  Lock,
  Download,
  BarChart3,
  Pencil,
  Check,
  X,
  UserCog,
  Wallet
} from 'lucide-react';
import {
  UserProfile,
  SavedQuote,
  CassetteOrder,
  FactoryOperator,
  OrderStatus,
  IndexedPricingMatrix,
  CompensationConfig
} from '../types';
import { downloadOrdersCsv, formatOrderStatusLabel } from '../lib/csvExport';
import { DEFAULT_INDEXED_PRICING } from '../lib/pricingEngine';
import { DEFAULT_COMPENSATION_CONFIG } from '../lib/compensationEngine';
import { ProductionInsightsPanel } from './ProductionInsightsPanel';
import { AdminMonthlyPayoutPanel } from './AdminMonthlyPayoutPanel';

const STATION_LABELS: Record<FactoryOperator['station'], string> = {
  MASTERING: 'Mastering y Corte Cinta',
  PREFLIGHT_QC: 'Preflight / Control de Calidad (QC)',
  DUPLICATION: 'Duplicación y Ensamble',
  PRINT_SHOP: 'Supervisión de Imprenta',
  DISPATCH: 'Sellado y Despacho',
  ADMIN_GENERAL: 'Administración General'
};

interface AdminCRMProps {
  users: UserProfile[];
  savedQuotes: SavedQuote[];
  orders: CassetteOrder[];
  operators: FactoryOperator[];
  activeOperator: FactoryOperator;
  onSwitchOperator: (op: FactoryOperator) => void;
  onSaveOperator: (op: FactoryOperator) => void | Promise<void>;
  onDeleteOperator: (operatorId: string) => void | Promise<void>;
  onToggleOperatorActive: (operatorId: string, active: boolean) => void | Promise<void>;
  onInspectQuote: (quote: SavedQuote) => void;
  onToggleUserRole: (userId: string, newRole: 'ADMIN' | 'CLIENT') => void;
  adminEmails: string[];
  onAddAdminEmail: (email: string) => void;
  onRemoveAdminEmail: (email: string) => void;
  pricingMatrix?: IndexedPricingMatrix;
  compensationConfig?: CompensationConfig;
}

export const AdminCRM: React.FC<AdminCRMProps> = ({
  users,
  savedQuotes,
  orders,
  operators,
  activeOperator,
  onSwitchOperator,
  onSaveOperator,
  onDeleteOperator,
  onToggleOperatorActive,
  onInspectQuote,
  onToggleUserRole,
  adminEmails,
  onAddAdminEmail,
  onRemoveAdminEmail,
  pricingMatrix = DEFAULT_INDEXED_PRICING,
  compensationConfig = DEFAULT_COMPENSATION_CONFIG
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [crmViewTab, setCrmViewTab] = useState<'users' | 'quotes' | 'orders' | 'insights' | 'team' | 'payouts' | 'roles'>('users');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [newAdminEmailInput, setNewAdminEmailInput] = useState('');

  // Estado del formulario de Nómina / Equipo
  const [editingOpId, setEditingOpId] = useState<string | null>(null);
  const [opName, setOpName] = useState('');
  const [opRoleTitle, setOpRoleTitle] = useState('');
  const [opStation, setOpStation] = useState<FactoryOperator['station']>('DUPLICATION');
  const [opEmail, setOpEmail] = useState('');
  const [opActive, setOpActive] = useState(true);
  const [confirmDeleteOpId, setConfirmDeleteOpId] = useState<string | null>(null);

  const activeOperators = operators.filter((op) => op.active !== false);
  const dropdownOperators = activeOperators.length > 0 ? activeOperators : operators;

  const resetOperatorForm = () => {
    setEditingOpId(null);
    setOpName('');
    setOpRoleTitle('');
    setOpStation('DUPLICATION');
    setOpEmail('');
    setOpActive(true);
  };

  const handleStartEditOperator = (op: FactoryOperator) => {
    setEditingOpId(op.id);
    setOpName(op.name);
    setOpRoleTitle(op.roleTitle);
    setOpStation(op.station);
    setOpEmail(op.email || '');
    setOpActive(op.active !== false);
    setConfirmDeleteOpId(null);
  };

  const handleSubmitOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = opName.trim();
    const cleanRole = opRoleTitle.trim();
    if (!cleanName || !cleanRole) return;

    const payload: FactoryOperator = {
      id: editingOpId || `op-${Date.now()}`,
      name: cleanName,
      roleTitle: cleanRole,
      station: opStation,
      email: opEmail.trim().toLowerCase(),
      active: opActive
    };

    await onSaveOperator(payload);
    resetOperatorForm();
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.companyOrLabel && u.companyOrLabel.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const filteredQuotes = savedQuotes.filter(
    (q) =>
      q.quoteSerial.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.projectTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.artistName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'ALL' && o.status !== orderStatusFilter) return false;
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      o.orderNumber.toLowerCase().includes(term) ||
      (o.quoteSerial && o.quoteSerial.toLowerCase().includes(term)) ||
      o.customerName.toLowerCase().includes(term) ||
      o.customerEmail.toLowerCase().includes(term) ||
      o.projectTitle.toLowerCase().includes(term) ||
      o.artistName.toLowerCase().includes(term) ||
      o.catalogNumber.toLowerCase().includes(term) ||
      o.shellColorName.toLowerCase().includes(term)
    );
  });

  const totalQuotesValueClp = savedQuotes.reduce((sum, q) => sum + (q.quote?.totalAmountClp || 0), 0);
  const totalOrdersValueClp = orders.reduce((sum, o) => sum + (o.quote?.totalAmountClp || 0), 0);

  const handleAddEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminEmailInput.trim() && newAdminEmailInput.includes('@')) {
      onAddAdminEmail(newAdminEmailInput.trim().toLowerCase());
      setNewAdminEmailInput('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header del CRM y Selector de Operador de Planta */}
      <div className="editorial-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[var(--radius-control)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h2 className="type-h2 font-bold text-[var(--text-primary)]">
              CRM de Clientes y Gestión de Roles
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Base de datos comercial, permisos de administrador y seguimiento de cotizaciones
            </p>
          </div>
        </div>

        {/* Selector de Operador Activo de Fábrica */}
        <div className="editorial-panel-firm flex items-center gap-2.5 px-3.5 py-2 text-xs">
          <UserCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--status-ok-border)' }} />
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wide text-[var(--text-muted)] block">
              Operador en turno
            </span>
            <select
              value={dropdownOperators.some((op) => op.id === activeOperator.id) ? activeOperator.id : dropdownOperators[0]?.id || ''}
              onChange={(e) => {
                const found = operators.find((op) => op.id === e.target.value);
                if (found) onSwitchOperator(found);
              }}
              className="bg-transparent text-[var(--text-primary)] font-semibold focus:outline-none cursor-pointer max-w-[300px] sm:max-w-[360px]"
            >
              {dropdownOperators.map((op) => (
                <option key={op.id} value={op.id} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                  {op.name} — {op.roleTitle}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setCrmViewTab('team')}
            title="Editar nómina de operadores"
            aria-label="Editar nómina de operadores"
            className="editorial-btn editorial-btn-ghost px-2 py-1.5 text-[11px] shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Editar</span>
          </button>
        </div>
      </div>

      {/* Métricas Comerciales */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="editorial-card-sm p-4">
          <span className="font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)] block">
            Clientes registrados
          </span>
          <span className="font-display text-2xl font-extrabold tabular-nums text-[var(--text-primary)] mt-1 block">
            {users.length}
          </span>
          <span className="text-[11px] text-[var(--text-secondary)] mt-0.5 block">Sellos y artistas</span>
        </div>

        <div className="editorial-card-sm p-4">
          <span className="font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)] block">
            Cotizaciones en curso
          </span>
          <span className="font-display text-2xl font-extrabold tabular-nums text-[var(--text-primary)] mt-1 block">
            {savedQuotes.length}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)] mt-0.5 block">
            ${totalQuotesValueClp.toLocaleString('es-CL')} CLP
          </span>
        </div>

        <div className="editorial-card-sm p-4">
          <span className="font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)] block">
            Órdenes de planta
          </span>
          <span className="font-display text-2xl font-extrabold tabular-nums text-[var(--text-primary)] mt-1 block">
            {orders.length}
          </span>
          <span className="text-[11px] text-[var(--text-secondary)] mt-0.5 block">Fabricación activa</span>
        </div>

        <div className="editorial-card-sm p-4">
          <span className="font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)] block">
            Facturación órdenes
          </span>
          <span
            className="font-display text-2xl font-extrabold tabular-nums mt-1 block"
            style={{ color: 'var(--status-ok-text)' }}
          >
            ${totalOrdersValueClp.toLocaleString('es-CL')}
          </span>
          <span className="text-[11px] text-[var(--text-secondary)] mt-0.5 block">Pesos chilenos (CLP)</span>
        </div>
      </div>

      {/* Subnavegación del CRM */}
      <div className="editorial-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
          <div className="flex flex-wrap gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setCrmViewTab('users')}
              className={`editorial-btn px-3.5 py-2 text-xs ${
                crmViewTab === 'users' ? 'editorial-btn-ink' : 'editorial-btn-ghost'
              }`}
            >
              Base de Clientes ({users.length})
            </button>

            <button
              type="button"
              onClick={() => setCrmViewTab('quotes')}
              className={`editorial-btn px-3.5 py-2 text-xs ${
                crmViewTab === 'quotes' ? 'editorial-btn-ink' : 'editorial-btn-ghost'
              }`}
            >
              Cotizaciones ({savedQuotes.length})
            </button>

            <button
              type="button"
              onClick={() => setCrmViewTab('orders')}
              className={`editorial-btn px-3.5 py-2 text-xs ${
                crmViewTab === 'orders' ? 'editorial-btn-ink' : 'editorial-btn-ghost'
              }`}
            >
              Órdenes de Planta ({orders.length})
            </button>

            <button
              type="button"
              onClick={() => setCrmViewTab('insights')}
              className={`editorial-btn px-3.5 py-2 text-xs ${
                crmViewTab === 'insights' ? 'editorial-btn-ink' : 'editorial-btn-ghost'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Insights</span>
            </button>

            <button
              type="button"
              onClick={() => setCrmViewTab('team')}
              className={`editorial-btn px-3.5 py-2 text-xs ${
                crmViewTab === 'team' ? 'editorial-btn-ink' : 'editorial-btn-ghost'
              }`}
            >
              <UserCog className="w-3.5 h-3.5" />
              <span>Nómina / Equipo ({operators.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setCrmViewTab('payouts')}
              className={`editorial-btn px-3.5 py-2 text-xs ${
                crmViewTab === 'payouts' ? 'editorial-btn-ink' : 'editorial-btn-ghost'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Liquidación Mensual</span>
            </button>

            <button
              type="button"
              onClick={() => setCrmViewTab('roles')}
              className={`editorial-btn px-3.5 py-2 text-xs ${
                crmViewTab === 'roles' ? 'editorial-btn-ink' : 'editorial-btn-ghost'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Roles Admin ({adminEmails.length})</span>
            </button>
          </div>

          {/* Barra de Búsqueda, Filtro y Exportación CSV */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {crmViewTab === 'orders' && (
              <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] px-3 py-1.5 text-xs">
                <Filter className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as 'ALL' | OrderStatus)}
                  className="bg-transparent text-[var(--text-primary)] font-medium focus:outline-none cursor-pointer"
                >
                  <option value="ALL" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">Todas las Etapas</option>
                  <option value="ORDER_PLACED_DEPOSIT_OK" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">01 · En Cola / Anticipo OK</option>
                  <option value="PREFLIGHT_QC" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">02 · Preflight QC</option>
                  <option value="PROOF_SENT_TO_CLIENT" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">03 · Prueba Digital Enviada</option>
                  <option value="MASTERING_AND_TAPE_CUT" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">04 · Mastering y Corte</option>
                  <option value="DUPLICATION_IN_PROGRESS" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">05 · Duplicación</option>
                  <option value="PRINT_SHOP" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">06 · Imprenta</option>
                  <option value="ASSEMBLY_AND_PACKAGING" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">07 · Ensamble y Sellado</option>
                  <option value="QA_PASSED_AWAITING_BALANCE" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">08 · Saldo 50% Pendiente</option>
                  <option value="BALANCE_SETTLED" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">09 · 100% Pagado</option>
                  <option value="DISPATCHED" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">10 · Despachado</option>
                </select>
              </div>
            )}

            {crmViewTab !== 'roles' && crmViewTab !== 'team' && crmViewTab !== 'payouts' && (
              <div className="flex items-center gap-2 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] px-3 py-1.5 text-xs w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar cliente, orden, sello..."
                  className="bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none w-full"
                />
              </div>
            )}

            {crmViewTab !== 'payouts' && (
              <button
                type="button"
                disabled={filteredOrders.length === 0}
                onClick={() => downloadOrdersCsv(filteredOrders, 'crono-crm-ordenes')}
                className="editorial-btn editorial-btn-primary px-3.5 py-2 text-xs whitespace-nowrap"
                title="Exportar órdenes filtradas a CSV para control de inventario y finanzas"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar CSV ({filteredOrders.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Vista 1: Base de Datos de Clientes */}
        {crmViewTab === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-color)] font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="py-2.5 px-3 font-semibold">Cliente / Sello</th>
                  <th className="py-2.5 px-3 font-semibold">Email de contacto</th>
                  <th className="py-2.5 px-3 font-semibold">Rol</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Cotizaciones</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Órdenes</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredUsers.map((u) => {
                  const userQuotes = savedQuotes.filter((q) => q.userId === u.id);
                  const userOrders = orders.filter((o) => o.userId === u.id);
                  const isAdmin = u.role === 'ADMIN';

                  return (
                    <tr key={u.id} className="hover:bg-[var(--bg-surface-alt)] transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-bold text-[var(--text-primary)]">{u.name}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">{u.companyOrLabel || 'Artista Independiente'}</div>
                        {u.phone && <div className="text-[10px] font-mono text-[var(--text-muted)]">Tel: {u.phone}</div>}
                      </td>
                      <td className="py-3 px-3 font-mono text-[var(--text-secondary)]">{u.email}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`editorial-tag ${
                            isAdmin
                              ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-strong)]'
                              : 'bg-[var(--bg-surface-alt)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {isAdmin ? 'Administrador' : 'Cliente'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-mono tabular-nums font-bold text-[var(--text-primary)]">
                        {userQuotes.length}
                      </td>
                      <td
                        className="py-3 px-3 text-center font-mono tabular-nums font-bold"
                        style={{ color: 'var(--status-ok-text)' }}
                      >
                        {userOrders.length}
                      </td>
                      <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleUserRole(u.id, isAdmin ? 'CLIENT' : 'ADMIN')}
                          className={`editorial-btn px-2.5 py-1 text-[11px] ${
                            isAdmin ? 'editorial-btn-ghost' : 'editorial-btn-primary'
                          }`}
                        >
                          {isAdmin ? 'Degradar a Cliente' : 'Dar Acceso Admin'}
                        </button>

                        <a
                          href={`mailto:${u.email}?subject=Crono%20Cassette%20-%20Seguimiento%20de%20Cotización`}
                          className="editorial-btn editorial-btn-ghost px-2.5 py-1 text-[11px]"
                        >
                          <Mail className="w-3 h-3" />
                          <span>Contactar</span>
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Vista 2: Bandeja de Cotizaciones */}
        {crmViewTab === 'quotes' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-color)] font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="py-2.5 px-3 font-semibold">Serial / Fecha</th>
                  <th className="py-2.5 px-3 font-semibold">Cliente y Proyecto</th>
                  <th className="py-2.5 px-3 font-semibold">Tirada</th>
                  <th className="py-2.5 px-3 font-semibold">Archivos</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Presupuesto</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredQuotes.map((q) => {
                  const hasAudio = !!(q.audioSideA || q.assets?.audioMasterSideA);
                  const hasArt = !!(q.assets?.jCardFrontCover || q.assets?.jCardArtwork);

                  return (
                    <tr key={q.id} className="hover:bg-[var(--bg-surface-alt)] transition-colors">
                      <td className="py-3 px-3 font-mono">
                        <div className="font-bold text-[var(--text-primary)]">{q.quoteSerial}</div>
                        <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {new Date(q.createdAt).toLocaleDateString('es-CL')}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[var(--text-primary)]">
                          {q.artistName} — {q.projectTitle}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {q.customerName} ({q.customerEmail}) · Cat: {q.catalogNumber}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums">
                        <span className="font-bold text-[var(--text-primary)]">{q.config.quantity} uds</span>
                        <span className="text-[11px] text-[var(--text-secondary)] block">C-{q.quote.bracketedCLength}</span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px]">
                        <div className="flex items-center gap-2">
                          <span
                            className="font-semibold"
                            style={{ color: hasAudio ? 'var(--status-ok-text)' : 'var(--text-muted)' }}
                          >
                            Audio {hasAudio ? '✓' : '·'}
                          </span>
                          <span className="text-[var(--text-muted)]">/</span>
                          <span
                            className="font-semibold"
                            style={{ color: hasArt ? 'var(--status-ok-text)' : 'var(--text-muted)' }}
                          >
                            Arte {hasArt ? '✓' : '·'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <div className="font-bold text-[var(--text-primary)]">
                          ${q.quote.totalAmountClp.toLocaleString('es-CL')} CLP
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          Anticipo: ${q.quote.depositAmountClp.toLocaleString('es-CL')}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectQuote(q)}
                          className="editorial-btn editorial-btn-primary px-3 py-1.5 text-[11px]"
                        >
                          Ver en cotizador
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Vista 2B: Órdenes de Planta */}
        {crmViewTab === 'orders' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-color)] font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="py-2.5 px-3 font-semibold">Orden / Fecha</th>
                  <th className="py-2.5 px-3 font-semibold">Cliente y Proyecto</th>
                  <th className="py-2.5 px-3 font-semibold">Inventario físico</th>
                  <th className="py-2.5 px-3 font-semibold">Etapa planta</th>
                  <th className="py-2.5 px-3 font-semibold">Pagos 50/50</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Total CLP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[var(--text-muted)]">
                      No hay órdenes que coincidan con el filtro aplicado.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-[var(--bg-surface-alt)] transition-colors">
                      <td className="py-3 px-3 font-mono">
                        <div className="font-bold text-[var(--text-primary)]">{o.orderNumber}</div>
                        <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {new Date(o.createdAt).toLocaleDateString('es-CL')}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[var(--text-primary)]">
                          {o.artistName} — {o.projectTitle}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {o.customerName} ({o.customerEmail}) · Cat: {o.catalogNumber}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums">
                        <span className="font-bold text-[var(--text-primary)]">{o.config.quantity} uds</span>
                        <span className="text-[11px] text-[var(--text-secondary)] block font-sans">
                          C-{o.quote.bracketedCLength} · {o.shellColorName}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="editorial-tag bg-[var(--bg-surface-alt)] text-[var(--text-primary)]">
                          {formatOrderStatusLabel(o.status)}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px]">
                        <div>
                          Anticipo:{' '}
                          <span
                            className="font-bold"
                            style={{ color: o.depositPaid ? 'var(--status-ok-text)' : 'var(--status-warn-text)' }}
                          >
                            {o.depositPaid ? 'Pagado' : 'Pendiente'}
                          </span>
                        </div>
                        <div>
                          Saldo:{' '}
                          <span
                            className="font-bold"
                            style={{ color: o.balancePaid ? 'var(--status-ok-text)' : 'var(--status-warn-text)' }}
                          >
                            {o.balancePaid ? 'Pagado' : 'Pendiente'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <div className="font-bold" style={{ color: 'var(--status-ok-text)' }}>
                          ${(o.quote?.totalAmountClp || 0).toLocaleString('es-CL')} CLP
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Utilidad: ${(o.quote?.costStructure?.utilityAmountClp || 0).toLocaleString('es-CL')}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Vista 2C: Insights de Producción */}
        {crmViewTab === 'insights' && (
          <ProductionInsightsPanel orders={filteredOrders} />
        )}

        {/* Vista 2D: Nómina Editable de Operadores / Equipo de Planta */}
        {crmViewTab === 'team' && (
          <div className="space-y-5">
            <div className="editorial-panel-firm p-4 space-y-1">
              <div className="flex items-center gap-2">
                <UserCog className="w-4 h-4 text-[var(--text-primary)]" />
                <h3 className="font-display font-bold text-sm text-[var(--text-primary)]">
                  Nómina de Empleados y Operadores de Planta
                </h3>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Administra los nombres reales de tu equipo. Esta lista alimenta automáticamente el selector <strong>“Operador en turno”</strong> y se usará para asignar tareas y liquidaciones por etapa.
              </p>
            </div>

            <form onSubmit={handleSubmitOperator} className="editorial-card-sm p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                <span className="font-mono font-bold uppercase tracking-wide text-[11px] text-[var(--text-primary)]">
                  {editingOpId ? 'Editar integrante de la nómina' : 'Agregar nuevo integrante'}
                </span>
                {editingOpId && (
                  <button
                    type="button"
                    onClick={resetOperatorForm}
                    className="editorial-btn editorial-btn-ghost px-2.5 py-1 text-[11px]"
                  >
                    <X className="w-3 h-3" />
                    <span>Cancelar edición</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Nombre completo *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    placeholder="Ej. Juan Pérez"
                    value={opName}
                    onChange={(e) => setOpName(e.target.value)}
                    className="editorial-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Cargo / Especialidad *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    placeholder="Ej. Duplicación & Sellado"
                    value={opRoleTitle}
                    onChange={(e) => setOpRoleTitle(e.target.value)}
                    className="editorial-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Estación principal
                  </label>
                  <select
                    value={opStation}
                    onChange={(e) => setOpStation(e.target.value as FactoryOperator['station'])}
                    className="editorial-input w-full px-3 py-2 text-xs"
                  >
                    {Object.entries(STATION_LABELS).map(([key, label]) => (
                      <option key={key} value={key} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Correo (opcional)
                  </label>
                  <input
                    type="email"
                    maxLength={160}
                    placeholder="persona@cronocassette.cl"
                    value={opEmail}
                    onChange={(e) => setOpEmail(e.target.value)}
                    className="editorial-input w-full px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={opActive}
                    onChange={(e) => setOpActive(e.target.checked)}
                    className="accent-[var(--accent-primary)]"
                  />
                  <span>Activo en turnos y asignaciones</span>
                </label>

                <button
                  type="submit"
                  className="editorial-btn editorial-btn-primary px-4 py-2 text-xs"
                >
                  {editingOpId ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                  <span>{editingOpId ? 'Guardar cambios' : 'Agregar a la nómina'}</span>
                </button>
              </div>
            </form>

            <div className="overflow-x-auto editorial-card-sm">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-surface-alt)] border-b border-[var(--border-color)] font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="py-2.5 px-3 font-semibold">Nombre / Cargo</th>
                    <th className="py-2.5 px-3 font-semibold">Estación</th>
                    <th className="py-2.5 px-3 font-semibold">Correo</th>
                    <th className="py-2.5 px-3 font-semibold">Estado</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {operators.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-[var(--text-muted)]">
                        No hay operadores cargados. Agrega el primero arriba.
                      </td>
                    </tr>
                  ) : (
                    operators.map((op) => {
                      const isActive = op.active !== false;
                      const isConfirmingDelete = confirmDeleteOpId === op.id;

                      return (
                        <tr
                          key={op.id}
                          className={`hover:bg-[var(--bg-surface-alt)] transition-colors ${!isActive ? 'opacity-65' : ''}`}
                        >
                          <td className="py-3 px-3">
                            <div className="font-bold text-[var(--text-primary)]">{op.name}</div>
                            <div className="text-[11px] text-[var(--text-secondary)]">{op.roleTitle}</div>
                          </td>
                          <td className="py-3 px-3">
                            <span className="editorial-tag bg-[var(--bg-surface-alt)] text-[var(--text-primary)]">
                              {STATION_LABELS[op.station] || op.station}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-[var(--text-secondary)]">
                            {op.email || '—'}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className="editorial-tag font-semibold"
                              style={
                                isActive
                                  ? {
                                      backgroundColor: 'var(--status-ok-bg)',
                                      borderColor: 'var(--status-ok-border)',
                                      color: 'var(--status-ok-text)'
                                    }
                                  : {
                                      backgroundColor: 'var(--bg-surface-alt)',
                                      color: 'var(--text-muted)'
                                    }
                              }
                            >
                              {isActive ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleStartEditOperator(op)}
                                className="editorial-btn editorial-btn-ghost px-2.5 py-1 text-[11px]"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Editar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onToggleOperatorActive(op.id, !isActive)}
                                className="editorial-btn editorial-btn-ghost px-2.5 py-1 text-[11px]"
                              >
                                <span>{isActive ? 'Desactivar' : 'Activar'}</span>
                              </button>
                              {isConfirmingDelete ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onDeleteOperator(op.id);
                                      setConfirmDeleteOpId(null);
                                      if (editingOpId === op.id) resetOperatorForm();
                                    }}
                                    className="editorial-btn px-2.5 py-1 text-[11px]"
                                    style={{
                                      backgroundColor: 'var(--status-danger-bg)',
                                      borderColor: 'var(--status-danger-border)',
                                      color: 'var(--status-danger-text)'
                                    }}
                                  >
                                    <span>Confirmar</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteOpId(null)}
                                    className="editorial-btn editorial-btn-ghost px-2 py-1 text-[11px]"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={operators.length <= 1}
                                  onClick={() => setConfirmDeleteOpId(op.id)}
                                  title={operators.length <= 1 ? 'Debe quedar al menos 1 operador en la nómina' : 'Eliminar integrante'}
                                  className="editorial-btn px-2.5 py-1 text-[11px] disabled:opacity-40"
                                  style={{
                                    backgroundColor: 'var(--status-danger-bg)',
                                    borderColor: 'var(--status-danger-border)',
                                    color: 'var(--status-danger-text)'
                                  }}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Vista: Liquidación Mensual de Operadores y Socios */}
        {crmViewTab === 'payouts' && (
          <AdminMonthlyPayoutPanel
            orders={orders}
            pricingMatrix={pricingMatrix}
            compensationConfig={compensationConfig}
            operators={operators}
          />
        )}

        {/* Vista 3: Roles Administrativos */}
        {crmViewTab === 'roles' && (
          <div className="space-y-5">
            <div
              className="p-4 rounded-[var(--radius-control)] border space-y-1.5"
              style={{
                backgroundColor: 'var(--status-warn-bg)',
                borderColor: 'var(--status-warn-border)',
                color: 'var(--status-warn-text)'
              }}
            >
              <div className="flex items-center gap-2 font-bold">
                <Lock className="w-4 h-4" />
                <h3 className="font-display font-bold text-sm">
                  Gestión de privilegios de administrador
                </h3>
              </div>
              <p className="text-xs opacity-90">
                Los correos registrados aquí tienen acceso exclusivo a la consola del operador: ERP Kanban, edición de matriz de costos, stock C-0 y base comercial.
              </p>
            </div>

            <form onSubmit={handleAddEmailSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                required
                placeholder="operador@gmail.com o correo@cronocassette.cl"
                value={newAdminEmailInput}
                onChange={(e) => setNewAdminEmailInput(e.target.value)}
                className="editorial-input flex-1 px-3.5 py-2.5 font-mono text-xs"
              />
              <button
                type="submit"
                className="editorial-btn editorial-btn-primary px-4 py-2.5 text-xs"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Autorizar como administrador</span>
              </button>
            </form>

            <div className="editorial-card-sm overflow-hidden">
              <div className="bg-[var(--bg-surface-alt)] px-4 py-2.5 border-b border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] flex justify-between">
                <span>Correos con acceso autorizado</span>
                <span className="font-mono tabular-nums">Total: {adminEmails.length}</span>
              </div>
              <div className="divide-y divide-[var(--border-subtle)] font-mono text-xs">
                {adminEmails.map((email) => {
                  const isOwner = email === 'cronocassette@gmail.com';
                  return (
                    <div key={email} className="px-4 py-3 flex items-center justify-between hover:bg-[var(--bg-surface-alt)]">
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-[var(--text-primary)]">{email}</span>
                        {isOwner && (
                          <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)]">
                            Propietario fábrica
                          </span>
                        )}
                      </div>

                      {!isOwner && (
                        <button
                          type="button"
                          onClick={() => onRemoveAdminEmail(email)}
                          className="editorial-btn px-2.5 py-1 text-[11px]"
                          style={{
                            backgroundColor: 'var(--status-danger-bg)',
                            borderColor: 'var(--status-danger-border)',
                            color: 'var(--status-danger-text)'
                          }}
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Revocar</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
