// Fechas en formato "AAAA-MM-DD" usando la hora LOCAL.
// (toISOString() usa UTC: de noche en México te daría la fecha de mañana.)
export function aTexto(fecha: Date): string {
  const a = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, "0");
  const d = String(fecha.getDate()).padStart(2, "0");
  return `${a}-${m}-${d}`;
}

export function hoy(): string {
  return aTexto(new Date());
}

// "2026-10-29" -> Date a medianoche local (new Date("2026-10-29") la tomaría como UTC).
export function desdeTexto(texto: string): Date {
  const [a, m, d] = texto.split("-").map(Number);
  return new Date(a, m - 1, d);
}

export function diasDesde(texto: string): number {
  const ms = desdeTexto(hoy()).getTime() - desdeTexto(texto).getTime();
  return Math.round(ms / 86_400_000);
}

export function bonita(texto: string): string {
  return desdeTexto(texto).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
}