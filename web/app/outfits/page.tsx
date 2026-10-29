"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Confirmar from "@/components/Confirmar";
import DetalleUso from "@/components/DetalleUso";
import Navegacion from "@/components/Navegacion";
import VistaOutfit from "@/components/VistaOutfit";
import { api, API_URL, cerrarSesion, ErrorApi, obtenerToken, type Outfit, type Prenda } from "@/lib/api";
import { CLIMAS, OCASIONES, ZONAS, zonaDe } from "@/lib/opciones";

export default function PaginaOutfits() {
  const router = useRouter();
  const [prendas, setPrendas] = useState<Prenda[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [detalle, setDetalle] = useState<Outfit | null>(null);
  const [editando, setEditando] = useState<Outfit | null>(null);
  const [porBorrar, setPorBorrar] = useState<Outfit | null>(null);

  useEffect(() => {
    if (!obtenerToken()) {
      router.replace("/login");
      return;
    }
    Promise.all([api<Prenda[]>("/prendas"), api<Outfit[]>("/outfits")])
      .then(([p, o]) => {
        setPrendas(p);
        setOutfits(o);
      })
      .catch((err) => {
        if (err instanceof ErrorApi && err.status === 401) {
          cerrarSesion();
          router.replace("/login");
        }
      });
  }, [router]);

  // Una prenda por zona (excepto accesorios): elegir otra de la misma zona reemplaza a la anterior.
  function alternar(prenda: Prenda) {
    const zona = zonaDe(prenda.categoria);
    setElegidas((actuales) => {
      if (actuales.includes(prenda.id)) return actuales.filter((id) => id !== prenda.id);
      if (zona === "accesorios") return [...actuales, prenda.id];
      const sinMismaZona = actuales.filter((id) => {
        const otra = prendas.find((p) => p.id === id);
        return otra && zonaDe(otra.categoria) !== zona;
      });
      return [...sinMismaZona, prenda.id];
    });
  }

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Guardamos el formulario antes del await: después React ya no da acceso a e.currentTarget.
    const elemento = e.currentTarget;
    const formulario = new FormData(elemento);
    setError(null);
    setGuardando(true);
    try {
      const outfit = await api<Outfit>(editando ? `/outfits/${editando.id}` : "/outfits", {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: formulario.get("nombre") || null,
          prenda_ids: elegidas,
          climas: formulario.getAll("climas"),
          ocasiones: formulario.getAll("ocasiones"),
        }),
      });
      setOutfits((actuales) =>
        editando ? actuales.map((o) => (o.id === outfit.id ? outfit : o)) : [outfit, ...actuales],
      );
      setElegidas([]);
      setEditando(null);
      elemento.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(id: string) {
    await api(`/outfits/${id}`, { method: "DELETE" });
    setOutfits((actuales) => actuales.filter((o) => o.id !== id));
    if (editando?.id === id) cancelarEdicion();
    setPorBorrar(null);
    setDetalle(null);
  }

  // Editar = cargar el outfit en el mismo armador de arriba.
  function editar(outfit: Outfit) {
    setEditando(outfit);
    setElegidas(outfit.prendas.map((p) => p.id));
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelarEdicion() {
    setEditando(null);
    setElegidas([]);
  }

  const seleccion = prendas.filter((p) => elegidas.includes(p.id));

  return (
    <main className="min-h-screen p-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <Navegacion />

        <section className="grid md:grid-cols-[1fr_280px] gap-6 items-start">
          {/* Selector de prendas por zona */}
          <div className="bg-white rounded-2xl shadow p-4 space-y-4">
            <h2 className="font-semibold text-lg">{editando ? `Editando: ${editando.nombre ?? "outfit sin nombre"}` : "Arma tu outfit"}</h2>
            {prendas.length === 0 && (
              <p className="text-neutral-600">Primero sube prendas en Mi armario.</p>
            )}
            {ZONAS.map((zona) => (
              <SelectorZona
                key={zona.id}
                nombre={zona.nombre}
                prendas={prendas.filter((p) => zonaDe(p.categoria) === zona.id)}
                elegidas={elegidas}
                alElegir={alternar}
              />
            ))}
          </div>

          {/* Vista previa + guardar */}
          {/* key: al cambiar de outfit, React crea el formulario de nuevo y toma los valores iniciales. */}
          <form key={editando?.id ?? "nuevo"} onSubmit={guardar} className="bg-white rounded-2xl shadow p-4 space-y-3 md:sticky md:top-4">
            <div className="min-h-72 flex items-start justify-center rounded-xl bg-neutral-100 py-4">
              {seleccion.length > 0 ? (
                <VistaOutfit prendas={seleccion} />
              ) : (
                <p className="text-sm text-neutral-500 self-center">Elige prendas para verlas aquí</p>
              )}
            </div>
            <input name="nombre" placeholder="Nombre del outfit" defaultValue={editando?.nombre ?? ""} className="w-full border border-neutral-300 rounded-lg px-3 py-2" />
            <Casillas nombre="climas" opciones={CLIMAS} marcadas={editando?.climas} />
            <Casillas nombre="ocasiones" opciones={OCASIONES} marcadas={editando?.ocasiones} />
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <button
              disabled={guardando || elegidas.length === 0}
              className="w-full bg-neutral-900 text-white rounded-lg py-2 disabled:opacity-40"
            >
              {guardando ? "Guardando..." : editando ? "Guardar cambios" : "Guardar outfit"}
            </button>
            {editando && (
              <button type="button" onClick={cancelarEdicion} className="w-full rounded-lg py-2 text-neutral-700 hover:bg-neutral-100">
                Cancelar edición
              </button>
            )}
          </form>
        </section>

        {/* Outfits guardados */}
        <section className="space-y-3">
          <h2 className="font-semibold text-lg">Mis outfits</h2>
          {outfits.length === 0 ? (
            <p className="text-neutral-600">Aún no has guardado outfits.</p>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {outfits.map((o) => (
                <li key={o.id}>
                  <button
                    onClick={() => setDetalle(o)}
                    className="w-full text-left bg-white rounded-2xl shadow p-3 space-y-2 hover:shadow-md transition-shadow"
                  >
                    <div className="flex justify-center rounded-xl bg-neutral-100 py-3">
                      <VistaOutfit prendas={o.prendas} pequeno />
                    </div>
                    <p className="font-medium">{o.nombre ?? "Sin nombre"}</p>
                    <p className="text-xs text-neutral-600">{[...o.climas, ...o.ocasiones].join(" · ")}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {detalle && (
        <DetalleUso
          tipo="outfit"
          id={detalle.id}
          titulo={detalle.nombre ?? "Outfit"}
          alCerrar={() => setDetalle(null)}
          alEditar={() => {
            editar(detalle);
            setDetalle(null);
          }}
          alBorrar={() => setPorBorrar(detalle)}
        >
          <VistaOutfit prendas={detalle.prendas} pequeno />
        </DetalleUso>
      )}

      {porBorrar && (
        <Confirmar
          titulo={`¿Borrar ${porBorrar.nombre ?? "este outfit"}?`}
          mensaje="Las prendas siguen en tu armario. Los días que lo usaste se quedan en el historial de cada prenda."
          alConfirmar={() => borrar(porBorrar.id)}
          alCancelar={() => setPorBorrar(null)}
        />
      )}
    </main>
  );
}

function SelectorZona(props: {
  nombre: string;
  prendas: Prenda[];
  elegidas: string[];
  alElegir: (p: Prenda) => void;
}) {
  if (props.prendas.length === 0) return null;
  return (
    <div>
      <p className="text-sm font-medium text-neutral-700 mb-1">{props.nombre}</p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {props.prendas.map((p) => {
          const elegida = props.elegidas.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => props.alElegir(p)}
              className={`shrink-0 w-20 h-20 rounded-xl border-2 bg-neutral-50 p-1 ${
                elegida ? "border-neutral-900" : "border-transparent hover:border-neutral-300"
              }`}
              title={p.nombre ?? p.categoria}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${API_URL}${p.foto_url}`} alt={p.categoria} className="w-full h-full object-contain mix-blend-multiply" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Casillas({ nombre, opciones, marcadas }: { nombre: string; opciones: string[]; marcadas?: string[] }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {opciones.map((o) => (
        <label key={o} className="flex items-center gap-1 text-sm text-neutral-800">
          <input type="checkbox" name={nombre} value={o} defaultChecked={marcadas?.includes(o)} />
          {o}
        </label>
      ))}
    </div>
  );
}
