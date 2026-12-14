-- Listaza: lo que hay que crear en Supabase (SQL Editor → pegar → Run).
-- Una fila por persona con sus listas guardadas. Cada quien lee y escribe solo
-- la suya: la clave pública del navegador no alcanza para ver las de otros.

create table if not exists public.listas_de_usuario (
  usuario uuid primary key default auth.uid() references auth.users on delete cascade,
  listas jsonb not null default '[]'::jsonb,
  actualizada timestamptz not null default now()
);

alter table public.listas_de_usuario enable row level security;

drop policy if exists "cada quien ve sus listas" on public.listas_de_usuario;
create policy "cada quien ve sus listas" on public.listas_de_usuario
  for select using (auth.uid() = usuario);

drop policy if exists "cada quien crea sus listas" on public.listas_de_usuario;
create policy "cada quien crea sus listas" on public.listas_de_usuario
  for insert with check (auth.uid() = usuario);

drop policy if exists "cada quien cambia sus listas" on public.listas_de_usuario;
create policy "cada quien cambia sus listas" on public.listas_de_usuario
  for update using (auth.uid() = usuario) with check (auth.uid() = usuario);

-- ---------------------------------------------------------------------------
-- Recetas propias y semana en la cuenta (2026-12-03). Mismas reglas que las
-- listas: cada quien lee y escribe solo su fila.

create table if not exists public.recetas_de_usuario (
  usuario uuid primary key default auth.uid() references auth.users on delete cascade,
  recetas jsonb not null default '[]'::jsonb,
  semana jsonb not null default '[]'::jsonb,
  actualizada timestamptz not null default now()
);

alter table public.recetas_de_usuario enable row level security;

drop policy if exists "cada quien ve sus recetas" on public.recetas_de_usuario;
create policy "cada quien ve sus recetas" on public.recetas_de_usuario
  for select using (auth.uid() = usuario);

drop policy if exists "cada quien crea sus recetas" on public.recetas_de_usuario;
create policy "cada quien crea sus recetas" on public.recetas_de_usuario
  for insert with check (auth.uid() = usuario);

drop policy if exists "cada quien cambia sus recetas" on public.recetas_de_usuario;
create policy "cada quien cambia sus recetas" on public.recetas_de_usuario
  for update using (auth.uid() = usuario) with check (auth.uid() = usuario);

-- ---------------------------------------------------------------------------
-- La Lista de la casa (2026-12-03, decisión de la PO: «cualquiera con el
-- enlace», sin cuenta). La clave larga del enlace es el permiso.
-- La tabla NO tiene políticas: nadie la lee ni la escribe directo (así nadie
-- puede listar las listas de otros). Solo se usa por estas funciones, que piden
-- la clave exacta. Las reglas son las mismas que `aplicar` en lib/lista-casa.ts.

create table if not exists public.listas_de_casa (
  clave text primary key check (clave ~ '^[A-Za-z0-9_-]{20,64}$'),
  nombre text not null default 'Lista de la casa',
  lineas jsonb not null default '[]'::jsonb,
  personas jsonb not null default '[]'::jsonb,
  creada timestamptz not null default now(),
  actualizada timestamptz not null default now()
);

alter table public.listas_de_casa enable row level security;
revoke all on public.listas_de_casa from anon, authenticated;

create or replace function public.casa_vista(l public.listas_de_casa)
returns jsonb language sql immutable as $$
  select jsonb_build_object('nombre', l.nombre, 'lineas', l.lineas, 'personas', l.personas)
$$;

create or replace function public.casa_crear(p_clave text, p_lista jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  insert into listas_de_casa (clave, nombre, personas)
  values (p_clave, left(coalesce(p_lista->>'nombre', 'Lista de la casa'), 40), '[]'::jsonb);
  perform casa_aplicar(p_clave,
    coalesce((select jsonb_agg(jsonb_build_object('tipo', 'persona', 'persona', e))
              from jsonb_array_elements(coalesce(p_lista->'personas', '[]'::jsonb)) e), '[]'::jsonb)
    || coalesce((select jsonb_agg(jsonb_build_object('tipo', 'anotar', 'linea', e))
              from jsonb_array_elements(coalesce(p_lista->'lineas', '[]'::jsonb)) e), '[]'::jsonb));
  return true;
end $$;

create or replace function public.casa_leer(p_clave text)
returns jsonb language sql stable security definer set search_path = public as $$
  select casa_vista(l) from listas_de_casa l where l.clave = p_clave
$$;

-- Aplica operaciones (anotar, marcar, quitar, persona) y devuelve la lista como
-- quedó para todos. Lo que no aplica se ignora, como en lib/lista-casa.ts.
create or replace function public.casa_aplicar(p_clave text, p_ops jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  l listas_de_casa;
  op jsonb;
  linea jsonb;
  persona jsonb;
begin
  select * into l from listas_de_casa where clave = p_clave for update;
  if not found then return null; end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 300 then return casa_vista(l); end if;
  for op in select * from jsonb_array_elements(p_ops) loop
    if op->>'tipo' = 'anotar' then
      linea := op->'linea';
      if jsonb_typeof(linea) = 'object'
         and length(trim(coalesce(linea->>'nombre', ''))) between 1 and 120
         and length(coalesce(linea->>'id', '')) between 1 and 40
         and jsonb_array_length(l.lineas) < 200
         and not exists (select 1 from jsonb_array_elements(l.lineas) e where e->>'id' = linea->>'id') then
        l.lineas := l.lineas || jsonb_build_array(
          jsonb_strip_nulls(jsonb_build_object(
            'id', linea->>'id',
            'nombre', trim(linea->>'nombre'),
            'cantidad', case when jsonb_typeof(linea->'cantidad') = 'number' then linea->'cantidad' end,
            'unidad', case when linea->>'unidad' in ('kg', 'un') then linea->>'unidad' end,
            'quien', left(linea->>'quien', 40),
            'creada', case when jsonb_typeof(linea->'creada') = 'number' then linea->'creada' end,
            'comprada', case when jsonb_typeof(linea->'comprada') = 'number' then linea->'comprada' end,
            'compradaPor', left(linea->>'compradaPor', 40))));
      end if;
    elsif op->>'tipo' = 'marcar' then
      l.lineas := coalesce((
        select jsonb_agg(
          case when e->>'id' = op->>'id' then
            case when jsonb_typeof(op->'comprada') = 'number'
              then jsonb_strip_nulls((e - 'comprada' - 'compradaPor')
                   || jsonb_build_object('comprada', op->'comprada', 'compradaPor', left(op->>'por', 40)))
              else e - 'comprada' - 'compradaPor' end
          else e end order by n)
        from jsonb_array_elements(l.lineas) with ordinality t(e, n)), '[]'::jsonb);
    elsif op->>'tipo' = 'quitar' then
      l.lineas := coalesce((
        select jsonb_agg(e order by n) from jsonb_array_elements(l.lineas) with ordinality t(e, n)
        where e->>'id' <> op->>'id'), '[]'::jsonb);
    elsif op->>'tipo' = 'persona' then
      persona := op->'persona';
      if jsonb_typeof(persona) = 'object' and length(coalesce(persona->>'id', '')) between 1 and 40 then
        persona := jsonb_build_object('id', persona->>'id', 'nombre', left(trim(coalesce(persona->>'nombre', '')), 30));
        if exists (select 1 from jsonb_array_elements(l.personas) e where e->>'id' = persona->>'id') then
          l.personas := (select jsonb_agg(case when e->>'id' = persona->>'id' then persona else e end order by n)
                         from jsonb_array_elements(l.personas) with ordinality t(e, n));
        elsif jsonb_array_length(l.personas) < 12 then
          l.personas := l.personas || jsonb_build_array(persona);
        end if;
      end if;
    end if;
  end loop;
  update listas_de_casa set lineas = l.lineas, personas = l.personas, actualizada = now() where clave = p_clave;
  return casa_vista(l);
end $$;

-- «Cambiar el enlace»: el anterior deja de servir.
create or replace function public.casa_cambiar_clave(p_clave text, p_nueva text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update listas_de_casa set clave = p_nueva, actualizada = now() where clave = p_clave;
  return found;
end $$;

revoke all on function public.casa_vista(public.listas_de_casa) from public, anon, authenticated;
grant execute on function public.casa_crear(text, jsonb) to anon, authenticated;
grant execute on function public.casa_leer(text) to anon, authenticated;
grant execute on function public.casa_aplicar(text, jsonb) to anon, authenticated;
grant execute on function public.casa_cambiar_clave(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- «Borrar mi cuenta» (2026-12-03, Ley 29733: derecho de supresión). Borra al
-- usuario que llama y, en cascada, sus listas y recetas guardadas en la cuenta.
-- La Lista de la casa no se toca: es de toda la casa y no está a su nombre.

create or replace function public.borrar_mi_cuenta()
returns boolean language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
begin
  if yo is null then return false; end if;
  delete from public.listas_de_usuario where usuario = yo;
  delete from public.recetas_de_usuario where usuario = yo;
  delete from public.preferencias_de_usuario where usuario = yo; -- 2026-12-05
  delete from auth.users where id = yo;
  return true;
end $$;

revoke all on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;

-- Además, en el panel de Supabase:
-- 1. (Cuando haya dominio y Resend) Authentication → SMTP: el de Resend, y
--    luego NEXT_PUBLIC_CUENTA_CORREO=1 en netlify.toml. Sin SMTP propio Supabase
--    no deja editar plantillas y solo manda correos al equipo del proyecto.
--    Authentication → Emails → «Confirm signup» y «Magic Link»: el cuerpo de las dos debe incluir {{ .Token }}
--    (el código de 6 dígitos), por ejemplo: «Tu código de Listaza es {{ .Token }}».
--    Para mandar más de unos pocos correos por hora, conectar un SMTP (Resend).
-- 2. Authentication → Sign In / Providers → Google: activado, con el Client ID y
--    el Secret de Google Cloud (pantalla de consentimiento «Listaza»). Luego, en
--    netlify.toml, NEXT_PUBLIC_CUENTA_GOOGLE=1 para mostrar el botón.
-- 3. Authentication → URL Configuration: Site URL https://listaza.netlify.app y,
--    en Redirect URLs, https://listaza.netlify.app y https://deploy-preview-*--listaza.netlify.app
-- 4. NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_KEY (la «publishable key»)
--    van en netlify.toml. Sin ellas, Listaza funciona igual y no ofrece cuenta.

-- ---------------------------------------------------------------------------
-- Conteos anónimos (2026-12-05, aprobado por la PO). Siete pasos del viaje, a
-- lo más uno por día y por celular (lib/conteos.ts). Lo único que llega es el
-- paso y un número al azar del celular: sin nombre, correo, dirección ni
-- productos. El día lo pone la base, en hora de Lima.
-- La tabla NO tiene políticas: desde el navegador nadie la lee. Solo se
-- escribe por la función, que acepta los siete pasos y nada más.

create table if not exists public.conteos (
  paso text not null check (paso in ('abrio', 'anoto', 'direccion', 'precios', 'comparo', 'carrito', 'volvio')),
  visitante uuid not null,
  dia date not null default (now() at time zone 'America/Lima')::date,
  primary key (paso, visitante, dia)
);

alter table public.conteos enable row level security;
revoke all on public.conteos from anon, authenticated;

create or replace function public.contar_paso(p_paso text, p_visitante uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.conteos (paso, visitante)
  values (p_paso, p_visitante)
  on conflict do nothing;
$$;

revoke all on function public.contar_paso(text, uuid) from public;
grant execute on function public.contar_paso(text, uuid) to anon, authenticated;

-- Para mirar (SQL Editor). Personas distintas por paso en los últimos 14 días:
--   select paso, count(distinct visitante) as personas
--   from public.conteos
--   where dia >= (now() at time zone 'America/Lima')::date - 14
--   group by paso
--   order by array_position(array['abrio','anoto','direccion','precios','comparo','carrito','volvio'], paso);
-- Mis preferencias (2026-12-05): marcas, cómo come la casa, qué valora, el
-- hogar y dónde le gusta comprar. Una fila por persona; cada quien lee,
-- cambia y BORRA solo la suya (borrar todo desde la pantalla borra la fila).

create table if not exists public.preferencias_de_usuario (
  usuario uuid primary key default auth.uid() references auth.users on delete cascade,
  preferencias jsonb not null default '{}'::jsonb,
  actualizada timestamptz not null default now()
);

alter table public.preferencias_de_usuario enable row level security;

drop policy if exists "cada quien ve sus preferencias" on public.preferencias_de_usuario;
create policy "cada quien ve sus preferencias" on public.preferencias_de_usuario
  for select using (auth.uid() = usuario);

drop policy if exists "cada quien crea sus preferencias" on public.preferencias_de_usuario;
create policy "cada quien crea sus preferencias" on public.preferencias_de_usuario
  for insert with check (auth.uid() = usuario);

drop policy if exists "cada quien cambia sus preferencias" on public.preferencias_de_usuario;
create policy "cada quien cambia sus preferencias" on public.preferencias_de_usuario
  for update using (auth.uid() = usuario) with check (auth.uid() = usuario);

drop policy if exists "cada quien borra sus preferencias" on public.preferencias_de_usuario;
create policy "cada quien borra sus preferencias" on public.preferencias_de_usuario
  for delete using (auth.uid() = usuario);

-- ---------------------------------------------------------------------------
-- Encuesta para quienes prueban solas (2026-12-05, pedido de la PO): la página
-- /encuesta (lib/encuesta.ts). Sin datos personales: cinco respuestas cortas.
-- Igual que los conteos: la tabla NO tiene políticas (nadie la lee desde el
-- navegador) y solo se escribe por la función, que acepta un objeto chico.
-- Las respuestas se leen aquí, en el SQL Editor:
--   select creada, respuestas from public.encuestas order by creada desc;

create table if not exists public.encuestas (
  id bigint generated always as identity primary key,
  creada timestamptz not null default now(),
  respuestas jsonb not null check (jsonb_typeof(respuestas) = 'object' and pg_column_size(respuestas) < 8000)
);

alter table public.encuestas enable row level security;
revoke all on public.encuestas from anon, authenticated;

create or replace function public.guardar_encuesta(p_respuestas jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.encuestas (respuestas) values (p_respuestas);
$$;

revoke all on function public.guardar_encuesta(jsonb) from public;
grant execute on function public.guardar_encuesta(jsonb) to anon, authenticated;

-- Leer la encuesta fuera del SQL Editor (2026-12-06, pedido de la PO): la
-- página /encuesta/respuestas llama a esta función. Solo le contesta a la cuenta
-- de la PO (su id de usuario de Supabase, no su correo); a cualquier otra
-- cuenta, o a quien no entró, le dice «no autorizada». La tabla sigue sin
-- políticas: nadie la lee directo desde el navegador.
create or replace function public.ver_encuestas()
returns table (creada timestamptz, respuestas jsonb)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is distinct from '111490aa-0c28-45de-9a1e-2388959bcfd3'::uuid then
    raise exception 'no autorizada' using errcode = '42501';
  end if;
  return query select e.creada, e.respuestas from public.encuestas e order by e.creada desc;
end;
$$;

revoke all on function public.ver_encuestas() from public, anon;
grant execute on function public.ver_encuestas() to authenticated;

-- ---------------------------------------------------------------------------
-- Medir el viaje, versión 2 (2026-12-08, aprobado por la PO). Ver lib/conteos.ts.
-- 1) Pasos nuevos en la misma tabla: cómo llegó, cómo anotó, «no lo encontré»
--    y la respuesta de «¿Llegó todo?». Sigue sin nombre, correo, dirección ni
--    montos: solo el paso y el número al azar del celular.
alter table public.conteos drop constraint if exists conteos_paso_check;
alter table public.conteos add constraint conteos_paso_check check (paso in (
  'abrio', 'anoto', 'direccion', 'precios', 'comparo', 'carrito', 'volvio',
  'llego_enlace', 'llego_casa',
  'anoto_escribio', 'anoto_pego', 'anoto_foto', 'anoto_voz', 'anoto_receta', 'anoto_repitio',
  'no_encontro',
  'cierre_todo', 'cierre_falto', 'cierre_no_compro'
));

-- 2) Lo que el buscador no encontró: el texto y la cadena, SIN el número del
--    celular (no se puede saber quién lo escribió). Recortado a 60 letras.
--    Igual que las otras: sin políticas, solo se escribe por la función.
create table if not exists public.no_encontrados (
  id bigint generated always as identity primary key,
  dia date not null default (now() at time zone 'America/Lima')::date,
  cadena text not null check (cadena in ('wong', 'metro', 'plazavea', 'makro', 'florayfauna')),
  texto text not null check (char_length(texto) between 1 and 60)
);
alter table public.no_encontrados enable row level security;
revoke all on public.no_encontrados from anon, authenticated;

create or replace function public.anotar_no_encontrado(p_cadena text, p_texto text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.no_encontrados (cadena, texto) values (p_cadena, left(lower(trim(p_texto)), 60));
$$;
revoke all on function public.anotar_no_encontrado(text, text) from public;
grant execute on function public.anotar_no_encontrado(text, text) to anon, authenticated;

-- 3) Para la página privada /encuesta/respuestas: solo la cuenta de la PO.
--    Devuelven totales, nunca filas por celular.
create or replace function public.ver_conteos(p_dias int default 14)
returns table (paso text, personas bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is distinct from '111490aa-0c28-45de-9a1e-2388959bcfd3'::uuid then
    raise exception 'no autorizada' using errcode = '42501';
  end if;
  return query
    select c.paso, count(distinct c.visitante)
    from public.conteos c
    where c.dia > (now() at time zone 'America/Lima')::date - p_dias
    group by c.paso;
end;
$$;
revoke all on function public.ver_conteos(int) from public, anon;
grant execute on function public.ver_conteos(int) to authenticated;

create or replace function public.ver_no_encontrados(p_dias int default 30)
returns table (texto text, cadena text, veces bigint, ultimo date)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is distinct from '111490aa-0c28-45de-9a1e-2388959bcfd3'::uuid then
    raise exception 'no autorizada' using errcode = '42501';
  end if;
  return query
    select n.texto, n.cadena, count(*), max(n.dia)
    from public.no_encontrados n
    where n.dia > (now() at time zone 'America/Lima')::date - p_dias
    group by n.texto, n.cadena
    order by count(*) desc, max(n.dia) desc
    limit 100;
end;
$$;
revoke all on function public.ver_no_encontrados(int) from public, anon;
grant execute on function public.ver_no_encontrados(int) to authenticated;

-- ---------------------------------------------------------------------------
-- El logo lleva al inicio (2026-12-11, aprobado por la PO). Ver lib/conteos.ts.
-- Un paso nuevo, «tocó el logo», para saber si la gente busca el inicio o le
-- basta la barra. Mismo dato que los demás: el paso y el número al azar.
alter table public.conteos drop constraint if exists conteos_paso_check;
alter table public.conteos add constraint conteos_paso_check check (paso in (
  'abrio', 'anoto', 'direccion', 'precios', 'comparo', 'carrito', 'volvio',
  'llego_enlace', 'llego_casa',
  'anoto_escribio', 'anoto_pego', 'anoto_foto', 'anoto_voz', 'anoto_receta', 'anoto_repitio',
  'no_encontro',
  'cierre_todo', 'cierre_falto', 'cierre_no_compro',
  'toco_logo'
));

-- ---------------------------------------------------------------------------
-- Auditoría 2026-12-11 (F-02, D-02, G-05). PEGAR ESTE BLOQUE ENTERO.
-- 1) Dos pasos nuevos: «llegó por un carrito que le pasaron» y «armó la Lista
--    de la casa al terminar el carrito». Mismo dato de siempre: paso y número al azar.
alter table public.conteos drop constraint if exists conteos_paso_check;
alter table public.conteos add constraint conteos_paso_check check (paso in (
  'abrio', 'anoto', 'direccion', 'precios', 'comparo', 'carrito', 'volvio',
  'llego_enlace', 'llego_casa',
  'anoto_escribio', 'anoto_pego', 'anoto_foto', 'anoto_voz', 'anoto_receta', 'anoto_repitio',
  'no_encontro',
  'cierre_todo', 'cierre_falto', 'cierre_no_compro',
  'toco_logo',
  'llego_carrito', 'casa_desde_carrito'
));

-- 2) Freno a las funciones que cualquiera puede llamar sin cuenta. Un tope por
--    día para todos juntos (no se guarda IP ni nada del celular): si alguien
--    las llama en bucle, se dejan de guardar filas ese día y la app sigue igual.
--    Topes muy por encima del uso real (≈50 celulares por día).
create index if not exists conteos_dia on public.conteos (dia);
create index if not exists no_encontrados_dia on public.no_encontrados (dia);
create or replace function public.contar_paso(p_paso text, p_visitante uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.conteos
      where dia = (now() at time zone 'America/Lima')::date) >= 20000 then
    return;
  end if;
  insert into public.conteos (paso, visitante)
  values (p_paso, p_visitante)
  on conflict do nothing;
end;
$$;
revoke all on function public.contar_paso(text, uuid) from public;
grant execute on function public.contar_paso(text, uuid) to anon, authenticated;

create or replace function public.guardar_encuesta(p_respuestas jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.encuestas where creada > now() - interval '1 day') >= 300 then
    return;
  end if;
  insert into public.encuestas (respuestas) values (p_respuestas);
end;
$$;
revoke all on function public.guardar_encuesta(jsonb) from public;
grant execute on function public.guardar_encuesta(jsonb) to anon, authenticated;

create or replace function public.anotar_no_encontrado(p_cadena text, p_texto text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.no_encontrados
      where dia = (now() at time zone 'America/Lima')::date) >= 3000 then
    return;
  end if;
  insert into public.no_encontrados (cadena, texto) values (p_cadena, left(lower(trim(p_texto)), 60));
end;
$$;
revoke all on function public.anotar_no_encontrado(text, text) from public;
grant execute on function public.anotar_no_encontrado(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Boletas lado a lado (2026-12-14). PEGAR ESTE BLOQUE ENTERO.
-- Un paso nuevo: «abrió las boletas lado a lado». Mismo dato de siempre.
alter table public.conteos drop constraint if exists conteos_paso_check;
alter table public.conteos add constraint conteos_paso_check check (paso in (
  'abrio', 'anoto', 'direccion', 'precios', 'comparo', 'carrito', 'volvio',
  'llego_enlace', 'llego_casa',
  'anoto_escribio', 'anoto_pego', 'anoto_foto', 'anoto_voz', 'anoto_receta', 'anoto_repitio',
  'no_encontro',
  'cierre_todo', 'cierre_falto', 'cierre_no_compro',
  'toco_logo',
  'llego_carrito', 'casa_desde_carrito',
  'vio_boletas'
));
