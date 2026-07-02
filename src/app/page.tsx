"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Plus, Check, X, Search, Egg, Truck, Wallet, ChevronRight, Trash2, ArrowLeft, BarChart3, Pencil } from "lucide-react";

// ---- Tipos de maple ----
const TIPOS = [
  { id: "ms", label: "Súper", short: "MS", color: "#C77B2C" },
  { id: "m1", label: "N1", short: "N1", color: "#7A8B5C" },
  { id: "m2", label: "N2", short: "N2", color: "#9B6A4F" },
];

const tipoInfo = (id: string) => TIPOS.find((t) => t.id === id) || TIPOS[0];

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatFecha(iso: string) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d} ${meses[parseInt(m, 10) - 1]} ${y}`;
}

function formatMoneda(n: number) {
  return "$" + n.toLocaleString("es-AR", { maximumFractionDigits: 0 });
}

export default function App() {
  const [clientes, setClientes] = useState<any[]>([]);
  const [precios, setPrecios] = useState<any>({ ms: 0, m1: 0, m2: 0 });
  const [historial, setHistorial] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState("todos"); // todos | entregar | cobrar
  const [busqueda, setBusqueda] = useState("");
  const [vista, setVista] = useState("lista"); // lista | nuevoCliente | editarPedido | resumen | precios
  const [clienteActivo, setClienteActivo] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      // Registrar Service Worker para PWA Offline
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js")
          .then(() => console.log("Service Worker registrado con éxito"))
          .catch((err) => console.error("Error al registrar Service Worker", err));
      }

      try {
        const c = localStorage.getItem("huevos:clientes");
        if (c) setClientes(JSON.parse(c));
        
        const p = localStorage.getItem("huevos:precios");
        if (p) setPrecios(JSON.parse(p));

        const h = localStorage.getItem("huevos:historial");
        if (h) setHistorial(JSON.parse(h));
      } catch (e) {
        console.error("Error al cargar datos locales", e);
      }
      setLoading(false);
    }
  }, []);

  const persist = async (next: any[]) => {
    setClientes(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("huevos:clientes", JSON.stringify(next));
    }
  };

  const persistPrecios = async (next: any) => {
    setPrecios(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("huevos:precios", JSON.stringify(next));
    }
  };

  const persistHistorial = async (next: any[]) => {
    setHistorial(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("huevos:historial", JSON.stringify(next));
    }
  };

  const clientesFiltrados = useMemo(() => {
    let list = clientes;
    if (busqueda.trim()) {
      const q = busqueda.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.nombre.toLowerCase().includes(q) ||
          c.uf.toLowerCase().includes(q)
      );
    }
    if (filtro === "entregar") {
      list = list.filter((c) => c.pedidos.some((p: any) => !p.entregado));
    } else if (filtro === "cobrar") {
      list = list.filter((c) => c.pedidos.some((p: any) => !p.pagado));
    }
    return [...list].sort((a, b) => Number(a.uf) - Number(b.uf));
  }, [clientes, filtro, busqueda]);

  const totales = useMemo(() => {
    let porEntregar = 0;
    let porCobrar = 0;
    clientes.forEach((c) => {
      c.pedidos.forEach((p: any) => {
        if (!p.entregado) porEntregar += p.cantidad;
        if (!p.pagado) porCobrar += 1;
      });
    });
    return { porEntregar, porCobrar };
  }, [clientes]);

  // Agrupa todos los pedidos de todos los clientes por fecha
  const resumenPorDia = useMemo(() => {
    const mapa: any = {};
    clientes.forEach((c) => {
      c.pedidos.forEach((p: any) => {
        const fecha = p.fecha || hoyISO();
        if (!mapa[fecha]) {
          mapa[fecha] = { fecha, porTipo: { ms: 0, m1: 0, m2: 0 }, totalMaples: 0, ganancia: 0, pedidos: 0 };
        }
        mapa[fecha].porTipo[p.tipo] = (mapa[fecha].porTipo[p.tipo] || 0) + p.cantidad;
        mapa[fecha].totalMaples += p.cantidad;
        mapa[fecha].ganancia += p.cantidad * (precios[p.tipo] || 0);
        mapa[fecha].pedidos += 1;
      });
    });
    return Object.values(mapa).sort((a: any, b: any) => (a.fecha < b.fecha ? 1 : -1));
  }, [clientes, precios]);

  function crearCliente(nombre: string, uf: string) {
    if (!nombre.trim() || !uf.trim()) {
      setError("Completá nombre y número UF.");
      return;
    }
    const nuevo = { id: uid(), nombre: nombre.trim(), uf: uf.trim(), pedidos: [] };
    persist([...clientes, nuevo]);
    setVista("lista");
    setError("");
  }

  function eliminarCliente(id: string) {
    persist(clientes.filter((c) => c.id !== id));
    setVista("lista");
    setClienteActivo(null);
  }

  function agregarPedido(clienteId: string, tipo: string, cantidad: number) {
    const next = clientes.map((c) =>
      c.id === clienteId
        ? {
            ...c,
            pedidos: [
              ...c.pedidos,
              { id: uid(), tipo, cantidad, entregado: false, pagado: false, fecha: hoyISO() },
            ],
          }
        : c
    );
    persist(next);
  }

  function togglePedido(clienteId: string, pedidoId: string, campo: string) {
    const next = clientes.map((c) =>
      c.id === clienteId
        ? {
            ...c,
            pedidos: c.pedidos.map((p: any) =>
              p.id === pedidoId ? { ...p, [campo]: !p[campo] } : p
            ),
          }
        : c
    );
    persist(next);
  }

  function eliminarPedido(clienteId: string, pedidoId: string) {
    const next = clientes.map((c) =>
      c.id === clienteId
        ? { ...c, pedidos: c.pedidos.filter((p: any) => p.id !== pedidoId) }
        : c
    );
    persist(next);
  }

  function archivarYLimpiarSemana() {
    // Calcular totales de la semana actual para archivar
    let totalMaples = 0;
    let ganancia = 0;
    const porTipo: any = { ms: 0, m1: 0, m2: 0 };
    let pedidosCont = 0;

    clientes.forEach((c) => {
      c.pedidos.forEach((p: any) => {
        porTipo[p.tipo] = (porTipo[p.tipo] || 0) + p.cantidad;
        totalMaples += p.cantidad;
        ganancia += p.cantidad * (precios[p.tipo] || 0);
        pedidosCont += 1;
      });
    });

    if (pedidosCont > 0) {
      const nuevaSemana = {
        id: uid(),
        fecha: hoyISO(),
        totalMaples,
        ganancia,
        porTipo,
        pedidos: pedidosCont,
      };
      persistHistorial([nuevaSemana, ...historial]);
    }

    // Limpiar pedidos activos
    const next = clientes.map((c) => ({ ...c, pedidos: [] }));
    persist(next);
  }

  function exportarDatos() {
    const data = {
      clientes,
      precios,
      historial,
      version: "1.0",
      fecha: hoyISO()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reparto-huevos-backup-${hoyISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function importarDatos(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event: any) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (parsed.clientes && parsed.precios) {
          persist(parsed.clientes);
          persistPrecios(parsed.precios);
          if (parsed.historial) {
            persistHistorial(parsed.historial);
          }
          alert("¡Datos importados con éxito!");
        } else {
          alert("El archivo no tiene un formato compatible.");
        }
      } catch (err) {
        alert("Error al leer el archivo de copia de seguridad.");
      }
    };
    reader.readAsText(file);
  }

  if (loading) {
    return (
      <div className="w-full h-full min-h-screen flex items-center justify-center bg-[#F7F0E3]">
        <div className="text-[#8a6d4a] text-sm tracking-wide animate-pulse">Cargando reparto…</div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-[#F7F0E3] text-[#3A2E22] font-sans">
      {vista === "lista" && (
        <ListaVista
          clientes={clientesFiltrados}
          totales={totales}
          filtro={filtro}
          setFiltro={setFiltro}
          busqueda={busqueda}
          setBusqueda={setBusqueda}
          onNuevoCliente={() => setVista("nuevoCliente")}
          onAbrirCliente={(c: any) => {
            setClienteActivo(c);
            setVista("editarPedido");
          }}
          onLimpiarSemana={archivarYLimpiarSemana}
          totalClientes={clientes.length}
          onVerResumen={() => setVista("resumen")}
        />
      )}

      {vista === "nuevoCliente" && (
        <NuevoClienteVista
          onVolver={() => {
            setVista("lista");
            setError("");
          }}
          onCrear={crearCliente}
          error={error}
        />
      )}

      {vista === "editarPedido" && clienteActivo && (
        <PedidoVista
          cliente={clientes.find((c) => c.id === clienteActivo.id) || clienteActivo}
          onVolver={() => {
            setVista("lista");
            setClienteActivo(null);
          }}
          onAgregarPedido={agregarPedido}
          onTogglePedido={togglePedido}
          onEliminarPedido={eliminarPedido}
          onEliminarCliente={eliminarCliente}
        />
      )}

      {vista === "resumen" && (
        <ResumenVista
          resumenPorDia={resumenPorDia}
          historial={historial}
          precios={precios}
          onVolver={() => setVista("lista")}
          onEditarPrecios={() => setVista("precios")}
        />
      )}

      {vista === "precios" && (
        <PreciosVista 
          precios={precios} 
          onGuardar={persistPrecios} 
          onVolver={() => setVista("resumen")}
          onExportar={exportarDatos}
          onImportar={importarDatos}
        />
      )}
    </div>
  );
}

// ============ VISTA: LISTA ============
function ListaVista({
  clientes,
  totales,
  filtro,
  setFiltro,
  busqueda,
  setBusqueda,
  onNuevoCliente,
  onAbrirCliente,
  onLimpiarSemana,
  totalClientes,
  onVerResumen,
}: any) {
  const [confirmarLimpiar, setConfirmarLimpiar] = useState(false);

  return (
    <div className="max-w-md mx-auto pb-28">
      {/* Header */}
      <div className="px-5 pt-7 pb-4 bg-[#3A2E22] rounded-b-[28px] relative overflow-hidden">
        <div
          className="absolute -right-6 -top-6 w-32 h-32 rounded-full opacity-20"
          style={{ background: "radial-gradient(circle, #C77B2C 0%, transparent 70%)" }}
        />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#E8C9A0]">
            <Egg size={20} strokeWidth={2.2} />
            <span className="font-display text-2xl tracking-tight font-bold">
              El Reparto
            </span>
          </div>
          <button
            onClick={onVerResumen}
            className="flex items-center gap-1.5 bg-[#4A3C2C] text-[#E8C9A0] text-xs font-semibold px-3 py-2 rounded-full active:scale-95 transition-transform"
          >
            <BarChart3 size={14} /> Resumen
          </button>
        </div>
        <p className="text-[#C9B79A] text-xs mt-1">{totalClientes} clientes en la ruta</p>

        <div className="flex gap-3 mt-4">
          <div className="flex-1 bg-[#4A3C2C] rounded-2xl px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[#E8A857]">
              <Truck size={14} />
              <span className="text-[11px] uppercase tracking-wide text-[#C9B79A]">Por entregar</span>
            </div>
            <div className="font-display text-xl mt-0.5 font-bold text-white">
              {totales.porEntregar} <span className="text-xs text-[#C9B79A] font-sans">maples</span>
            </div>
          </div>
          <div className="flex-1 bg-[#4A3C2C] rounded-2xl px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[#9FB07A]">
              <Wallet size={14} />
              <span className="text-[11px] uppercase tracking-wide text-[#C9B79A]">Por cobrar</span>
            </div>
            <div className="font-display text-xl mt-0.5 font-bold text-white">
              {totales.porCobrar} <span className="text-xs text-[#C9B79A] font-sans">pedidos</span>
            </div>
          </div>
        </div>
      </div>

      {/* Búsqueda */}
      <div className="px-5 -mt-4 relative z-10">
        <div className="bg-white rounded-2xl shadow-sm border border-[#E8DCC4] flex items-center px-3.5 py-3 gap-2">
          <Search size={17} className="text-[#B0A188]" />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o UF…"
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-[#B0A188]"
          />
        </div>
      </div>

      {/* Filtros */}
      <div className="px-5 mt-4 flex gap-2">
        {[
          { id: "todos", label: "Todos" },
          { id: "entregar", label: "Por entregar" },
          { id: "cobrar", label: "Por cobrar" },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors active:scale-95 ${
              filtro === f.id
                ? "bg-[#C77B2C] text-white"
                : "bg-white text-[#8a6d4a] border border-[#E8DCC4]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Lista de clientes */}
      <div className="px-5 mt-4 flex flex-col gap-2.5">
        {clientes.length === 0 && (
          <div className="text-center py-14 text-[#B0A188] text-sm">
            {busqueda
              ? "No encontré a nadie con esa búsqueda."
              : "Todavía no agregaste clientes. Tocá el botón + para empezar tu ruta."}
          </div>
        )}
        {clientes.map((c: any) => {
          const sinEntregar = c.pedidos.filter((p: any) => !p.entregado).length;
          const sinPagar = c.pedidos.filter((p: any) => !p.pagado).length;
          return (
            <button
              key={c.id}
              onClick={() => onAbrirCliente(c)}
              className="w-full bg-white rounded-2xl border border-[#E8DCC4] px-4 py-3.5 flex items-center gap-3.5 text-left active:scale-[0.98] transition-transform"
            >
              <div className="w-11 h-11 rounded-xl bg-[#FBF1DF] border border-[#E8DCC4] flex items-center justify-center font-display font-bold text-[#C77B2C] text-sm shrink-0">
                {c.uf}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-[15px] truncate">{c.nombre}</div>
                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                  {c.pedidos.length === 0 && (
                    <span className="text-xs text-[#B0A188]">Sin pedido esta semana</span>
                  )}
                  {c.pedidos.map((p: any) => (
                    <span
                      key={p.id}
                      className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md"
                      style={{
                        backgroundColor: tipoInfo(p.type || p.tipo).color + "1f",
                        color: tipoInfo(p.type || p.tipo).color,
                      }}
                    >
                      {p.cantidad}×{tipoInfo(p.type || p.tipo).short}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                {sinEntregar > 0 && (
                  <span className="flex items-center gap-1 text-[11px] text-[#C77B2C] font-medium">
                    <Truck size={11} /> {sinEntregar}
                  </span>
                )}
                {sinPagar > 0 && (
                  <span className="flex items-center gap-1 text-[11px] text-[#9B6A4F] font-medium">
                    <Wallet size={11} /> {sinPagar}
                  </span>
                )}
                {sinEntregar === 0 && sinPagar === 0 && c.pedidos.length > 0 && (
                  <Check size={15} className="text-[#7A8B5C]" />
                )}
              </div>
              <ChevronRight size={16} className="text-[#D6C8AA] shrink-0" />
            </button>
          );
        })}
      </div>

      {/* Limpiar semana */}
      {totalClientes > 0 && (
        <div className="px-5 mt-6">
          {!confirmarLimpiar ? (
            <button
              onClick={() => setConfirmarLimpiar(true)}
              className="text-xs text-[#B0A188] underline w-full text-center py-2"
            >
              Empezar semana nueva (archiva pedidos y mantiene clientes)
            </button>
          ) : (
            <div className="bg-white border border-[#E8DCC4] rounded-2xl p-3.5 text-center">
              <p className="text-xs text-[#5c4a35] mb-2.5">
                Esto archiva todos los pedidos actuales. Los clientes se mantienen limpios para la nueva semana.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmarLimpiar(false)}
                  className="flex-1 py-2 rounded-xl bg-[#F2E9D6] text-[#5c4a35] text-xs font-semibold active:scale-95 transition-transform"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    onLimpiarSemana();
                    setConfirmarLimpiar(false);
                  }}
                  className="flex-1 py-2 rounded-xl bg-[#C77B2C] text-white text-xs font-semibold active:scale-95 transition-transform"
                >
                  Sí, archivar y limpiar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Botón flotante nuevo cliente */}
      <button
        onClick={onNuevoCliente}
        className="fixed bottom-6 right-5 w-14 h-14 rounded-full bg-[#C77B2C] text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform"
        aria-label="Agregar cliente"
      >
        <Plus size={26} strokeWidth={2.5} />
      </button>
    </div>
  );
}

// ============ VISTA: NUEVO CLIENTE ============
function NuevoClienteVista({ onVolver, onCrear, error }: any) {
  const [nombre, setNombre] = useState("");
  const [uf, setUf] = useState("");

  return (
    <div className="max-w-md mx-auto px-5 pt-6 pb-10">
      <button onClick={onVolver} className="flex items-center gap-1.5 text-[#8a6d4a] text-sm mb-5 active:scale-95 transition-transform">
        <ArrowLeft size={16} /> Volver
      </button>

      <h2 className="font-display text-2xl font-bold mb-1">Nuevo cliente</h2>
      <p className="text-[#8a6d4a] text-sm mb-6">Lo guardamos para todas las semanas.</p>

      <label className="block text-xs font-semibold text-[#5c4a35] mb-1.5 uppercase tracking-wide">
        Nombre
      </label>
      <input
        autoFocus
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ej: Marta González"
        className="w-full bg-white border border-[#E8DCC4] rounded-xl px-4 py-3 text-sm mb-4 outline-none"
      />

      <label className="block text-xs font-semibold text-[#5c4a35] mb-1.5 uppercase tracking-wide">
        Número UF
      </label>
      <input
        value={uf}
        onChange={(e) => setUf(e.target.value.replace(/[^0-9]/g, ""))}
        placeholder="Ej: 145"
        inputMode="numeric"
        className="w-full bg-white border border-[#E8DCC4] rounded-xl px-4 py-3 text-sm mb-2 outline-none"
      />
      <p className="text-[11px] text-[#B0A188] mb-5">Del 1 al 300, según la numeración del barrio.</p>

      {error && <p className="text-xs text-[#B23A3A] mb-3">{error}</p>}

      <button
        onClick={() => onCrear(nombre, uf)}
        className="w-full py-3.5 rounded-xl bg-[#C77B2C] text-white font-semibold text-sm active:scale-[0.98] transition-transform"
      >
        Guardar cliente
      </button>
    </div>
  );
}

// ============ VISTA: PEDIDO DE UN CLIENTE ============
function PedidoVista({ cliente, onVolver, onAgregarPedido, onTogglePedido, onEliminarPedido, onEliminarCliente }: any) {
  const [tipoSel, setTipoSel] = useState("ms");
  const [cantidad, setCantidad] = useState(1);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);

  return (
    <div className="max-w-md mx-auto px-5 pt-6 pb-10">
      <div className="flex items-center justify-between mb-5">
        <button onClick={onVolver} className="flex items-center gap-1.5 text-[#8a6d4a] text-sm active:scale-95 transition-transform">
          <ArrowLeft size={16} /> Volver
        </button>
        <button
          onClick={() => setConfirmarBorrar(true)}
          className="text-[#B0A188] active:scale-95 transition-transform"
          aria-label="Eliminar cliente"
        >
          <Trash2 size={17} />
        </button>
      </div>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-xl bg-[#FBF1DF] border border-[#E8DCC4] flex items-center justify-center font-display font-bold text-[#C77B2C]">
          {cliente.uf}
        </div>
        <div>
          <h2 className="font-display text-xl font-bold leading-tight">{cliente.nombre}</h2>
          <p className="text-xs text-[#B0A188]">UF {cliente.uf}</p>
        </div>
      </div>

      {confirmarBorrar && (
        <div className="bg-white border border-[#E8DCC4] rounded-2xl p-3.5 mb-5 text-center">
          <p className="text-xs text-[#5c4a35] mb-2.5">
            ¿Eliminar a {cliente.nombre} de la lista? Esto borra también su historial de pedidos.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setConfirmarBorrar(false)}
              className="flex-1 py-2 rounded-xl bg-[#F2E9D6] text-[#5c4a35] text-xs font-semibold active:scale-95 transition-transform"
            >
              Cancelar
            </button>
            <button
              onClick={() => {
                onEliminarCliente(cliente.id);
                setConfirmarBorrar(false);
              }}
              className="flex-1 py-2 rounded-xl bg-[#B23A3A] text-white text-xs font-semibold active:scale-95 transition-transform"
            >
              Eliminar
            </button>
          </div>
        </div>
      )}

      {/* Agregar pedido */}
      <div className="bg-white border border-[#E8DCC4] rounded-2xl p-4 mb-6">
        <p className="text-xs font-semibold text-[#5c4a35] mb-2.5 uppercase tracking-wide">
          Agregar pedido
        </p>
        <div className="flex gap-2 mb-3">
          {TIPOS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTipoSel(t.id)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold border transition-all"
              style={
                tipoSel === t.id
                  ? { backgroundColor: t.color, color: "white", borderColor: t.color }
                  : { backgroundColor: "white", color: t.color, borderColor: t.color + "55" }
              }
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 bg-[#FBF1DF] rounded-xl px-2 py-1.5">
            <button
              onClick={() => setCantidad((n) => Math.max(1, n - 1))}
              className="w-8 h-8 rounded-lg bg-white text-[#C77B2C] font-bold text-lg flex items-center justify-center active:scale-90"
            >
              −
            </button>
            <span className="font-display font-bold text-lg w-6 text-center">{cantidad}</span>
            <button
              onClick={() => setCantidad((n) => Math.min(20, n + 1))}
              className="w-8 h-8 rounded-lg bg-white text-[#C77B2C] font-bold text-lg flex items-center justify-center active:scale-90"
            >
              +
            </button>
          </div>
          <button
            onClick={() => {
              onAgregarPedido(cliente.id, tipoSel, cantidad);
              setCantidad(1);
            }}
            className="flex-1 py-2.5 rounded-xl bg-[#3A2E22] text-white text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
          >
            <Plus size={15} /> Agregar
          </button>
        </div>
      </div>

      {/* Pedidos actuales */}
      <p className="text-xs font-semibold text-[#5c4a35] mb-2.5 uppercase tracking-wide">
        Pedidos de esta semana
      </p>
      <div className="flex flex-col gap-2.5">
        {cliente.pedidos.length === 0 && (
          <p className="text-sm text-[#B0A188] py-4 text-center">Todavía no hay pedidos cargados.</p>
        )}
        {cliente.pedidos.map((p: any) => {
          const info = tipoInfo(p.tipo);
          return (
            <div
              key={p.id}
              className="bg-white border border-[#E8DCC4] rounded-2xl px-4 py-3 flex items-center gap-3"
            >
              <div
                className="font-display font-bold text-sm px-2.5 py-1.5 rounded-lg shrink-0"
                style={{ backgroundColor: info.color + "1f", color: info.color }}
              >
                {p.cantidad}×{info.short}
              </div>
              <div className="flex-1 flex gap-2">
                <button
                  onClick={() => onTogglePedido(cliente.id, p.id, "entregado")}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border transition-all active:scale-95 ${
                    p.entregado
                      ? "bg-[#7A8B5C] text-white border-[#7A8B5C]"
                      : "bg-white text-[#8a6d4a] border-[#E8DCC4]"
                  }`}
                >
                  <Truck size={13} /> {p.entregado ? "Entregado" : "Entregar"}
                </button>
                <button
                  onClick={() => onTogglePedido(cliente.id, p.id, "pagado")}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border transition-all active:scale-95 ${
                    p.pagado
                      ? "bg-[#C77B2C] text-white border-[#C77B2C]"
                      : "bg-white text-[#8a6d4a] border-[#E8DCC4]"
                  }`}
                >
                  <Wallet size={13} /> {p.pagado ? "Pagado" : "Cobrar"}
                </button>
              </div>
              <button
                onClick={() => onEliminarPedido(cliente.id, p.id)}
                className="text-[#D6C8AA] shrink-0 active:scale-90 transition-transform"
                aria-label="Quitar pedido"
              >
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============ VISTA: RESUMEN POR DÍA ============
function ResumenVista({ resumenPorDia, historial, precios, onVolver, onEditarPrecios }: any) {
  const precioSinConfigurar = TIPOS.some((t) => !precios[t.id]);

  return (
    <div className="max-w-md mx-auto px-5 pt-6 pb-10">
      <div className="flex items-center justify-between mb-5">
        <button onClick={onVolver} className="flex items-center gap-1.5 text-[#8a6d4a] text-sm active:scale-95 transition-transform">
          <ArrowLeft size={16} /> Volver
        </button>
        <button
          onClick={onEditarPrecios}
          className="flex items-center gap-1.5 text-[#C77B2C] text-sm font-semibold active:scale-95 transition-transform"
        >
          <Pencil size={14} /> Ajustes/Precios
        </button>
      </div>

      <h2 className="font-display text-2xl font-bold mb-1">Resumen por día</h2>
      <p className="text-[#8a6d4a] text-sm mb-5">Maples pedidos y ganancia de cada jornada.</p>

      {precioSinConfigurar && (
        <button
          onClick={onEditarPrecios}
          className="w-full bg-[#FBEFD9] border border-[#E8C9A0] rounded-xl px-4 py-3 text-xs text-[#8a6d4a] mb-5 text-left active:scale-98 transition-transform"
        >
          Todavía no configuraste el precio de algún tipo de maple, así que la ganancia puede salir
          incompleta. Tocá aquí para configurarlos.
        </button>
      )}

      {resumenPorDia.length === 0 && (
        <p className="text-sm text-[#B0A188] py-10 text-center">
          Todavía no hay pedidos cargados para mostrar un resumen.
        </p>
      )}

      <div className="flex flex-col gap-3">
        {resumenPorDia.map((dia: any) => (
          <div key={dia.fecha} className="bg-white border border-[#E8DCC4] rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="font-display font-bold text-[15px]">{formatFecha(dia.fecha)}</span>
              <span className="text-xs text-[#B0A188]">{dia.pedidos} pedido{dia.pedidos !== 1 ? "s" : ""}</span>
            </div>

            <div className="flex gap-2 mb-3 flex-wrap">
              {TIPOS.map((t) =>
                dia.porTipo[t.id] > 0 ? (
                  <span
                    key={t.id}
                    className="text-xs font-semibold px-2 py-1 rounded-lg"
                    style={{ backgroundColor: t.color + "1f", color: t.color }}
                  >
                    {dia.porTipo[t.id]}×{t.short}
                  </span>
                ) : null
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#F2E9D6]">
              <span className="text-xs text-[#8a6d4a]">
                Total: <strong className="text-[#3A2E22]">{dia.totalMaples} maples</strong>
              </span>
              <span className="font-display font-bold text-lg text-[#7A8B5C]">
                {formatMoneda(dia.ganancia)}
              </span>
            </div>
          </div>
        ))}
      </div>

      {resumenPorDia.length > 0 && (
        <div className="mt-5 bg-[#3A2E22] rounded-2xl p-4 flex items-center justify-between">
          <span className="text-[#C9B79A] text-sm">Ganancia total acumulada</span>
          <span className="font-display font-bold text-xl text-[#E8C9A0]">
            {formatMoneda(resumenPorDia.reduce((acc: number, d: any) => acc + d.ganancia, 0))}
          </span>
        </div>
      )}

      {/* Historial Semanal Archivadas */}
      {historial.length > 0 && (
        <div className="mt-8">
          <h3 className="font-display text-lg font-bold mb-1 text-[#3A2E22]">Historial Semanal</h3>
          <p className="text-[#8a6d4a] text-xs mb-4">Registro de ganancias de semanas anteriores.</p>
          <div className="flex flex-col gap-3">
            {historial.map((sem: any) => (
              <div key={sem.id} className="bg-white border border-[#E8DCC4] rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display font-bold text-sm text-[#5c4a35]">Semana del {formatFecha(sem.fecha)}</span>
                  <span className="text-[11px] text-[#B0A188]">{sem.pedidos} pedidos</span>
                </div>
                <div className="flex gap-2 mb-2 flex-wrap">
                  {TIPOS.map((t) =>
                    sem.porTipo[t.id] > 0 ? (
                      <span
                        key={t.id}
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
                        style={{ backgroundColor: t.color + "1f", color: t.color }}
                      >
                        {sem.porTipo[t.id]}×{t.short}
                      </span>
                    ) : null
                  )}
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-[#F2E9D6] text-xs">
                  <span className="text-[#8a6d4a]">Total: {sem.totalMaples} maples</span>
                  <span className="font-semibold text-[#7A8B5C]">{formatMoneda(sem.ganancia)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============ VISTA: CONFIGURAR PRECIOS Y AJUSTES ============
function PreciosVista({ precios, onGuardar, onVolver, onExportar, onImportar }: any) {
  const [valores, setValores] = useState({
    ms: precios.ms || "",
    m1: precios.m1 || "",
    m2: precios.m2 || "",
  });
  const [guardado, setGuardado] = useState(false);

  function handleGuardar() {
    onGuardar({
      ms: Number(valores.ms) || 0,
      m1: Number(valores.m1) || 0,
      m2: Number(valores.m2) || 0,
    });
    setGuardado(true);
    setTimeout(() => setGuardado(false), 1500);
  }

  return (
    <div className="max-w-md mx-auto px-5 pt-6 pb-10">
      <button onClick={onVolver} className="flex items-center gap-1.5 text-[#8a6d4a] text-sm mb-5 active:scale-95 transition-transform">
        <ArrowLeft size={16} /> Volver al resumen
      </button>

      <h2 className="font-display text-2xl font-bold mb-1">Ajustes del Reparto</h2>
      <p className="text-[#8a6d4a] text-sm mb-6">
        Configura los precios de cada maple o gestiona tu base de datos.
      </p>

      {/* Precios */}
      <div className="flex flex-col gap-4">
        {TIPOS.map((t) => (
          <div key={t.id}>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#5c4a35] mb-1.5 uppercase tracking-wide">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: t.color }}
              />
              Maple {t.label}
            </label>
            <div className="flex items-center bg-white border border-[#E8DCC4] rounded-xl px-4">
              <span className="text-[#B0A188] text-sm mr-1.5">$</span>
              <input
                value={valores[t.id as keyof typeof valores]}
                onChange={(e) =>
                  setValores((v) => ({ ...v, [t.id]: e.target.value.replace(/[^0-9]/g, "") }))
                }
                placeholder="0"
                inputMode="numeric"
                className="flex-1 bg-transparent outline-none text-sm py-3"
              />
              <span className="text-[#B0A188] text-xs">por maple</span>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={handleGuardar}
        className="w-full py-3.5 rounded-xl bg-[#C77B2C] text-white font-semibold text-sm mt-7 active:scale-[0.98] transition-transform"
      >
        {guardado ? "¡Guardado!" : "Guardar precios"}
      </button>

      {/* Backup */}
      <div className="mt-8 pt-6 border-t border-[#E8DCC4]">
        <h3 className="font-display text-lg font-bold mb-1 text-[#3A2E22]">Copia de Seguridad</h3>
        <p className="text-[#8a6d4a] text-xs mb-4">Exporta o importa todos los datos para no perderlos.</p>
        <div className="flex gap-2">
          <button
            onClick={onExportar}
            className="flex-1 py-2.5 rounded-xl border border-[#C77B2C] text-[#C77B2C] text-xs font-semibold active:scale-95 transition-all hover:bg-[#C77B2C] hover:text-white"
          >
            Exportar JSON
          </button>
          <label className="flex-1 py-2.5 rounded-xl border border-[#8a6d4a] text-[#8a6d4a] text-xs font-semibold text-center cursor-pointer active:scale-95 transition-all hover:bg-[#8a6d4a] hover:text-white">
            Importar JSON
            <input type="file" accept=".json" onChange={onImportar} className="hidden" />
          </label>
        </div>
      </div>
    </div>
  );
}
