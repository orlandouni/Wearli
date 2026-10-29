"use client";

import { useCallback, useEffect, useState } from "react";
import CalendarioUso from "@/components/CalendarioUso";
import { IconoBorrar, IconoEditar } from "@/components/Iconos";
import { api, type Historial } from "@/lib/api";
import { bonita, diasDesde, hoy } from "@/lib/fechas";

type Props = {
  tipo: "prenda" | "outfit";
  id: string;
  titulo: string;
  alCerrar: () => void;
  children: React.ReactNode; // la foto de la prenda o la vista del outfit
  // Opcionales: si no se pasan, no salen los botones (por ejemplo en Estadísticas).
  alEditar?: () => void;
  alBorrar?: () => void;
};

// Ventana con el historial de uso de una prenda o un outfit, y el botón para apuntar que te lo pusiste.
export default function DetalleUso({ tipo, id, titulo, alCerrar, children, alEditar, alBorrar }: Props) {
  const [historial, setHistorial] = useState<Historial | null>(null);
  const [fecha, setFecha] = useState(hoy());
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);

  const ruta = tipo === "prenda" ? `/prendas/${id}/usos` : `/outfits/${id}/usos`;

  const cargar = useCallback(() => {
    api<Historial>(ruta).then(setHistorial).catch(() => setError("No se pudo cargar el historial"));
  }, [ruta]);

  useEffect(cargar, [cargar]);

  async function apuntar() {
    setError(null);
    try {
      await api("/usos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fecha,
          nota: nota || null,
          ...(tipo === "prenda" ? { prenda_ids: [id] } : { outfit_id: id }),
        }),
      });
      setNota("");
      cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    }
  }

  async function quitar(usoId: string) {
    await api(`/usos/${usoId}`, { method: "DELETE" });
    cargar();
  }

  const dias = historial?.ultima_vez ? diasDesde(historial.ultima_vez) : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={alCerrar}>
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-28 shrink-0 flex justify-center">{children}</div>
            <div>
              <h2 className="text-xl font-semibold capitalize">{titulo}</h2>
              {historial && (
                <p className="text-neutral-700">
                  {historial.total === 0
                    ? "Aún no te lo has puesto"
                    : `Te lo has puesto ${historial.total} ${historial.total === 1 ? "vez" : "veces"}`}
                </p>
              )}
              {dias !== null && (
                <p className="text-sm text-neutral-600">
                  Última vez: {dias === 0 ? "hoy" : dias === 1 ? "ayer" : `hace ${dias} días`}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {alEditar && (
              <button onClick={alEditar} className="p-2 rounded-full text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900" aria-label="Editar" title="Editar">
                <IconoEditar />
              </button>
            )}
            {alBorrar && (
              <button onClick={alBorrar} className="p-2 rounded-full text-red-600 hover:bg-red-50" aria-label="Borrar" title="Borrar">
                <IconoBorrar />
              </button>
            )}
            <button onClick={alCerrar} className="p-2 text-2xl leading-none text-neutral-500 hover:text-neutral-900" aria-label="Cerrar">
              ×
            </button>
          </div>
        </div>

        {historial && <CalendarioUso dias={historial.dias} />}

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fecha}
            max={hoy()}
            onChange={(e) => setFecha(e.target.value)}
            className="border border-neutral-300 rounded-lg px-2 py-2"
          />
          <input
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Nota (opcional)"
            className="flex-1 min-w-40 border border-neutral-300 rounded-lg px-2 py-2"
          />
          <button onClick={apuntar} className="bg-neutral-900 text-white rounded-lg px-4 py-2">
            Me lo puse
          </button>
        </div>
        {error && <p className="text-red-600 text-sm">{error}</p>}

        {historial && historial.recientes.length > 0 && (
          <div>
            <p className="text-sm font-medium text-neutral-700 mb-1">Últimas veces</p>
            <ul className="divide-y divide-neutral-200">
              {historial.recientes.map((u) => (
                <li key={u.id} className="flex items-center justify-between py-1.5 text-sm">
                  <span>
                    {bonita(u.fecha)}
                    {u.nota && <span className="text-neutral-600"> · {u.nota}</span>}
                  </span>
                  <button onClick={() => quitar(u.id)} className="text-red-600 text-xs">Quitar</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
