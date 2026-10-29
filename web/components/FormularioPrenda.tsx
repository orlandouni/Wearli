"use client";

import { useState } from "react";
import { api, type Prenda } from "@/lib/api";
import { CATEGORIAS, CLIMAS, OCASIONES } from "@/lib/opciones";

type Props = { alCrear: (prenda: Prenda) => void };

export default function FormularioPrenda({ alCrear }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    setError(null);
    setCargando(true);
    try {
      // FormData lee todos los campos del formulario por su "name", incluida la foto
      // y cada checkbox marcado (varios "climas" = una lista en FastAPI).
      const prenda = await api<Prenda>("/prendas", { method: "POST", body: new FormData(formulario) });
      alCrear(prenda);
      formulario.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la prenda");
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="bg-white rounded-2xl shadow p-4 space-y-3">
      <h2 className="font-semibold">Añadir prenda</h2>

      <input name="foto" type="file" accept="image/jpeg,image/png,image/webp" required className="w-full text-sm" />

      <div className="grid grid-cols-2 gap-2">
        <select name="categoria" required className="border rounded-lg px-2 py-2" defaultValue="">
          <option value="" disabled>Categoría</option>
          {CATEGORIAS.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input name="color" placeholder="Color" className="border rounded-lg px-2 py-2" />
      </div>

      <input name="nombre" placeholder="Nombre (opcional)" className="w-full border rounded-lg px-2 py-2" />

      <Casillas titulo="Clima" nombre="climas" opciones={CLIMAS} />
      <Casillas titulo="Ocasión" nombre="ocasiones" opciones={OCASIONES} />

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <button disabled={cargando} className="w-full bg-black text-white rounded-lg py-2 disabled:opacity-50">
        {cargando ? "Subiendo..." : "Guardar prenda"}
      </button>
    </form>
  );
}

function Casillas({ titulo, nombre, opciones }: { titulo: string; nombre: string; opciones: string[] }) {
  return (
    <fieldset>
      <legend className="text-sm text-neutral-500 mb-1">{titulo}</legend>
      <div className="flex flex-wrap gap-3">
        {opciones.map((o) => (
          <label key={o} className="flex items-center gap-1 text-sm">
            <input type="checkbox" name={nombre} value={o} />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}