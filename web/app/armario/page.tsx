"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
    if (!confirm("¿Borrar esta prenda?")) return;
    await api(`/prendas/${id}`, { method: "DELETE" });
    setPrendas((actuales) => actuales.filter((p) => p.id !== id));
  }

  return (
    <main className="min-h-screen p-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <Navegacion />

        <div className="grid md:grid-cols-[320px_1fr] gap-6 items-start">
          <FormularioPrenda alCrear={(p) => setPrendas((actuales) => [p, ...actuales])} />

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
                  <li key={p.id} className="bg-white rounded-2xl shadow overflow-hidden">
                    <button onClick={() => setDetalle(p)} className="block w-full" title="Ver cuándo te la pusiste">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`${API_URL}${p.foto_url}`} alt={p.nombre ?? p.categoria} className="w-full aspect-square object-contain bg-neutral-100 mix-blend-multiply" />
                    </button>
                    <div className="p-3 space-y-1">
                      <p className="font-medium capitalize">{p.nombre ?? p.categoria}</p>
                      <p className="text-xs text-neutral-600">
                        {[p.color, ...p.climas, ...p.ocasiones].filter(Boolean).join(" · ")}
                      </p>
                      <button onClick={() => borrar(p.id)} className="text-xs text-red-600">Borrar</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {detalle && (
        <DetalleUso tipo="prenda" id={detalle.id} titulo={detalle.nombre ?? detalle.categoria} alCerrar={() => setDetalle(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${API_URL}${detalle.foto_url}`} alt={detalle.categoria} className="w-28 h-28 object-contain mix-blend-multiply" />
        </DetalleUso>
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