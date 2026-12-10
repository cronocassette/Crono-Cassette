import React from 'react';
import {
  ShoppingBag,
  LogOut,
  Settings,
  Sun,
  Moon,
  Disc,
  Kanban,
  SlidersHorizontal,
  Users
} from 'lucide-react';
import { UserProfile, CartItem } from '../types';

interface NavbarProps {
  currentView: 'home' | 'store' | 'configurator' | 'dashboard' | 'admin-erp' | 'admin-pricing' | 'admin-crm';
  onNavigate: (view: 'home' | 'store' | 'configurator' | 'dashboard' | 'admin-erp' | 'admin-pricing' | 'admin-crm') => void;
  currentUser: UserProfile | null;
  onOpenAuthModal: () => void;
  onLogout: () => void;
  cart: CartItem[];
  onOpenCart: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  ordersCount: number;
  quotesCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  currentUser,
  onOpenAuthModal,
  onLogout,
  cart,
  onOpenCart,
  isDarkMode,
  onToggleDarkMode,
  ordersCount
}) => {
  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const isAdmin = currentUser?.role === 'ADMIN';

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 py-1.5 px-1 text-xs font-mono tracking-wide transition-colors duration-150 cursor-pointer flex items-center gap-1.5 border-b-2 ${
      active
        ? 'border-[#D9820B] text-[var(--text-primary)] font-bold'
        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white dark:bg-[#16181D] border-b-2 border-[var(--border-strong)]">
      {/* Franja superior compacta para operadores administradores (único acceso admin) */}
      {isAdmin && (
        <div className="bg-[#09090B] text-[#F8F5EE] border-b-2 border-[#09090B]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-3 text-[11px] min-w-0">
            <span className="font-mono tracking-[0.12em] uppercase text-[#EAA81B] font-bold truncate hidden sm:inline">
              Planta Santiago · Consola Operador
            </span>
            <span className="font-mono tracking-[0.1em] uppercase text-[#EAA81B] font-bold shrink-0 sm:hidden">
              Operador
            </span>
            <nav
              aria-label="Navegación de administrador"
              className="flex items-center gap-3 sm:gap-4 overflow-x-auto no-scrollbar shrink-0"
            >
              <button
                type="button"
                onClick={() => onNavigate('admin-crm')}
                className={`whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1 font-mono uppercase tracking-wider ${
                  currentView === 'admin-crm'
                    ? 'text-[#EAA81B] font-bold underline underline-offset-4'
                    : 'opacity-80 hover:opacity-100'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>CRM Clientes</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin-pricing')}
                className={`whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1 font-mono uppercase tracking-wider ${
                  currentView === 'admin-pricing'
                    ? 'text-[#EAA81B] font-bold underline underline-offset-4'
                    : 'opacity-80 hover:opacity-100'
                }`}
              >
                <Settings className="w-3 h-3" />
                <span>Costos &amp; Stock</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin-erp')}
                className={`whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1 font-mono uppercase tracking-wider ${
                  currentView === 'admin-erp'
                    ? 'text-[#EAA81B] font-bold underline underline-offset-4'
                    : 'opacity-80 hover:opacity-100'
                }`}
              >
                <Kanban className="w-3 h-3" />
                <span>ERP Kanban</span>
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Barra principal */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-2 sm:gap-6 min-w-0">
        {/* Izquierda: Emblema oficial Crono Cassette + Marca */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 sm:gap-3 cursor-pointer min-w-0 shrink select-none text-left group"
        >
          <div className="w-9 h-9 sm:w-11 sm:h-11 bg-[#EAA81B] border-2 border-[#09090B] shadow-[2px_2px_0px_#09090B] flex items-center justify-center shrink-0 p-1 transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5">
            <img
              src="/assets/aistudio/Crono_d685853b.png"
              alt="Emblema Crono Cassette"
              className="w-full h-full object-contain brightness-0"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono font-extrabold text-[11px] sm:text-base tracking-[0.01em] sm:tracking-[0.06em] text-[var(--text-primary)] whitespace-nowrap uppercase">
                Crono Cassette
              </span>
              <span className="hidden sm:inline-block bg-[#09090B] text-[#EAA81B] dark:bg-[#F8F5EE] dark:text-[#09090B] font-mono text-[9px] font-bold px-1.5 py-0.5 tracking-widest uppercase shrink-0">
                Chile
              </span>
            </div>
            <div className="hidden sm:block font-mono text-[9.5px] tracking-[0.12em] text-[var(--text-muted)] uppercase mt-0.5 truncate">
              Fábrica &amp; Tienda de Ediciones
            </div>
          </div>
        </button>

        {/* Centro: Navegación principal */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Navegación principal">
          <button type="button" onClick={() => onNavigate('home')} className={navLinkClass(currentView === 'home')}>
            Inicio
          </button>
          <button type="button" onClick={() => onNavigate('store')} className={navLinkClass(currentView === 'store')}>
            <Disc className="w-3.5 h-3.5 text-[#D9820B]" />
            <span>Tienda de Cassettes</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('configurator')}
            className={navLinkClass(currentView === 'configurator')}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>Fabricación &amp; Cotizador</span>
          </button>
          {currentUser && (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className={navLinkClass(currentView === 'dashboard')}
            >
              <span>Mis Proyectos</span>
              {ordersCount > 0 && (
                <span className="bg-[#09090B] text-[#EAA81B] dark:bg-[#EAA81B] dark:text-[#09090B] font-mono text-[10px] font-bold px-1.5 py-0.5 tabular-nums">
                  {ordersCount}
                </span>
              )}
            </button>
          )}
        </nav>

        {/* Derecha: Carrito, Tema y Acceso */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">

          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Ver carrito de compras"
            className="editorial-btn editorial-btn-ghost relative w-8 h-8 sm:w-9 sm:h-9 p-0"
          >
            <ShoppingBag className="w-4 h-4" />
            {totalCartCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-[#EAA81B] text-[#09090B] border-2 border-[#09090B] font-mono font-extrabold text-[10px] min-w-5 h-5 px-1 flex items-center justify-center tabular-nums">
                {totalCartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label="Alternar tema claro u oscuro"
            className="editorial-btn editorial-btn-ghost w-8 h-8 sm:w-9 sm:h-9 p-0"
          >
            {isDarkMode ? (
              <Sun className="w-4 h-4 text-[#EAA81B]" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          {currentUser ? (
            <div className="flex items-center gap-2 pl-2 ml-0.5 border-l-2 border-[var(--border-subtle)]">
              <div className="text-right hidden sm:block leading-tight">
                <div className="font-mono font-bold text-xs truncate max-w-[120px] text-[var(--text-primary)]">
                  {currentUser.name}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  {currentUser.role === 'ADMIN' ? 'Operador' : 'Cliente'}
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Cerrar sesión"
                className="editorial-btn editorial-btn-ghost w-8 h-8 sm:w-9 sm:h-9 p-0 hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-text)]"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="editorial-btn editorial-btn-primary px-2.5 sm:px-4 h-8 sm:h-9 font-mono text-[11px] sm:text-xs font-extrabold uppercase tracking-wider whitespace-nowrap"
            >
              <span className="hidden md:inline">Ingresar / Conectar</span>
              <span className="md:hidden">Ingresar</span>
            </button>
          )}
        </div>
      </div>

      {/* Navegación móvil compacta */}
      <nav
        className="flex lg:hidden items-center gap-1.5 overflow-x-auto no-scrollbar border-t-2 border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-1.5 text-[11px]"
        aria-label="Navegación móvil"
      >
        {[
          { id: 'home', label: 'Inicio' },
          { id: 'store', label: 'Tienda' },
          { id: 'configurator', label: 'Cotizador' },
          ...(currentUser ? [{ id: 'dashboard', label: `Proyectos (${ordersCount})` }] : [])
        ].map((item) => {
          const active = currentView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id as NavbarProps['currentView'])}
              className={`whitespace-nowrap shrink-0 px-2.5 py-1 border font-mono uppercase tracking-wider cursor-pointer transition-colors ${
                active
                  ? 'bg-[#EAA81B] text-[#09090B] border-[#09090B] font-bold'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
