import React from 'react';
import { X, Printer } from 'lucide-react';
import { CassetteOrder } from '../types';
import { formatJCardLabel, formatPrintMethodLabel } from '../lib/pricingEngine';

interface FactoryRouteSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: CassetteOrder;
}

export const FactoryRouteSheetModal: React.FC<FactoryRouteSheetModalProps> = ({
  isOpen,
  onClose,
  order
}) => {
  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const sideAMin = Math.floor(order.quote.sideATotalSeconds / 60);
  const sideASec = Math.round(order.quote.sideATotalSeconds % 60);
  const sideBMin = Math.floor(order.quote.sideBTotalSeconds / 60);
  const sideBSec = Math.round(order.quote.sideBTotalSeconds % 60);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="bg-white text-[#0D0E10] border border-[#0D0E10] rounded-[var(--radius-card)] shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Barra superior de control */}
        <div className="no-print flex items-center justify-between px-5 py-3 bg-[#09090B] text-[#F8F5EE] text-xs border-b-2 border-[#09090B]">
          <div className="flex items-center gap-2 text-[#F8F5EE] font-mono uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-[#EAA81B] inline-block" />
            <Printer className="w-3.5 h-3.5 text-[#EAA81B]" />
            <span className="font-semibold">Hoja de ruta imprimible de taller (1 página)</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-1.5 bg-[#EAA81B] text-[#09090B] border-2 border-[#09090B] font-mono font-bold text-xs hover:bg-[#DA980C] cursor-pointer transition-colors"
            >
              Imprimir / Guardar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar hoja de ruta"
              className="p-1.5 rounded-[var(--radius-control)] text-neutral-300 hover:text-white hover:bg-neutral-800 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cuerpo imprimible (alto contraste blanco/negro editorial) */}
        <div className="p-8 overflow-y-auto font-sans flex-1 text-[#0D0E10] bg-white">
          {/* Encabezado */}
          <div className="border-b-2 border-[#0D0E10] pb-4 mb-5 flex justify-between items-start gap-4">
            <div className="flex items-start gap-3">
              <img
                src="/assets/aistudio/Crono_d685853b.png"
                alt="Crono Cassette"
                className="h-10 w-10 object-contain brightness-0 shrink-0 mt-0.5"
              />
              <div>
                <div className="text-xl font-extrabold font-display tracking-tight text-[#0D0E10]">
                  CRONO CASSETTE · PLANTA SANTIAGO
                </div>
                <div className="text-[11px] font-mono text-neutral-600 mt-0.5 uppercase tracking-wide">
                  División de duplicación magnética y producción discográfica
                </div>
                <div className="text-xs font-mono mt-1.5">
                  Documento de ruta: <strong>HR-{order.orderNumber}</strong> · Rev 4.0
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 border border-[#0D0E10] rounded-[var(--radius-control)] p-2.5 bg-[#F7F8F9]">
              <div className="text-right font-mono text-xs">
                <div className="text-[10px] text-neutral-600 font-bold uppercase">Orden de trabajo</div>
                <div className="font-display font-bold text-base tabular-nums">{order.orderNumber}</div>
                <div className="text-[11px] text-neutral-800 tabular-nums">
                  Tirada: <strong>{order.config.quantity} uds</strong>
                </div>
              </div>
              <div className="w-14 h-14 bg-white border border-[#0D0E10] p-1 flex items-center justify-center">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <path fill="#0D0E10" d="M10,10 h30 v30 h-30 z M15,15 v20 h20 v-20 z M22,22 h6 v6 h-6 z" />
                  <path fill="#0D0E10" d="M60,10 h30 v30 h-30 z M65,15 v20 h20 v-20 z M72,22 h6 v6 h-6 z" />
                  <path fill="#0D0E10" d="M10,60 h30 v30 h-30 z M15,65 v20 h20 v-20 z M22,72 h6 v6 h-6 z" />
                  <path fill="#0D0E10" d="M50,15 h6 v6 h-6 z M50,30 h6 v6 h-6 z M60,60 h10 v10 h-10 z M75,60 h15 v15 h-15 z M50,75 h8 v15 h-8 z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Ficha del Proyecto */}
          <div className="grid grid-cols-3 gap-4 p-3.5 bg-[#F7F8F9] border border-[#0D0E10] rounded-[var(--radius-control)] mb-5 font-mono text-xs">
            <div>
              <span className="text-neutral-600 text-[10px] block uppercase font-bold">Artista / Sello</span>
              <strong className="text-sm font-sans text-[#0D0E10]">{order.artistName}</strong>
              <div className="text-[11px] text-neutral-700">{order.customerEmail}</div>
            </div>
            <div>
              <span className="text-neutral-600 text-[10px] block uppercase font-bold">Título del lanzamiento</span>
              <strong className="text-sm font-sans text-[#0D0E10]">{order.projectTitle}</strong>
              <div className="text-[11px] text-neutral-700">
                Catálogo: <strong>{order.catalogNumber}</strong>
              </div>
            </div>
            <div>
              <span className="text-neutral-600 text-[10px] block uppercase font-bold">Estado y prioridad</span>
              <span className="font-bold text-white bg-[#0D0E10] px-1.5 py-0.5 inline-block mt-0.5">
                {order.status.replace(/_/g, ' ')}
              </span>
              <div className="text-[11px] text-neutral-700 mt-1">Prioridad: {order.priority}</div>
            </div>
          </div>

          {/* Sección 1 */}
          <div className="mb-5">
            <h4 className="font-mono font-bold text-xs uppercase tracking-wider bg-black text-white px-3 py-1.5">
              Sección 1 · Especificaciones de cinta magnética y corte pancake
            </h4>
            <div className="grid grid-cols-4 border border-t-0 border-[#0D0E10] divide-x divide-[#0D0E10] font-mono text-xs">
              <div className="p-2.5">
                <span className="text-neutral-600 text-[10px] block uppercase">Formulación cinta</span>
                <strong>
                  {order.config.tapeFormulation === 'TYPE_I_FERRIC'
                    ? 'Tipo I Férrica (Normal)'
                    : 'Tipo II Cromo / Cobalto'}
                </strong>
                <div className="text-[10px] text-neutral-600 mt-0.5">
                  {order.config.tapeFormulation === 'TYPE_I_FERRIC' ? 'Bias 120μs Normal' : 'Bias 70μs High'}
                </div>
              </div>
              <div className="p-2.5">
                <span className="text-neutral-600 text-[10px] block uppercase">Corte exacto pancake</span>
                <strong className="text-base text-[#B91C1C] tabular-nums">C-{order.quote.bracketedCLength}</strong>
                <div className="text-[10px] text-neutral-600 mt-0.5 tabular-nums">
                  Lado máx: {Math.ceil(order.quote.longestSideSeconds / 60)}m 00s
                </div>
              </div>
              <div className="p-2.5">
                <span className="text-neutral-600 text-[10px] block uppercase">Duración Lado A</span>
                <strong className="tabular-nums">{sideAMin}m {sideASec}s</strong>
                <div className="text-[10px] text-neutral-600 mt-0.5">
                  {order.audioSideA ? 'Master Digital Verificado' : 'Estándar Taller'}
                </div>
              </div>
              <div className="p-2.5">
                <span className="text-neutral-600 text-[10px] block uppercase">Duración Lado B</span>
                <strong className="tabular-nums">{sideBMin}m {sideBSec}s</strong>
                <div className="text-[10px] text-neutral-600 mt-0.5 tabular-nums">
                  Diferencia: {order.quote.durationDifferenceSeconds}s
                </div>
              </div>
            </div>
          </div>

          {/* Sección 2 */}
          <div className="mb-5">
            <h4 className="font-mono font-bold text-xs uppercase tracking-wider bg-black text-white px-3 py-1.5">
              Sección 2 · Carcasa C-0, imprenta y terminación
            </h4>
            <div className="grid grid-cols-4 border border-t-0 border-[#0D0E10] divide-x divide-[#0D0E10] font-mono text-xs">
              <div className="p-2.5">
                <span className="text-neutral-600 text-[10px] block uppercase">Color y tipo carcasa</span>
                <strong>{order.shellColorName}</strong>
                <div className="text-[10px] text-neutral-600 mt-0.5">{order.config.shellType}</div>
              </div>
              <div className="p-2.5">
                <span className="text-neutral-600 text-[10px] block uppercase">Mecanismo</span>
                <strong>
                  {order.config.mechanism === 'FIVE_SCREW_VINTAGE'
                    ? '5 Tornillos Metálicos'
                    : 'Sellado Ultrasónico'}
                </strong>
                <div className="text-[10px] text-neutral-600 mt-0.5">Cinta guía: {order.config.leaderTapeColor}</div>
              </div>
              <div className="p-2.5">
                <span className="text-neutral-600 text-[10px] block uppercase">Imprenta (Cassette)</span>
                <strong>{formatPrintMethodLabel(order.config.printMethod)}</strong>
                <div className="text-[10px] text-neutral-600 mt-0.5">Lados A y B</div>
              </div>
              <div className="p-2.5">
                <span className="text-neutral-600 text-[10px] block uppercase">Imprenta (Carátula)</span>
                <strong>{formatJCardLabel(order.config.jCardType)}</strong>
                <div className="text-[10px] text-neutral-600 mt-0.5">
                  {order.config.polyShrinkwrapped ? 'Sellado Celofán' : 'Sin celofán'}
                </div>
              </div>
            </div>
          </div>

          {/* Sección 3 */}
          <div className="mb-5">
            <h4 className="font-mono font-bold text-xs uppercase tracking-wider bg-black text-white px-3 py-1.5">
              Sección 3 · Ruta de inspección en estaciones de planta
            </h4>
            <div className="border border-t-0 border-[#0D0E10] overflow-hidden">
              <table className="w-full border-collapse font-mono text-xs">
                <thead>
                  <tr className="bg-[#F7F8F9] border-b border-[#0D0E10] text-left text-[11px] text-[#0D0E10] uppercase">
                    <th className="p-2 border-r border-black w-12">Paso</th>
                    <th className="p-2 border-r border-black">Estación / Operación</th>
                    <th className="p-2 border-r border-black w-28">Estado</th>
                    <th className="p-2 border-r border-black w-32">Técnico</th>
                    <th className="p-2 w-28">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-300">
                  <tr>
                    <td className="p-2 border-r border-neutral-300 font-bold tabular-nums">01</td>
                    <td className="p-2 border-r border-neutral-300">Preflight Audio y Verificación Gráfica PDF (300 DPI)</td>
                    <td className="p-2 border-r border-neutral-300 text-[#15803D] font-bold">[ OK ]</td>
                    <td className="p-2 border-r border-neutral-300">____________</td>
                    <td className="p-2 text-neutral-600 tabular-nums">{new Date(order.createdAt).toLocaleDateString('es-CL')}</td>
                  </tr>
                  <tr>
                    <td className="p-2 border-r border-neutral-300 font-bold tabular-nums">02</td>
                    <td className="p-2 border-r border-neutral-300">
                      Dimensionado Pancake y Carga C-{order.quote.bracketedCLength} en Carcasa C-0
                    </td>
                    <td className="p-2 border-r border-neutral-300 font-bold text-[#B45309]">[ EN PROCESO ]</td>
                    <td className="p-2 border-r border-neutral-300">____________</td>
                    <td className="p-2 text-neutral-600">PENDIENTE</td>
                  </tr>
                  <tr>
                    <td className="p-2 border-r border-neutral-300 font-bold tabular-nums">03</td>
                    <td className="p-2 border-r border-neutral-300">Test Sony CCP + Duplicación Estéreo en Bancos Otari</td>
                    <td className="p-2 border-r border-neutral-300 text-neutral-500">[ PENDIENTE ]</td>
                    <td className="p-2 border-r border-neutral-300">____________</td>
                    <td className="p-2 text-neutral-600">____________</td>
                  </tr>
                  <tr>
                    <td className="p-2 border-r border-neutral-300 font-bold tabular-nums">04</td>
                    <td className="p-2 border-r border-neutral-300">Proveedor Imprenta: Impresión UV / Tampografía / Adhesivos y Carátulas J-Card</td>
                    <td className="p-2 border-r border-neutral-300 text-neutral-500">[ PENDIENTE ]</td>
                    <td className="p-2 border-r border-neutral-300">____________</td>
                    <td className="p-2 text-neutral-600">____________</td>
                  </tr>
                  <tr>
                    <td className="p-2 border-r border-neutral-300 font-bold tabular-nums">05</td>
                    <td className="p-2 border-r border-neutral-300">Ensamble en Caja Norelco, Inserción de Carátula y Sellado</td>
                    <td className="p-2 border-r border-neutral-300 text-neutral-500">[ PENDIENTE ]</td>
                    <td className="p-2 border-r border-neutral-300">____________</td>
                    <td className="p-2 text-neutral-600">____________</td>
                  </tr>
                  <tr>
                    <td className="p-2 border-r border-neutral-300 font-bold tabular-nums">06</td>
                    <td className="p-2 border-r border-neutral-300">Control de Calidad Fotográfico & Liberación de Saldo 50%</td>
                    <td className="p-2 border-r border-neutral-300 text-neutral-500">[ PENDIENTE ]</td>
                    <td className="p-2 border-r border-neutral-300">____________</td>
                    <td className="p-2 text-neutral-600">____________</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="border border-[#0D0E10] rounded-[var(--radius-control)] p-3.5 bg-[#F7F8F9] flex justify-between items-end">
            <div>
              <div className="text-[10px] text-neutral-600 font-mono">
                Cumplimiento Norma Magnética IEC 60094-7 · Plantilla Crono Cassette
              </div>
              <div className="text-xs font-mono font-bold mt-1.5">
                Firma Ingeniero Jefe de Planta: _________________________________
              </div>
            </div>
            <div className="text-right font-mono text-[10px] text-neutral-600">
              Hoja de Ruta Taller 1/1 · Crono Cassette Chile
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
