-- Armari: esquema inicial (MVP)
-- Pegar en Supabase > SQL Editor > New query > Run

create extension if not exists pgcrypto;

create table usuarios (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  nombre text,
  creado_en timestamptz not null default now()
);

create table prendas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  nombre text,
  foto_path text not null,              -- ruta del archivo en Supabase Storage
  categoria text not null,              -- camiseta, pantalon, zapatos, abrigo...
  color text,
  climas text[] not null default '{}',  -- {frio, calor, templado}
  ocasiones text[] not null default '{}', -- {casual, formal, gimnasio, escuela}
  estilos text[] not null default '{}',
  creado_en timestamptz not null default now()
);

create table outfits (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  nombre text,
  climas text[] not null default '{}',
  ocasiones text[] not null default '{}',
  creado_en timestamptz not null default now()
);

create table outfit_prendas (
  outfit_id uuid not null references outfits(id) on delete cascade,
  prenda_id uuid not null references prendas(id) on delete cascade,
  primary key (outfit_id, prenda_id)
);

-- Diario: un registro por cada vez que te vistes
create table usos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  fecha date not null default current_date,
  outfit_id uuid references outfits(id) on delete set null, -- opcional
  foto_path text,                                           -- foto del dia, opcional
  nota text,
  valoracion smallint check (valoracion between 1 and 5),
  creado_en timestamptz not null default now()
);

-- Que prendas llevaste ese dia (aunque no fuera un outfit guardado)
create table uso_prendas (
  uso_id uuid not null references usos(id) on delete cascade,
  prenda_id uuid not null references prendas(id) on delete cascade,
  primary key (uso_id, prenda_id)
);

create index on prendas (usuario_id);
create index on outfits (usuario_id);
create index on usos (usuario_id, fecha);

-- Supabase expone las tablas de "public" con su API automatica.
-- Como la API la hace FastAPI, activamos RLS sin politicas: la API
-- automatica queda bloqueada y FastAPI entra con la conexion directa.
alter table usuarios enable row level security;
alter table prendas enable row level security;
alter table outfits enable row level security;
alter table outfit_prendas enable row level security;
alter table usos enable row level security;
alter table uso_prendas enable row level security;
