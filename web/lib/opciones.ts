// Valores para los formularios y filtros. Añade o quita los que quieras.

export const CLIMAS = ["frio", "templado", "calor"];

export const OCASIONES = ["casual", "formal", "escuela", "gimnasio", "fiesta"];

// Zonas del cuerpo, de arriba a abajo. Así se colocan las prendas al mostrar un outfit.
export const ZONAS = [
  { id: "cabeza", nombre: "Cabeza", categorias: ["gorra", "sombrero"] },
  { id: "abrigo", nombre: "Abrigo", categorias: ["chaqueta", "abrigo", "sudadera"] },
  { id: "torso", nombre: "Torso", categorias: ["camiseta", "camisa", "top", "vestido"] },
  { id: "piernas", nombre: "Piernas", categorias: ["pantalon", "short", "falda"] },
  { id: "pies", nombre: "Pies", categorias: ["tenis", "zapatos", "botas", "sandalias"] },
  { id: "accesorios", nombre: "Accesorios", categorias: ["accesorio", "bolso", "reloj", "lentes"] },
] as const;

export type IdZona = (typeof ZONAS)[number]["id"];

export const CATEGORIAS: string[] = ZONAS.flatMap((z) => [...z.categorias]);

// Una categoría que no está en ninguna zona (por ejemplo una antigua) cuenta como accesorio.
export function zonaDe(categoria: string): IdZona {
  return ZONAS.find((z) => (z.categorias as readonly string[]).includes(categoria))?.id ?? "accesorios";
}