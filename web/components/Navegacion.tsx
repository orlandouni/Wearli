"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { IconoUsuario } from "@/components/Iconos";
import { cerrarSesion } from "@/lib/api";

const ENLACES = [
  { href: "/armario", texto: "Mi armario" },
  { href: "/outfits", texto: "Outfits" },
  { href: "/estadisticas", texto: "Estadísticas" },
];

export default function Navegacion() {
  const ruta = usePathname();
  const router = useRouter();

  return (
    <header className="flex items-center justify-between">
      <nav className="flex gap-1">
        {ENLACES.map((e) => (
          <Link
            key={e.href}
            href={e.href}
            className={`px-3 py-1.5 rounded-full text-sm font-medium ${
              ruta === e.href ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-200"
            }`}
          >
            {e.texto}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-3">
        <button
          onClick={() => {
            cerrarSesion();
            router.replace("/login");
          }}
          className="text-sm text-neutral-600 underline"
        >
          Cerrar sesión
        </button>
        <Link
          href="/perfil"
          aria-label="Perfil y configuración"
          title="Perfil y configuración"
          className={`p-2 rounded-full ${ruta === "/perfil" ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-200"}`}
        >
          <IconoUsuario />
        </Link>
      </div>
    </header>
  );
}