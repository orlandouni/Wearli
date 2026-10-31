-- Paso 10: foto de perfil y preferencia de días para "olvidada".
alter table usuarios add column if not exists foto_path text;
alter table usuarios add column if not exists dias_olvidada integer not null default 14
  check (dias_olvidada between 1 and 365);