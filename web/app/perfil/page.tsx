"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Confirmar from "@/components/Confirmar";
import Navegacion from "@/components/Navegacion";
import { api, API_URL, cerrarSesion, ErrorApi, obtenerToken, type Perfil } from "@/lib/api";
import { bonita } from "@/lib/fechas";

const JSON_HEADERS = { "Content-Type": "application/json" };

export default function PaginaPerfil() {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [borrando, setBorrando] = useState(false);
  const [passwordBorrar, setPasswordBorrar] = useState("");
  const [errorFoto, setErrorFoto] = useState<string | null>(null);

  useEffect(() => {
    if (!obtenerToken()) {
      router.replace("/login");
      return;
    }
    api<Perfil>("/perfil")
      .then(setPerfil)
      .catch((err) => {
        if (err instanceof ErrorApi && err.status === 401) {
          cerrarSesion();
          router.replace("/login");
        }
      });
  }, [router]);

  async function cambiarFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = ""; // así puedes volver a elegir la misma foto si quieres
    if (!archivo) return;
    setErrorFoto(null);
    const datos = new FormData();
    datos.append("foto", archivo);
    try {
      setPerfil(await api<Perfil>("/perfil/foto", { method: "PUT", body: datos }));
    } catch (err) {
      setErrorFoto(err instanceof Error ? err.message : "No se pudo subir la foto");
    }
  }

  async function quitarFoto() {
    setPerfil(await api<Perfil>("/perfil/foto", { method: "DELETE" }));
  }

  async function borrarCuenta() {
    await api("/perfil/borrar", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ password: passwordBorrar }),
    });
    cerrarSesion();
    router.replace("/login");
  }

  if (!perfil) {
    return (
      <main className="min-h-screen p-4">
        <div className="max-w-2xl mx-auto space-y-6">
          <Navegacion />
          <p className="text-neutral-600">Cargando...</p>
        </div>
      </main>
    );
  }

  const inicial = (perfil.nombre ?? perfil.email)[0].toUpperCase();

  return (
    <main className="min-h-screen p-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <Navegacion />

        {/* Cabecera con la foto */}
        <section className="bg-white rounded-2xl shadow p-5 flex items-center gap-5">
          {perfil.foto_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`${API_URL}${perfil.foto_url}`} alt="Tu foto" className="w-20 h-20 rounded-full object-cover bg-neutral-100" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-neutral-900 text-white flex items-center justify-center text-3xl font-semibold">
              {inicial}
            </div>
          )}
          <div className="space-y-1">
            <h1 className="text-xl font-semibold">{perfil.nombre ?? "Sin nombre"}</h1>
            <p className="text-neutral-600 text-sm">{perfil.email}</p>
            <p className="text-neutral-500 text-xs">En Armari desde el {bonita(perfil.creado_en.slice(0, 10))}</p>
            <div className="flex gap-3 text-sm pt-1">
              {/* El <input type="file"> va escondido dentro del <label>: al pulsar el texto se abre el selector. */}
              <label className="underline cursor-pointer">
                Cambiar foto
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={cambiarFoto} className="hidden" />
              </label>
              {perfil.foto_url && (
                <button onClick={quitarFoto} className="text-red-600">Quitar foto</button>
              )}
            </div>
            {errorFoto && <p className="text-red-600 text-sm">{errorFoto}</p>}
          </div>
        </section>

        <h2 className="font-semibold text-lg">Perfil</h2>

        <Seccion
          titulo="Nombre"
          boton="Guardar nombre"
          alEnviar={async (f) => {
            setPerfil(
              await api<Perfil>("/perfil", {
                method: "PUT",
                headers: JSON_HEADERS,
                body: JSON.stringify({ nombre: f.get("nombre"), dias_olvidada: perfil.dias_olvidada }),
              }),
            );
            return "Nombre guardado";
          }}
        >
          <input name="nombre" defaultValue={perfil.nombre ?? ""} placeholder="Tu nombre" className={CAMPO} />
        </Seccion>

        <Seccion
          titulo="Email"
          descripcion="Por seguridad, escribe tu contraseña para cambiarlo."
          boton="Cambiar email"
          limpiar
          alEnviar={async (f) => {
            setPerfil(
              await api<Perfil>("/perfil/email", {
                method: "PUT",
                headers: JSON_HEADERS,
                body: JSON.stringify({ email: f.get("email"), password: f.get("password") }),
              }),
            );
            return "Email cambiado";
          }}
        >
          <input name="email" type="email" required placeholder="Nuevo email" className={CAMPO} />
          <input name="password" type="password" required placeholder="Tu contraseña" autoComplete="current-password" className={CAMPO} />
        </Seccion>

        <Seccion
          titulo="Contraseña"
          boton="Cambiar contraseña"
          limpiar
          alEnviar={async (f) => {
            if (f.get("nueva") !== f.get("repetir")) throw new Error("Las contraseñas nuevas no coinciden");
            await api("/perfil/password", {
              method: "PUT",
              headers: JSON_HEADERS,
              body: JSON.stringify({ actual: f.get("actual"), nueva: f.get("nueva") }),
            });
            return "Contraseña cambiada";
          }}
        >
          <input name="actual" type="password" required placeholder="Contraseña actual" autoComplete="current-password" className={CAMPO} />
          <input name="nueva" type="password" required minLength={8} placeholder="Nueva (mínimo 8)" autoComplete="new-password" className={CAMPO} />
          <input name="repetir" type="password" required minLength={8} placeholder="Repite la nueva" autoComplete="new-password" className={CAMPO} />
        </Seccion>

        <h2 className="font-semibold text-lg">Configuración</h2>

        <Seccion
          titulo="Prendas olvidadas"
          descripcion="En Estadísticas, una prenda cuenta como olvidada si llevas estos días o más sin ponértela."
          boton="Guardar"
          alEnviar={async (f) => {
            setPerfil(
              await api<Perfil>("/perfil", {
                method: "PUT",
                headers: JSON_HEADERS,
                body: JSON.stringify({ nombre: perfil.nombre, dias_olvidada: Number(f.get("dias")) }),
              }),
            );
            return "Guardado";
          }}
        >
          <label className="flex items-center gap-2">
            <input name="dias" type="number" min={1} max={365} required defaultValue={perfil.dias_olvidada} className="w-24 border border-neutral-300 rounded-lg px-3 py-2" />
            días
          </label>
        </Seccion>

        <section className="bg-white rounded-2xl shadow p-5 space-y-3 border border-red-200">
          <h3 className="font-semibold text-red-700">Borrar cuenta</h3>
          <p className="text-sm text-neutral-700">
            Se borran para siempre tus prendas, fotos, outfits y todo tu historial. No se puede deshacer.
          </p>
          <button onClick={() => setBorrando(true)} className="bg-red-600 text-white rounded-lg px-4 py-2 hover:bg-red-700">
            Borrar mi cuenta
          </button>
        </section>
      </div>

      {borrando && (
        <Confirmar
          titulo="¿Borrar tu cuenta?"
          mensaje="Escribe tu contraseña para confirmar. Esto no se puede deshacer."
          textoBoton="Borrar cuenta"
          alConfirmar={borrarCuenta}
          alCancelar={() => {
            setBorrando(false);
            setPasswordBorrar("");
          }}
        >
          <input
            type="password"
            value={passwordBorrar}
            onChange={(e) => setPasswordBorrar(e.target.value)}
            placeholder="Tu contraseña"
            autoComplete="current-password"
            className={CAMPO}
          />
        </Confirmar>
      )}
    </main>
  );
}

const CAMPO = "w-full border border-neutral-300 rounded-lg px-3 py-2";

// Una tarjeta con su propio formulario, mensaje de "guardado" y error.
// alEnviar recibe los campos y devuelve el texto de éxito (o lanza un error).
function Seccion(props: {
  titulo: string;
  descripcion?: string;
  boton: string;
  limpiar?: boolean; // vaciar los campos al terminar (para contraseñas)
  alEnviar: (campos: FormData) => Promise<string>;
  children: React.ReactNode;
}) {
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    setMensaje(null);
    setError(null);
    setEnviando(true);
    try {
      setMensaje(await props.alEnviar(new FormData(formulario)));
      if (props.limpiar) formulario.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="bg-white rounded-2xl shadow p-5 space-y-3">
      <h3 className="font-semibold">{props.titulo}</h3>
      {props.descripcion && <p className="text-sm text-neutral-600">{props.descripcion}</p>}
      {props.children}
      <div className="flex items-center gap-3">
        <button disabled={enviando} className="bg-neutral-900 text-white rounded-lg px-4 py-2 disabled:opacity-50">
          {enviando ? "Guardando..." : props.boton}
        </button>
        {mensaje && <p className="text-emerald-700 text-sm">✓ {mensaje}</p>}
        {error && <p className="text-red-600 text-sm">{error}</p>}
      </div>
    </form>
  );
}