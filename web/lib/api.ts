// Todo lo que habla con la API de FastAPI pasa por aquí.

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

const CLAVE_TOKEN = "armari_token";

export type Prenda = {
  id: string;
  nombre: string | null;
  foto_url: string;
  categoria: string;
  color: string | null;
  climas: string[];
  ocasiones: string[];
  estilos: string[];
  creado_en: string;
};

export function obtenerToken(): string | null {
  return localStorage.getItem(CLAVE_TOKEN);
}

export function guardarToken(token: string) {
  localStorage.setItem(CLAVE_TOKEN, token);
}

export function cerrarSesion() {
  localStorage.removeItem(CLAVE_TOKEN);
}

export class ErrorApi extends Error {
  constructor(public status: number, mensaje: string) {
    super(mensaje);
  }
}

// fetch que añade el token y convierte los errores de FastAPI ({"detail": ...}) en ErrorApi.
export async function api<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const headers = new Headers(opciones.headers);
  const token = obtenerToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const respuesta = await fetch(`${API_URL}${ruta}`, { ...opciones, headers });

  if (!respuesta.ok) {
    const cuerpo = await respuesta.json().catch(() => null);
    const detalle = cuerpo?.detail;
    // En errores de validación (422) FastAPI manda una lista; mostramos el primer mensaje.
    const mensaje = Array.isArray(detalle) ? detalle[0]?.msg : detalle;
    throw new ErrorApi(respuesta.status, mensaje ?? `Error ${respuesta.status}`);
  }

  if (respuesta.status === 204) return undefined as T;
  return respuesta.json();
}

export async function iniciarSesion(email: string, password: string) {
  // /auth/login sigue el estándar OAuth2: espera un formulario, no JSON, y el email va en "username".
  const datos = await api<{ access_token: string }>("/auth/login", {
    method: "POST",
    body: new URLSearchParams({ username: email, password }),
  });
  guardarToken(datos.access_token);
}

export async function registrarse(email: string, password: string, nombre: string) {
  await api("/auth/registro", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, nombre: nombre || null }),
  });
  await iniciarSesion(email, password);
}

export type Outfit = {
  id: string;
  nombre: string | null;
  climas: string[];
  ocasiones: string[];
  creado_en: string;
  prendas: Prenda[];
};

export type Uso = {
  id: string;
  fecha: string; // "2026-10-29"
  outfit_id: string | null;
  nota: string | null;
  valoracion: number | null;
};

export type Historial = {
  total: number;
  ultima_vez: string | null;
  dias: { fecha: string; veces: number }[];
  recientes: Uso[];
};

export type PrendaConUso = {
  prenda: Prenda;
  veces: number;
  ultima_vez: string | null;
  dias_sin_usar: number | null; // null = nunca usada
};

export type Estadisticas = {
  total_prendas: number;
  total_outfits: number;
  dias_registrados: number;
  nunca_usadas: number;
  mas_usadas: PrendaConUso[];
  olvidadas: PrendaConUso[];
  por_categoria: { categoria: string; prendas: number; usos: number }[];
  dias_olvidada: number;
};

export type Perfil = {
  id: string;
  email: string;
  nombre: string | null;
  foto_url: string | null;
  dias_olvidada: number;
  creado_en: string;
};