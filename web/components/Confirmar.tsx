"use client";

import { useEffect, useState } from "react";

type Props = {
  titulo: string;
  mensaje: string;
  textoBoton?: string;
  alConfirmar: () => Promise<void>;
  alCancelar: () => void;
  children?: React.ReactNode; // contenido extra, por ejemplo un campo de contraseña
};

// Ventana para confirmar algo peligroso (como borrar) sin usar el confirm() del navegador.
export default function Confirmar({ titulo, mensaje, textoBoton = "Borrar", alConfirmar, alCancelar, children }: Props) {
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // La tecla Escape cierra la ventana, como en cualquier diálogo.
  useEffect(() => {
    function alPulsar(e: KeyboardEvent) {
      if (e.key === "Escape") alCancelar();
    }
    window.addEventListener("keydown", alPulsar);
    return () => window.removeEventListener("keydown", alPulsar);
  }, [alCancelar]);

  async function confirmar() {
    setTrabajando(true);
    setError(null);
    try {
      await alConfirmar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal");
      setTrabajando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={alCancelar}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirmar-titulo"
        className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirmar-titulo" className="text-lg font-semibold">{titulo}</h2>
        <p className="text-neutral-700">{mensaje}</p>
        {children}
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <div className="flex justify-end gap-2">
          <button onClick={alCancelar} className="px-4 py-2 rounded-lg text-neutral-700 hover:bg-neutral-100">
            Cancelar
          </button>
          <button
            onClick={confirmar}
            disabled={trabajando}
            autoFocus
            className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
          >
            {trabajando ? "Borrando..." : textoBoton}
          </button>
        </div>
      </div>
    </div>
  );
}