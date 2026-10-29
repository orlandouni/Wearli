"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Confirmar from "@/components/Confirmar";
import DetalleUso from "@/components/DetalleUso";
import FormularioPrenda from "@/components/FormularioPrenda";
import Navegacion from "@/components/Navegacion";
import { api, API_URL, cerrarSesion, ErrorApi, obtenerToken, type Prenda } from "@/lib/api";
import { CLIMAS, OCASIONES } from "@/lib/opciones";

export default function PaginaArmario() {
  const router = useRouter();
  const [prendas, setPrendas] = useState<Prenda[]>([]);
  const [clima, setClima] = useState("");
  const [ocasion, setOcasion] = useState("");
  const [cargando, setCargando] = useState(true);
  const [detalle, setDetalle] = useState<Prenda | null>(null);
  const [editando, setEditando] = useState<Prenda | null>(null);
  const [porBorrar, setPorBorrar] = useState<Prenda | null>(null);

  // Se ejecuta al abrir la página y cada vez que cambia un filtro.
  useEffect(() => {
    if (!obtenerToken()) {
      router.replace("/login");
      return;
    }
    const filtros = new URLSearchParams();
    if (clima) filtros.set("clima", clima);
    if (ocasion) filtros.set("ocasion", ocasion);

    api<Prenda[]>(`/prendas?${filtros}`)
      .then(setPrendas)
      .catch((err) => {
        // Token caducado o inválido: de vuelta al login.
        if (err instanceof ErrorApi && err.status === 401) {
          cerrarSesion();
          router.replace("/login");
        }
      })
      .finally(() => setCargando(false));
  }, [clima, ocasion, router]);

  async function borrar(id: string) {
    await api(`/prendas/${id}`, { method: "DELETE" });
    setPrendas((actuales) => actuales.filter((p) => p.id !== id));
    setPorBorrar(null);
    setDetalle(null);
  }

  function alEditar(editada: Prenda) {
    setPrendas((actuales) => actuales.map((p) => (p.id === editada.id ? editada : p)));
    setEditando(null);
  }

  return (
    <main className="min-h-screen p-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <Navegacion />

        <div className="grid md:grid-cols-[320px_1fr] gap-6 items-start">
          <FormularioPrenda alGuardar={(p) => setPrendas((actuales) => [p, ...actuales])} />

          <section className="space-y-4">
            <div className="flex gap-2">
              <Filtro valor={clima} alCambiar={setClima} opciones={CLIMAS} todos="Todos los climas" />
              <Filtro valor={ocasion} alCambiar={setOcasion} opciones={OCASIONES} todos="Todas las ocasiones" />
            </div>

            {cargando ? (
              <p className="text-neutral-600">Cargando...</p>
            ) : prendas.length === 0 ? (
              <p className="text-neutral-600">No hay prendas todavía. Sube la primera.</p>
            ) : (
              <ul className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {prendas.map((p) => (
                  <li key={p.id}>
                    {/* Toda la tarjeta es un botón: al tocarla se abre la ventana con el calendario, editar y borrar. */}
                    <button
                      onClick={() => setDetalle(p)}
                      className="w-full text-left bg-white rounded-2xl shadow overflow-hidden hover:shadow-md transition-shadow"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`${API_URL}${p.foto_url}`} alt={p.nombre ?? p.categoria} className="w-full aspect-square object-contain bg-neutral-100 mix-blend-multiply" />
                      <div className="p-3 space-y-1">
                        <p className="font-medium capitalize">{p.nombre ?? p.categoria}</p>
                        <p className="text-xs text-neutral-600">
                          {[p.color, ...p.climas, ...p.ocasiones].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {detalle && (
        <DetalleUso
          tipo="prenda"
          id={detalle.id}
          titulo={detalle.nombre ?? detalle.categoria}
          alCerrar={() => setDetalle(null)}
          alEditar={() => {
            setEditando(detalle);
            setDetalle(null);
          }}
          alBorrar={() => setPorBorrar(detalle)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${API_URL}${detalle.foto_url}`} alt={detalle.categoria} className="w-28 h-28 object-contain mix-blend-multiply" />
        </DetalleUso>
      )}

      {editando && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setEditando(null)}>
          <div className="w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <FormularioPrenda prenda={editando} alGuardar={alEditar} alCancelar={() => setEditando(null)} />
          </div>
        </div>
      )}

      {porBorrar && (
        <Confirmar
          titulo={`¿Borrar ${porBorrar.nombre ?? porBorrar.categoria}?`}
          mensaje="Se borra la foto y su historial de uso. Si estaba en algún outfit, se quita de él (y si el outfit se queda vacío, también se borra)."
          alConfirmar={() => borrar(porBorrar.id)}
          alCancelar={() => setPorBorrar(null)}
        />
      )}
    </main>
  );
}

function Filtro(props: { valor: string; alCambiar: (v: string) => void; opciones: string[]; todos: string }) {
  return (
    <select
      value={props.valor}
      onChange={(e) => props.alCambiar(e.target.value)}
      className="border rounded-lg px-2 py-2 bg-white"
    >
      <option value="">{props.todos}</option>
      {props.opciones.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  );
}
