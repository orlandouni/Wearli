"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import DetalleUso from "@/components/DetalleUso";
import Navegacion from "@/components/Navegacion";
import { api, API_URL, cerrarSesion, ErrorApi, obtenerToken, type Estadisticas, type Prenda } from "@/lib/api";

export default function PaginaEstadisticas() {
  const router = useRouter();
  const [datos, setDatos] = useState<Estadisticas | null>(null);
  const [detalle, setDetalle] = useState<Prenda | null>(null);

  const cargar = useCallback(() => {
    api<Estadisticas>("/estadisticas")
      .then(setDatos)
      .catch((err) => {
        if (err instanceof ErrorApi && err.status === 401) {
          cerrarSesion();
          router.replace("/login");
        }
      });
  }, [router]);

  useEffect(() => {
    if (!obtenerToken()) {
      router.replace("/login");
      return;
    }
    cargar();
  }, [cargar, router]);

  if (!datos) {
    return (
      <main className="min-h-screen p-4">
        <div className="max-w-5xl mx-auto space-y-6">
          <Navegacion />
          <p className="text-neutral-600">Cargando...</p>
        </div>
      </main>
    );
  }

  const maxVeces = Math.max(1, ...datos.mas_usadas.map((p) => p.veces));
  const maxUsosCategoria = Math.max(1, ...datos.por_categoria.map((c) => c.usos));

  return (
    <main className="min-h-screen p-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <Navegacion />

        <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Cifra valor={datos.total_prendas} texto="prendas" />
          <Cifra valor={datos.total_outfits} texto="outfits" />
          <Cifra valor={datos.dias_registrados} texto="días registrados" />
          <Cifra valor={datos.nunca_usadas} texto="nunca usadas" />
        </section>

        <div className="grid md:grid-cols-2 gap-6 items-start">
          <section className="bg-white rounded-2xl shadow p-4 space-y-3">
            <h2 className="font-semibold text-lg">Las que más usas</h2>
            {datos.mas_usadas.length === 0 ? (
              <p className="text-neutral-600 text-sm">Apunta lo que te pones para ver aquí tus favoritas.</p>
            ) : (
              <ul className="space-y-2">
                {datos.mas_usadas.map((p) => (
                  <li key={p.prenda.id}>
                    <button onClick={() => setDetalle(p.prenda)} className="w-full flex items-center gap-3 text-left">
                      <Foto prenda={p.prenda} />
                      <div className="flex-1">
                        <p className="text-sm font-medium capitalize">{p.prenda.nombre ?? p.prenda.categoria}</p>
                        <div className="h-2 rounded-full bg-neutral-200">
                          <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${(p.veces / maxVeces) * 100}%` }} />
                        </div>
                      </div>
                      <span className="text-sm text-neutral-700 w-16 text-right">
                        {p.veces} {p.veces === 1 ? "vez" : "veces"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white rounded-2xl shadow p-4 space-y-3">
            <h2 className="font-semibold text-lg">Olvidadas</h2>
            <p className="text-sm text-neutral-600">Nunca usadas o {datos.dias_olvidada} días o más sin ponértelas.</p>
            {datos.olvidadas.length === 0 ? (
              <p className="text-neutral-600 text-sm">Ninguna. Estás usando todo tu armario.</p>
            ) : (
              <ul className="grid grid-cols-4 gap-3">
                {datos.olvidadas.map((p) => (
                  <li key={p.prenda.id}>
                    <button onClick={() => setDetalle(p.prenda)} className="w-full text-center">
                      <Foto prenda={p.prenda} grande />
                      <p className="text-xs text-neutral-700 mt-1">
                        {p.dias_sin_usar === null ? "Nunca" : `Hace ${p.dias_sin_usar} días`}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="bg-white rounded-2xl shadow p-4 space-y-3">
          <h2 className="font-semibold text-lg">Por categoría</h2>
          <ul className="space-y-2">
            {datos.por_categoria.map((c) => (
              <li key={c.categoria} className="flex items-center gap-3 text-sm">
                <span className="w-24 capitalize">{c.categoria}</span>
                <div className="flex-1 h-2 rounded-full bg-neutral-200">
                  <div className="h-2 rounded-full bg-neutral-800" style={{ width: `${(c.usos / maxUsosCategoria) * 100}%` }} />
                </div>
                <span className="w-40 text-right text-neutral-700">
                  {c.prendas} {c.prendas === 1 ? "prenda" : "prendas"} · {c.usos} {c.usos === 1 ? "uso" : "usos"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {detalle && (
        <DetalleUso
          tipo="prenda"
          id={detalle.id}
          titulo={detalle.nombre ?? detalle.categoria}
          alCerrar={() => {
            setDetalle(null);
            cargar(); // por si apuntaste un uso desde la ventana
          }}
        >
          <Foto prenda={detalle} grande />
        </DetalleUso>
      )}
    </main>
  );
}

function Cifra({ valor, texto }: { valor: number; texto: string }) {
  return (
    <div className="bg-white rounded-2xl shadow p-4">
      <p className="text-3xl font-bold">{valor}</p>
      <p className="text-sm text-neutral-600">{texto}</p>
    </div>
  );
}

function Foto({ prenda, grande = false }: { prenda: Prenda; grande?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${API_URL}${prenda.foto_url}`}
      alt={prenda.categoria}
      className={`${grande ? "w-full aspect-square" : "w-12 h-12"} object-contain bg-neutral-100 rounded-lg mix-blend-multiply`}
    />
  );
}