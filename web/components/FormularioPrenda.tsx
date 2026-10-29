"use client";

import { useState } from "react";
import { api, type Prenda } from "@/lib/api";
import { CATEGORIAS, CLIMAS, OCASIONES } from "@/lib/opciones";

type Props = {
  alGuardar: (prenda: Prenda) => void;
  // Si llega una prenda, el formulario sirve para editarla en lugar de crear una nueva.
  prenda?: Prenda;
  alCancelar?: () => void;
};

export default function FormularioPrenda({ alGuardar, prenda, alCancelar }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const editando = prenda !== undefined;

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    setError(null);
    setCargando(true);
    try {
      // FormData lee todos los campos del formulario por su "name", incluida la foto
      // y cada checkbox marcado (varios "climas" = una lista en FastAPI).
      const guardada = await api<Prenda>(editando ? `/prendas/${prenda.id}` : "/prendas", {
        method: editando ? "PUT" : "POST",
        body: new FormData(formulario),
      });
      alGuardar(guardada);
      if (!editando) formulario.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la prenda");
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="bg-white rounded-2xl shadow p-4 space-y-3">
      <h2 className="font-semibold">{editando ? "Editar prenda" : "Añadir prenda"}</h2>

      <label className="block text-sm text-neutral-600">
        {editando && "Cambiar foto (opcional)"}
        <input name="foto" type="file" accept="image/jpeg,image/png,image/webp" required={!editando} className="w-full text-sm text-neutral-900" />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <select name="categoria" required className="border border-neutral-300 rounded-lg px-2 py-2" defaultValue={prenda?.categoria ?? ""}>
          <option value="" disabled>Categoría</option>
          {CATEGORIAS.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input name="color" placeholder="Color" defaultValue={prenda?.color ?? ""} className="border border-neutral-300 rounded-lg px-2 py-2" />
      </div>

      <input name="nombre" placeholder="Nombre (opcional)" defaultValue={prenda?.nombre ?? ""} className="w-full border border-neutral-300 rounded-lg px-2 py-2" />

      <Casillas titulo="Clima" nombre="climas" opciones={CLIMAS} marcadas={prenda?.climas} />
      <Casillas titulo="Ocasión" nombre="ocasiones" opciones={OCASIONES} marcadas={prenda?.ocasiones} />

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <div className="flex gap-2">
        {alCancelar && (
          <button type="button" onClick={alCancelar} className="flex-1 rounded-lg py-2 text-neutral-700 hover:bg-neutral-100">
            Cancelar
          </button>
        )}
        <button disabled={cargando} className="flex-1 bg-neutral-900 text-white rounded-lg py-2 disabled:opacity-50">
          {cargando ? "Guardando..." : editando ? "Guardar cambios" : "Guardar prenda"}
        </button>
      </div>
    </form>
  );
}

function Casillas(props: { titulo: string; nombre: string; opciones: string[]; marcadas?: string[] }) {
  return (
    <fieldset>
      <legend className="text-sm text-neutral-600 mb-1">{props.titulo}</legend>
      <div className="flex flex-wrap gap-3">
        {props.opciones.map((o) => (
          <label key={o} className="flex items-center gap-1 text-sm">
            <input type="checkbox" name={props.nombre} value={o} defaultChecked={props.marcadas?.includes(o)} />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}