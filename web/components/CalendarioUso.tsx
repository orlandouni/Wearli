"use client";

import { useEffect, useRef } from "react";
import { aTexto, bonita } from "@/lib/fechas";

const SEMANAS = 53;
const DIAS_SEMANA = ["L", "", "X", "", "V", "", "D"];

function color(veces: number) {
  if (veces === 0) return "bg-neutral-200";
  if (veces === 1) return "bg-emerald-300";
  if (veces === 2) return "bg-emerald-500";
  return "bg-emerald-700";
}

type Props = { dias: { fecha: string; veces: number }[] };

// Calendario estilo GitHub: una columna por semana (lunes arriba), el último año, hoy a la derecha.
export default function CalendarioUso({ dias }: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const vecesPorFecha = new Map(dias.map((d) => [d.fecha, d.veces]));

  // Empezamos en el lunes de hace 52 semanas.
  const hoy = new Date();
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 7 * (SEMANAS - 1));
  const diaSemana = (inicio.getDay() + 6) % 7; // 0 = lunes
  inicio.setDate(inicio.getDate() - diaSemana);

  const semanas: { fecha: string; futuro: boolean }[][] = [];
  for (let s = 0; s < SEMANAS; s++) {
    const semana = [];
    for (let d = 0; d < 7; d++) {
      const fecha = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + s * 7 + d);
      semana.push({ fecha: aTexto(fecha), futuro: fecha > hoy });
    }
    semanas.push(semana);
  }

  // Al abrir, mostrar la parte de hoy (la derecha) si no cabe todo.
  useEffect(() => {
    if (contenedor.current) contenedor.current.scrollLeft = contenedor.current.scrollWidth;
  }, []);

  return (
    <div ref={contenedor} className="overflow-x-auto">
      <div className="inline-flex gap-[3px]">
        <div className="flex flex-col gap-[3px] pt-4 pr-1 text-[10px] text-neutral-500">
          {DIAS_SEMANA.map((d, i) => (
            <span key={i} className="h-3 leading-3">{d}</span>
          ))}
        </div>
        {semanas.map((semana, i) => {
          const primero = semana[0].fecha;
          const nuevoMes = i === 0 || primero.slice(5, 7) !== semanas[i - 1][0].fecha.slice(5, 7);
          return (
            <div key={primero} className="flex flex-col gap-[3px]">
              <span className="h-4 text-[10px] text-neutral-500 whitespace-nowrap">
                {nuevoMes ? new Date(`${primero}T12:00`).toLocaleDateString("es", { month: "short" }) : ""}
              </span>
              {semana.map(({ fecha, futuro }) => {
                const veces = vecesPorFecha.get(fecha) ?? 0;
                return (
                  <div
                    key={fecha}
                    title={`${bonita(fecha)}: ${veces} ${veces === 1 ? "vez" : "veces"}`}
                    className={`w-3 h-3 rounded-sm ${futuro ? "bg-transparent" : color(veces)}`}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}