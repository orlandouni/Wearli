"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { iniciarSesion, registrarse } from "@/lib/api";

export default function PaginaLogin() {
  const router = useRouter();
  const [modo, setModo] = useState<"login" | "registro">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      if (modo === "login") await iniciarSesion(email, password);
      else await registrarse(email, password, nombre);
      router.push("/armario");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal");
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-neutral-50 p-4">
      <form onSubmit={enviar} className="w-full max-w-sm bg-white rounded-2xl shadow p-6 space-y-4">
        <h1 className="text-2xl font-bold">Armari</h1>
        <p className="text-neutral-500">{modo === "login" ? "Inicia sesión" : "Crea tu cuenta"}</p>

        {modo === "registro" && (
          <input
            className="w-full border rounded-lg px-3 py-2"
            placeholder="Nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
        )}
        <input
          className="w-full border rounded-lg px-3 py-2"
          type="email"
          placeholder="Email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className="w-full border rounded-lg px-3 py-2"
          type="password"
          placeholder="Contraseña (mínimo 8)"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <button
          disabled={cargando}
          className="w-full bg-black text-white rounded-lg py-2 disabled:opacity-50"
        >
          {cargando ? "..." : modo === "login" ? "Entrar" : "Registrarme"}
        </button>

        <button
          type="button"
          className="w-full text-sm text-neutral-600 underline"
          onClick={() => setModo(modo === "login" ? "registro" : "login")}
        >
          {modo === "login" ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión"}
        </button>
      </form>
    </main>
  );
}