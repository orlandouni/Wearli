import { API_URL, type Prenda } from "@/lib/api";
import { zonaDe, type IdZona } from "@/lib/opciones";

// Tamaño de cada zona, para que el conjunto tenga proporciones de cuerpo.
const TAMANOS: Record<"normal" | "pequeno", Record<IdZona, string>> = {
  normal: {
    cabeza: "w-16 h-16",
    abrigo: "w-28 h-32",
    torso: "w-32 h-32",
    piernas: "w-28 h-40",
    pies: "w-24 h-16",
    accesorios: "w-12 h-12",
  },
  pequeno: {
    cabeza: "w-10 h-10",
    abrigo: "w-16 h-20",
    torso: "w-20 h-20",
    piernas: "w-16 h-24",
    pies: "w-14 h-10",
    accesorios: "w-8 h-8",
  },
};

type Props = { prendas: Prenda[]; pequeno?: boolean };

// Muestra las prendas apiladas como se llevan puestas: cabeza, torso (con el abrigo al lado), piernas y pies.
export default function VistaOutfit({ prendas, pequeno = false }: Props) {
  const de = (zona: IdZona) => prendas.filter((p) => zonaDe(p.categoria) === zona);
  const tamanos = TAMANOS[pequeno ? "pequeno" : "normal"];

  return (
    <div className="relative flex flex-col items-center gap-1">
      <Fila prendas={de("cabeza")} clase={tamanos.cabeza} />
      <div className="flex items-center gap-1">
        <Fila prendas={de("torso")} clase={tamanos.torso} />
        <Fila prendas={de("abrigo")} clase={tamanos.abrigo} />
      </div>
      <Fila prendas={de("piernas")} clase={tamanos.piernas} />
      <Fila prendas={de("pies")} clase={tamanos.pies} />

      {de("accesorios").length > 0 && (
        <div className="absolute right-0 top-0 flex flex-col gap-1">
          <Fila prendas={de("accesorios")} clase={tamanos.accesorios} />
        </div>
      )}
    </div>
  );
}

function Fila({ prendas, clase }: { prendas: Prenda[]; clase: string }) {
  return (
    <>
      {prendas.map((p) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={p.id}
          src={`${API_URL}${p.foto_url}`}
          alt={p.categoria}
          title={p.nombre ?? p.categoria}
          // mix-blend-multiply hace que el fondo blanco de la foto se funda con el fondo de la tarjeta.
          className={`${clase} object-contain mix-blend-multiply`}
        />
      ))}
    </>
  );
}