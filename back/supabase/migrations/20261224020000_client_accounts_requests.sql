-- Clientes: perfil, tiendas favoritas, diseños guardados, solicitudes (a medida, apartado o mayoreo) y anticipo con comprobante.
-- El negocio siempre confirma precio y fecha antes de que el cliente envíe un anticipo.

-- 1) Qué solicitudes recibe cada negocio --------------------------------------------------------
alter table public.shop_profiles
  add column accepts_custom boolean not null default false,
  add column accepts_reserve boolean not null default false,
  -- Piezas mínimas para pedir por mayoreo. Sin valor, el negocio no vende por mayoreo.
  add column wholesale_min integer check (wholesale_min between 2 and 500),
  -- Datos para el anticipo. Solo los ve el equipo y el cliente con una cotización aceptada.
  add column payment_info text not null default '' check (char_length(payment_info) <= 300);

create function workshop_private.set_shop_requests(p_workshop uuid, p_custom boolean, p_reserve boolean, p_wholesale_min integer, p_payment_info text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := workshop_private.fase3_autor(p_workshop, array['admin']);
begin
  if coalesce(p_custom, false) and (select w.kind from public.workshops w where w.id = p_workshop) <> 'maker' then
    raise exception using errcode = '22023', message = 'Solo un taller que confecciona puede recibir diseños a medida.';
  end if;
  update public.shop_profiles s
    set accepts_custom = coalesce(p_custom, false), accepts_reserve = coalesce(p_reserve, false),
      wholesale_min = p_wholesale_min,
      payment_info = btrim(coalesce(p_payment_info, '')), updated_by = actor, updated_at = now()
    where s.workshop_id = p_workshop;
  if not found then
    raise exception using errcode = '22023', message = 'Primero guarda los datos de tu tienda.';
  end if;
exception when check_violation then
  raise exception using errcode = '22023', message = 'El mayoreo va de 2 a 500 piezas y los datos para el anticipo admiten hasta 300 caracteres.';
end;
$$;

-- 2) Cuentas de cliente -------------------------------------------------------------------------
create table public.client_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 100),
  phone text not null check (phone ~ '^[0-9]{10}$'),
  usual_size text check (usual_size in ('36','38','40','42','44','46','48')),
  chest_cm numeric(5,1) check (chest_cm between 40 and 200),
  length_cm numeric(5,1) check (length_cm between 40 and 120),
  sleeve_cm numeric(5,1) check (sleeve_cm between 10 and 100),
  updated_at timestamptz not null default now()
);
create table public.client_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  workshop_id uuid not null references public.workshops(id),
  created_at timestamptz not null default now(),
  primary key (user_id, workshop_id)
);
create index client_favorites_workshop_idx on public.client_favorites (workshop_id);

alter table public.client_profiles enable row level security;
alter table public.client_favorites enable row level security;
revoke all on public.client_profiles, public.client_favorites from public, anon, authenticated;
grant select on public.client_profiles, public.client_favorites to authenticated;
grant select, insert, update, delete on public.client_profiles, public.client_favorites to service_role;
create policy client_profiles_read_own on public.client_profiles for select to authenticated using (user_id = (select auth.uid()));
create policy client_favorites_read_own on public.client_favorites for select to authenticated using (user_id = (select auth.uid()));

-- El cliente de la app queda ligado al directorio del negocio al confirmar su primera solicitud.
alter table public.customers add column client_user_id uuid references auth.users(id) on delete set null;
create unique index customers_client_user_idx on public.customers (workshop_id, client_user_id) where client_user_id is not null;
create index customers_client_user_fk_idx on public.customers (client_user_id) where client_user_id is not null;

create function workshop_private.client_actor()
returns uuid
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Inicia sesión para continuar.';
  end if;
  return actor;
end;
$$;

create function workshop_private.save_client_profile(
  p_name text, p_phone text, p_size text, p_chest numeric, p_length numeric, p_sleeve numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.client_profiles as c (user_id, name, phone, usual_size, chest_cm, length_cm, sleeve_cm, updated_at)
  values (workshop_private.client_actor(), btrim(p_name), p_phone, nullif(p_size, ''), p_chest, p_length, p_sleeve, now())
  on conflict (user_id) do update set name = excluded.name, phone = excluded.phone, usual_size = excluded.usual_size,
    chest_cm = excluded.chest_cm, length_cm = excluded.length_cm, sleeve_cm = excluded.sleeve_cm, updated_at = excluded.updated_at;
exception when check_violation or not_null_violation or numeric_value_out_of_range then
  raise exception using errcode = '22023', message = 'Revisa tu nombre, el teléfono de 10 dígitos, la talla y las medidas.';
end;
$$;

create function workshop_private.set_client_favorite(p_slug text, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := workshop_private.client_actor();
  shop uuid;
begin
  select w.id into shop from public.workshops w join public.shop_profiles s on s.workshop_id = w.id
    where w.slug = p_slug and (s.published or not p_on);
  if not found then
    raise exception using errcode = '22023', message = 'Esta tienda no está disponible.';
  end if;
  if p_on then
    insert into public.client_favorites (user_id, workshop_id) values (actor, shop) on conflict do nothing;
  else
    delete from public.client_favorites f where f.user_id = actor and f.workshop_id = shop;
  end if;
end;
$$;

create function workshop_private.client_favorite_slugs()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select w.slug from public.client_favorites f join public.workshops w on w.id = f.workshop_id
    where f.user_id = auth.uid() order by f.created_at desc;
$$;

-- 3) Solicitudes --------------------------------------------------------------------------------
create table public.shop_requests (
  workshop_id uuid not null references public.workshops(id),
  id uuid not null,
  -- Queda vacío si el cliente elimina su cuenta: el negocio conserva su registro sin datos personales.
  client_id uuid references auth.users(id),
  folio text check (folio ~ '^S-[0-9]{4}-[0-9]{3,18}$'),
  kind text not null check (kind in ('custom', 'reserve', 'wholesale')),
  status text not null default 'draft' check (status in (
    'draft', 'sent', 'quoted', 'accepted', 'receipt', 'confirmed', 'completed', 'rejected', 'cancelled'
  )),
  design_name text not null default '' check (char_length(design_name) <= 80),
  garment jsonb,
  item_id uuid,
  -- Mayoreo: [{"itemId", "quantity"}], una línea por prenda y talla.
  lines jsonb,
  quantity integer not null check (quantity between 1 and 500),
  -- Nombres y colores al momento de enviar, para mostrar la solicitud aunque el catálogo cambie.
  snapshot jsonb not null default '{}'::jsonb,
  client_note text not null default '' check (char_length(client_note) <= 500),
  contact_name text,
  contact_phone text,
  unit_cents integer check (unit_cents > 0),
  total_cents bigint generated always as (unit_cents::bigint * quantity) stored,
  deposit_cents integer check (deposit_cents >= 0),
  ready_on date,
  shop_note text not null default '' check (char_length(shop_note) <= 500),
  receipt_path text,
  closed_reason text check (char_length(closed_reason) <= 300),
  -- Piezas apartadas que ya se descontaron de la existencia.
  held integer not null default 0 check (held >= 0),
  order_id uuid,
  sale_folio text,
  rating smallint check (rating between 1 and 5),
  rating_note text not null default '' check (char_length(rating_note) <= 300),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (workshop_id, id),
  unique (id),
  unique (workshop_id, folio),
  foreign key (workshop_id, item_id) references public.finished_garments(workshop_id, id),
  foreign key (workshop_id, order_id) references public.orders(workshop_id, id),
  check ((garment is not null) = (kind = 'custom') and (item_id is not null) = (kind = 'reserve') and (lines is not null) = (kind = 'wholesale')),
  check ((status = 'draft') = (folio is null)),
  check (client_id is not null or status in ('completed', 'rejected', 'cancelled')),
  check (status not in ('quoted', 'accepted', 'receipt', 'confirmed', 'completed') or (unit_cents is not null and deposit_cents is not null)),
  check (deposit_cents is null or deposit_cents <= unit_cents::bigint * quantity),
  check (receipt_path is null
    or receipt_path ~ ('^' || workshop_id::text || '/' || id::text || '/[0-9a-f-]{36}\.(png|jpg|webp|pdf)$'))
);
create index shop_requests_client_idx on public.shop_requests (client_id, updated_at desc);
create index shop_requests_item_idx on public.shop_requests (workshop_id, item_id) where item_id is not null;
create index shop_requests_order_idx on public.shop_requests (workshop_id, order_id) where order_id is not null;

alter table public.shop_requests enable row level security;
revoke all on public.shop_requests from public, anon, authenticated;
grant select on public.shop_requests to authenticated;
grant select, insert, update, delete on public.shop_requests to service_role;
-- Los borradores son privados del cliente: el negocio solo ve lo que ya le enviaron.
create policy shop_requests_read_staff on public.shop_requests for select to authenticated
  using (status <> 'draft' and workshop_id in (select workshop_private.workshop_ids(array['admin', 'counter'])));

-- Apartar y liberar deja rastro en los movimientos de la prenda.
alter table public.finished_garment_movements drop constraint finished_garment_movements_kind_check;
alter table public.finished_garment_movements add constraint finished_garment_movements_kind_check
  check (kind in ('Producción terminada', 'Venta', 'Ajuste', 'Devolución', 'Compra', 'Apartado', 'Fin de apartado'));
-- Los apartados los hace el cliente, que puede eliminar su cuenta; el resto siempre tiene autor del equipo.
alter table public.finished_garment_movements alter column created_by drop not null;
alter table public.finished_garment_movements add constraint finished_garment_movements_author_check
  check (created_by is not null or kind in ('Apartado', 'Fin de apartado'));
create index finished_movement_client_idx on public.finished_garment_movements (created_by) where kind in ('Apartado', 'Fin de apartado');

-- p_delta negativo aparta; positivo devuelve lo apartado.
create function workshop_private.hold_stock(p_workshop uuid, p_item uuid, p_delta integer, p_note text, p_actor uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  before integer;
begin
  select g.stock into before from public.finished_garments g
    where g.workshop_id = p_workshop and g.id = p_item for update;
  if not found or before + p_delta < 0 then
    raise exception using errcode = '22023', message = 'Ya no hay piezas suficientes de esta prenda. Escribe a la tienda para revisar opciones.';
  end if;
  update public.finished_garments g set stock = before + p_delta where g.workshop_id = p_workshop and g.id = p_item;
  insert into public.finished_garment_movements (workshop_id, item_id, kind, quantity_delta, stock_before, stock_after, note, created_by)
  values (p_workshop, p_item, case when p_delta < 0 then 'Apartado' else 'Fin de apartado' end, p_delta, before, before + p_delta, p_note, p_actor);
end;
$$;

-- Guarda un diseño o apartado como borrador y, si se pide, lo envía al negocio.
create function workshop_private.save_client_request(p_slug text, p_request uuid, p_data jsonb, p_send boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := workshop_private.client_actor();
  shop record;
  previous public.shop_requests%rowtype;
  profile public.client_profiles%rowtype;
  item public.finished_garments%rowtype;
  request_kind text := p_data->>'kind';
  garment_data jsonb := case when p_data->>'kind' = 'custom' then p_data->'garment' end;
  line_data jsonb := case when p_data->>'kind' = 'wholesale' then p_data->'lines' end;
  pieces integer;
  labels jsonb;
  new_folio text;
  prefix text := 'S-' || extract(year from now() at time zone 'America/Merida')::text || '-';
begin
  if p_request is null or jsonb_typeof(p_data) is distinct from 'object' or coalesce(request_kind, '') not in ('custom', 'reserve', 'wholesale')
     or p_data - array['kind', 'garment', 'itemId', 'lines', 'quantity', 'name', 'note'] <> '{}'::jsonb then
    raise exception using errcode = '22023', message = 'Completa los datos de tu solicitud.';
  end if;
  -- El bloqueo del negocio también ordena los folios.
  select w.id, s.accepts_custom, s.accepts_reserve, s.wholesale_min into shop
    from public.workshops w join public.shop_profiles s on s.workshop_id = w.id
    where w.slug = p_slug and s.published for update of w;
  if not found then
    raise exception using errcode = '22023', message = 'Esta tienda no está disponible.';
  end if;
  select r.* into previous from public.shop_requests r where r.id = p_request;
  if found then
    if previous.client_id <> actor or previous.workshop_id <> shop.id then
      raise exception using errcode = '42501', message = 'Esta solicitud no es tuya.';
    end if;
    -- Reintentar un envío que sí llegó no crea otra solicitud.
    if previous.status <> 'draft' then return previous.folio; end if;
  elsif (select count(*) from public.shop_requests r where r.client_id = actor and r.status = 'draft') >= 30 then
    raise exception using errcode = '22023', message = 'Tienes 30 diseños guardados. Borra alguno para guardar otro.';
  end if;

  if request_kind = 'custom' then
    if not shop.accepts_custom then
      raise exception using errcode = '22023', message = 'Este negocio no recibe diseños a medida.';
    end if;
    pieces := workshop_private.validar_prenda_cotizacion(shop.id, garment_data);
    select jsonb_build_object('fabricName', f.name, 'fabricColorHex', f.color_hex, 'embroideries', coalesce((
        select jsonb_agg(jsonb_build_object('zone', e.value->>'zone', 'designName', d.name, 'threadName', t.name, 'threadColorHex', t.color_hex) order by e.pos)
        from jsonb_array_elements(coalesce(garment_data->'embroideries', '[]'::jsonb)) with ordinality e(value, pos)
        join public.embroidery_designs d on d.workshop_id = shop.id and d.id = (e.value->>'designId')::uuid
        join public.threads t on t.workshop_id = shop.id and t.id = (e.value->'threadIds'->>0)::uuid
      ), '[]'::jsonb))
      into labels from public.fabrics f where f.workshop_id = shop.id and f.id = (garment_data->>'fabricId')::uuid;
  elsif request_kind = 'wholesale' then
    if shop.wholesale_min is null then
      raise exception using errcode = '22023', message = 'Este negocio no vende por mayoreo.';
    end if;
    if jsonb_typeof(line_data) is distinct from 'array' or jsonb_array_length(line_data) not between 1 and 50 or exists (
      select 1 from jsonb_array_elements(line_data) e
      where jsonb_typeof(e.value) is distinct from 'object' or e.value - array['itemId', 'quantity'] <> '{}'::jsonb
        or coalesce(e.value->>'quantity', '') !~ '^[1-9][0-9]{0,2}$' or not exists (
          select 1 from public.finished_garments g
          where g.workshop_id = shop.id and g.id = (e.value->>'itemId')::uuid and g.published)
    ) or (select count(*) <> count(distinct e.value->>'itemId') from jsonb_array_elements(line_data) e) then
      raise exception using errcode = '22023', message = 'Revisa las prendas y las cantidades de tu pedido de mayoreo.';
    end if;
    select sum((e.value->>'quantity')::integer), jsonb_build_object(
        'businessName', (select w.name from public.workshop_members m join public.workshops w on w.id = m.workshop_id
          where m.user_id = actor and m.role = 'admin' and m.workshop_id <> shop.id order by w.name limit 1),
        'lines', jsonb_agg(jsonb_build_object('code', g.code, 'title', g.title, 'garment', g.garment, 'size', g.size,
          'quantity', (e.value->>'quantity')::integer, 'unitCents', g.unit_price_cents) order by e.pos))
      into pieces, labels
      from jsonb_array_elements(line_data) with ordinality e(value, pos)
      join public.finished_garments g on g.workshop_id = shop.id and g.id = (e.value->>'itemId')::uuid;
    if p_send and pieces < shop.wholesale_min then
      raise exception using errcode = '22023', message = format('El mayoreo en esta tienda empieza en %s piezas.', shop.wholesale_min);
    end if;
  else
    if not shop.accepts_reserve then
      raise exception using errcode = '22023', message = 'Este negocio no aparta prendas en línea.';
    end if;
    if coalesce(p_data->>'quantity', '') !~ '^[1-9][0-9]{0,2}$' then
      raise exception using errcode = '22023', message = 'Elige cuántas piezas quieres apartar.';
    end if;
    pieces := (p_data->>'quantity')::integer;
    select g.* into item from public.finished_garments g
      where g.workshop_id = shop.id and g.id = (p_data->>'itemId')::uuid and g.published;
    if not found then
      raise exception using errcode = '22023', message = 'Esta prenda ya no está en el catálogo.';
    end if;
    if p_send and item.stock < pieces then
      raise exception using errcode = '22023', message = 'No hay piezas suficientes en esa talla.';
    end if;
    labels := jsonb_build_object('code', item.code, 'title', item.title, 'garment', item.garment, 'size', item.size,
      'collar', item.collar, 'sleeve', item.sleeve, 'photoPath', item.photo_path, 'unitCents', item.unit_price_cents,
      'fabricName', coalesce((select f.name from public.fabrics f where f.workshop_id = shop.id and f.id = item.fabric_id), item.fabric_name),
      'fabricColorHex', coalesce(item.color_hex, (select f.color_hex from public.fabrics f where f.workshop_id = shop.id and f.id = item.fabric_id)));
  end if;

  if p_send then
    select c.* into profile from public.client_profiles c where c.user_id = actor;
    if not found then
      raise exception using errcode = '22023', message = 'Completa tu nombre y teléfono para enviar la solicitud.';
    end if;
    if (select count(*) from public.shop_requests r where r.client_id = actor and r.workshop_id = shop.id
        and r.status in ('sent', 'quoted', 'accepted', 'receipt')) >= 5 then
      raise exception using errcode = '22023', message = 'Ya tienes 5 solicitudes abiertas en esta tienda. Espera su respuesta o cancela alguna.';
    end if;
    select prefix || lpad(n::text, greatest(3, length(n::text)), '0') into new_folio from (
      select coalesce(max(substring(r.folio from length(prefix) + 1)::bigint), 0) + 1 as n
      from public.shop_requests r where r.workshop_id = shop.id and r.folio like prefix || '%'
    ) next;
  end if;

  insert into public.shop_requests as r (workshop_id, id, client_id, folio, kind, status, design_name, garment, item_id, lines, quantity,
    snapshot, client_note, contact_name, contact_phone, sent_at, updated_at)
  values (shop.id, p_request, actor, new_folio, request_kind, case when p_send then 'sent' else 'draft' end,
    btrim(coalesce(p_data->>'name', '')), garment_data, item.id, line_data, pieces, labels, btrim(coalesce(p_data->>'note', '')),
    profile.name, profile.phone, case when p_send then now() end, now())
  on conflict (workshop_id, id) do update set folio = excluded.folio, kind = excluded.kind, status = excluded.status,
    design_name = excluded.design_name, garment = excluded.garment, item_id = excluded.item_id, lines = excluded.lines, quantity = excluded.quantity,
    snapshot = excluded.snapshot, client_note = excluded.client_note, contact_name = excluded.contact_name,
    contact_phone = excluded.contact_phone, sent_at = excluded.sent_at, updated_at = excluded.updated_at;
  return new_folio;
exception
  when check_violation then
    raise exception using errcode = '22023', message = 'Revisa la cantidad (hasta 500 piezas) y el largo de tus notas.';
  when invalid_text_representation or numeric_value_out_of_range then
    raise exception using errcode = '22023', message = 'Revisa los datos de tu solicitud.';
end;
$$;

-- Acciones del cliente: aceptar la cotización, cancelar o borrar un borrador.
create function workshop_private.answer_client_request(p_request uuid, p_action text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := workshop_private.client_actor();
  request public.shop_requests%rowtype;
begin
  select r.* into request from public.shop_requests r where r.id = p_request and r.client_id = actor for update;
  if not found then
    raise exception using errcode = '42501', message = 'No encontramos esa solicitud en tu cuenta.';
  end if;
  if p_action = 'discard' and request.status = 'draft' then
    delete from public.shop_requests r where r.workshop_id = request.workshop_id and r.id = request.id;
  elsif p_action = 'accept' and request.status = 'quoted' then
    if request.kind = 'reserve' then
      perform workshop_private.hold_stock(request.workshop_id, request.item_id, -request.quantity, 'Apartado ' || request.folio, actor);
    end if;
    update public.shop_requests r set status = 'accepted', held = case when request.kind = 'reserve' then request.quantity else 0 end,
      updated_at = now() where r.workshop_id = request.workshop_id and r.id = request.id;
  elsif p_action = 'accept' and request.status = 'accepted' then
    return;
  elsif p_action = 'cancel' and request.status in ('sent', 'quoted', 'accepted') then
    if request.held > 0 then
      perform workshop_private.hold_stock(request.workshop_id, request.item_id, request.held, 'Cancelado ' || request.folio, actor);
    end if;
    update public.shop_requests r set status = 'cancelled', held = 0, closed_reason = nullif(btrim(p_reason), ''), updated_at = now()
      where r.workshop_id = request.workshop_id and r.id = request.id;
  else
    raise exception using errcode = '22023', message = 'La solicitud cambió. Actualiza la página y revisa su estado.';
  end if;
exception when check_violation then
  raise exception using errcode = '22023', message = 'El motivo admite hasta 300 caracteres.';
end;
$$;

create function workshop_private.attach_client_receipt(p_request uuid, p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := workshop_private.client_actor();
begin
  if not exists (select 1 from storage.objects o where o.bucket_id = 'receipts' and o.name = p_path) then
    raise exception using errcode = '22023', message = 'No encontramos el comprobante. Vuelve a subirlo.';
  end if;
  update public.shop_requests r set receipt_path = p_path, status = 'receipt', updated_at = now()
    where r.id = p_request and r.client_id = actor and r.status in ('accepted', 'receipt') and r.deposit_cents > 0;
  if not found then
    raise exception using errcode = '22023', message = 'Esta solicitud no está esperando un comprobante.';
  end if;
exception when check_violation then
  raise exception using errcode = '22023', message = 'El comprobante no corresponde a esta solicitud.';
end;
$$;

create function workshop_private.rate_client_request(p_request uuid, p_stars integer, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := workshop_private.client_actor();
begin
  update public.shop_requests r set rating = p_stars, rating_note = btrim(coalesce(p_note, ''))
    where r.id = p_request and r.client_id = actor and p_stars is not null and (r.status = 'completed' or exists (
      select 1 from public.production_orders p
      where p.workshop_id = r.workshop_id and p.order_id = r.order_id and p.stage = 'delivered'
    ));
  if not found then
    raise exception using errcode = '22023', message = 'Podrás calificar cuando recibas tu pedido.';
  end if;
exception when check_violation then
  raise exception using errcode = '22023', message = 'Elige de 1 a 5 estrellas y un comentario de hasta 300 caracteres.';
end;
$$;

-- Elimina la cuenta de quien compra. Lo entregado o cerrado se conserva en el negocio sin datos personales.
create function workshop_private.delete_client_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := workshop_private.client_actor();
begin
  if exists (select 1 from public.workshop_members m where m.user_id = actor) then
    raise exception using errcode = '22023',
      message = 'Tu cuenta pertenece a un negocio y sus registros dependen de ella. Pide la baja al correo de contacto del aviso de privacidad.';
  end if;
  perform 1 from public.shop_requests r where r.client_id = actor for update;
  if exists (select 1 from public.shop_requests r where r.client_id = actor and r.status in ('accepted', 'receipt', 'confirmed')) then
    raise exception using errcode = '22023', message = 'Tienes pedidos en curso. Termínalos o cancélalos antes de eliminar tu cuenta.';
  end if;
  delete from public.shop_requests r where r.client_id = actor and r.status = 'draft';
  update public.shop_requests r set status = 'cancelled', closed_reason = 'El cliente eliminó su cuenta.'
    where r.client_id = actor and r.status in ('sent', 'quoted');
  update public.shop_requests r set client_id = null, contact_name = 'Cuenta eliminada', contact_phone = null, client_note = '',
      receipt_path = null, rating_note = '', design_name = '', snapshot = r.snapshot - 'businessName', updated_at = now()
    where r.client_id = actor;
  update public.finished_garment_movements m set created_by = null
    where m.created_by = actor and m.kind in ('Apartado', 'Fin de apartado');
  delete from auth.users u where u.id = actor;
exception when foreign_key_violation then
  raise exception using errcode = '22023',
    message = 'Tu cuenta tiene registros de un negocio. Pide la baja al correo de contacto del aviso de privacidad.';
end;
$$;

create function workshop_private.client_requests()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'receiptFolder', r.workshop_id || '/' || r.id, 'folio', r.folio, 'kind', r.kind, 'shopSlug', w.slug, 'shopName', w.name, 'shopWhatsapp', s.whatsapp,
    'status', case when p.stage = 'delivered' then 'completed' else r.status end, 'stage', p.stage,
    'designName', r.design_name, 'garment', r.garment, 'itemId', r.item_id, 'lines', r.lines, 'quantity', r.quantity, 'snapshot', r.snapshot,
    'clientNote', r.client_note, 'unitCents', r.unit_cents, 'totalCents', r.total_cents, 'depositCents', r.deposit_cents,
    'readyOn', r.ready_on, 'shopNote', r.shop_note, 'hasReceipt', r.receipt_path is not null, 'closedReason', r.closed_reason,
    'rating', r.rating, 'ratingNote', r.rating_note, 'updatedAt', r.updated_at,
    'paymentInfo', case when r.status in ('accepted', 'receipt') and r.deposit_cents > 0 then s.payment_info end
  ) order by r.updated_at desc), '[]'::jsonb)
  from public.shop_requests r
  join public.workshops w on w.id = r.workshop_id
  left join public.shop_profiles s on s.workshop_id = r.workshop_id
  left join public.production_orders p on p.workshop_id = r.workshop_id and p.order_id = r.order_id
  where r.client_id = auth.uid();
$$;

-- 4) Respuesta del negocio ----------------------------------------------------------------------
create function workshop_private.quote_shop_request(
  p_workshop uuid, p_request uuid, p_unit_cents integer, p_deposit_cents integer, p_ready_on date, p_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  request public.shop_requests%rowtype;
begin
  perform workshop_private.fase3_autor(p_workshop, array['admin', 'counter']);
  select r.* into request from public.shop_requests r where r.workshop_id = p_workshop and r.id = p_request for update;
  if not found or request.status not in ('sent', 'quoted') then
    raise exception using errcode = '22023', message = 'La solicitud cambió. Actualiza la lista y revisa su estado.';
  end if;
  if p_ready_on is null or p_ready_on < (now() at time zone 'America/Merida')::date then
    raise exception using errcode = '22023', message = 'Elige una fecha de entrega de hoy en adelante.';
  end if;
  if coalesce(p_deposit_cents, 0) > 0 and coalesce((
    select btrim(s.payment_info) from public.shop_profiles s where s.workshop_id = p_workshop), '') = '' then
    raise exception using errcode = '22023', message = 'Agrega tus datos para recibir anticipos en Mi catálogo.';
  end if;
  update public.shop_requests r set status = 'quoted', unit_cents = p_unit_cents, deposit_cents = p_deposit_cents,
    ready_on = p_ready_on, shop_note = btrim(coalesce(p_note, '')), updated_at = now()
    where r.workshop_id = p_workshop and r.id = p_request;
exception when check_violation then
  raise exception using errcode = '22023', message = 'Revisa el precio y que el anticipo no supere el total.';
end;
$$;

create function workshop_private.reject_shop_request(p_workshop uuid, p_request uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := workshop_private.fase3_autor(p_workshop, array['admin', 'counter']);
  request public.shop_requests%rowtype;
begin
  select r.* into request from public.shop_requests r where r.workshop_id = p_workshop and r.id = p_request for update;
  if not found or not (request.status in ('sent', 'quoted', 'accepted', 'receipt') or (request.status = 'confirmed' and request.kind <> 'custom')) then
    raise exception using errcode = '22023', message = 'La solicitud ya no se puede rechazar.';
  end if;
  if nullif(btrim(p_reason), '') is null then
    raise exception using errcode = '22023', message = 'Escribe el motivo para tu cliente.';
  end if;
  if request.held > 0 then
    perform workshop_private.hold_stock(p_workshop, request.item_id, request.held, 'Liberado ' || request.folio, actor);
  end if;
  update public.shop_requests r set status = 'rejected', held = 0, closed_reason = btrim(p_reason), updated_at = now()
    where r.workshop_id = p_workshop and r.id = p_request;
exception when check_violation then
  raise exception using errcode = '22023', message = 'El motivo admite hasta 300 caracteres.';
end;
$$;

-- Confirma el anticipo recibido. A medida: crea el pedido y su ficha. Apartado y mayoreo: quedan por entregar.
create function workshop_private.confirm_shop_request(p_workshop uuid, p_request uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  request public.shop_requests%rowtype;
  customer uuid;
  new_folio text;
begin
  perform workshop_private.fase3_autor(p_workshop, array['admin', 'counter']);
  select r.* into request from public.shop_requests r where r.workshop_id = p_workshop and r.id = p_request for update;
  if not found then
    raise exception using errcode = '22023', message = 'No encontramos la solicitud.';
  end if;
  if request.status = 'confirmed' then
    return coalesce((select o.folio from public.orders o where o.workshop_id = p_workshop and o.id = request.order_id), request.folio);
  end if;
  if request.status not in ('accepted', 'receipt') then
    raise exception using errcode = '22023', message = 'Tu cliente todavía no acepta la cotización.';
  end if;
  if request.status = 'accepted' and request.deposit_cents > 0 then
    raise exception using errcode = '22023', message = 'Falta el comprobante del anticipo.';
  end if;

  select c.id into customer from public.customers c where c.workshop_id = p_workshop and c.client_user_id = request.client_id;
  if not found then
    insert into public.customers (workshop_id, name, phone, usual_size, client_user_id)
    values (p_workshop, request.contact_name, request.contact_phone,
      (select p.usual_size from public.client_profiles p where p.user_id = request.client_id), request.client_id)
    returning id into customer;
  end if;

  if request.kind = 'custom' then
    new_folio := workshop_private.confirm_order(p_workshop, p_request, customer, request.garment, request.unit_cents, request.deposit_cents);
    update public.orders o set due_on = request.ready_on where o.workshop_id = p_workshop and o.id = p_request;
  end if;
  update public.shop_requests r set status = 'confirmed', order_id = case when request.kind = 'custom' then p_request end, updated_at = now()
    where r.workshop_id = p_workshop and r.id = p_request;
  return coalesce(new_folio, request.folio);
end;
$$;

-- Entrega un apartado o un mayoreo: registra la venta con el anticipo y el resto.
create function workshop_private.deliver_shop_request(p_workshop uuid, p_request uuid, p_method text, p_cash_received bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := workshop_private.fase3_autor(p_workshop, array['admin', 'counter']);
  request public.shop_requests%rowtype;
  rest bigint;
  payments jsonb := '[]'::jsonb;
  sale_lines jsonb;
  new_folio text;
begin
  select r.* into request from public.shop_requests r where r.workshop_id = p_workshop and r.id = p_request for update;
  if found and request.status = 'completed' then return request.sale_folio; end if;
  if not found or request.kind = 'custom' or request.status <> 'confirmed' then
    raise exception using errcode = '22023', message = 'Esta solicitud no está lista para entregarse.';
  end if;
  rest := request.total_cents - request.deposit_cents;
  if request.deposit_cents > 0 then
    payments := payments || jsonb_build_object('method', 'Transferencia', 'amountCents', request.deposit_cents);
  end if;
  if rest > 0 then
    payments := payments || (jsonb_build_object('method', p_method, 'amountCents', rest)
      || case when p_method = 'Efectivo' then jsonb_build_object('cashReceivedCents', p_cash_received) else '{}'::jsonb end);
  end if;
  if request.held > 0 then
    perform workshop_private.hold_stock(p_workshop, request.item_id, request.held, 'Entrega ' || request.folio, actor);
  end if;
  select jsonb_agg(jsonb_build_object('itemId', g.id, 'quantity', (e.value->>'quantity')::integer, 'unitCents', request.unit_cents, 'expectedStock', g.stock))
    into sale_lines
    from jsonb_array_elements(coalesce(request.lines, jsonb_build_array(jsonb_build_object('itemId', request.item_id, 'quantity', request.quantity)))) e
    join public.finished_garments g on g.workshop_id = p_workshop and g.id = (e.value->>'itemId')::uuid;
  new_folio := workshop_private.register_sale(p_workshop, p_request,
    (select c.id from public.customers c where c.workshop_id = p_workshop and c.client_user_id = request.client_id),
    sale_lines, 0, payments);
  update public.shop_requests r set status = 'completed', held = 0, sale_folio = new_folio, updated_at = now()
    where r.workshop_id = p_workshop and r.id = p_request;
  return new_folio;
end;
$$;

-- 5) Comprobantes: bucket privado. El cliente sube el suyo y el equipo de ventas lo consulta. ------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create function workshop_private.can_upload_receipt(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shop_requests r
    where r.client_id = auth.uid() and r.status in ('accepted', 'receipt')
      and p_name ~ ('^' || r.workshop_id::text || '/' || r.id::text || '/[0-9a-f-]{36}\.(png|jpg|webp|pdf)$')
  );
$$;
create function workshop_private.can_read_receipt(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shop_requests r
    where r.workshop_id::text = split_part(p_name, '/', 1) and r.id::text = split_part(p_name, '/', 2)
      and (r.client_id = auth.uid() or exists (
        select 1 from public.workshop_members m
        where m.workshop_id = r.workshop_id and m.user_id = auth.uid() and m.role in ('admin', 'counter')
      ))
  );
$$;
-- El cliente puede borrar sus comprobantes cuando la solicitud ya se cerró, por ejemplo al eliminar su cuenta.
create function workshop_private.can_delete_receipt(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shop_requests r
    where r.client_id = auth.uid() and r.status in ('completed', 'rejected', 'cancelled')
      and r.workshop_id::text = split_part(p_name, '/', 1) and r.id::text = split_part(p_name, '/', 2)
  );
$$;
create policy receipts_delete_client on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and workshop_private.can_delete_receipt(objects.name));
create policy receipts_insert_client on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and workshop_private.can_upload_receipt(objects.name));
create policy receipts_read_parties on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and workshop_private.can_read_receipt(objects.name));

-- 6) La tienda pública dice qué solicitudes recibe, su calificación y los materiales para diseñar. ----
create or replace function workshop_private.public_shop(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'slug', w.slug, 'name', w.name, 'kind', w.kind, 'headline', s.headline, 'city', s.city,
    'address', s.address, 'hours', s.hours, 'whatsapp', s.whatsapp,
    'acceptsCustom', s.accepts_custom, 'acceptsReserve', s.accepts_reserve, 'wholesaleMin', s.wholesale_min,
    'rating', (select round(avg(r.rating), 1) from public.shop_requests r where r.workshop_id = w.id and r.rating is not null),
    'ratingCount', (select count(*) from public.shop_requests r where r.workshop_id = w.id and r.rating is not null),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'code', g.code, 'title', g.title, 'description', g.description, 'garment', g.garment, 'size', g.size,
        'fabricName', coalesce(f.name, g.fabric_name), 'colorHex', coalesce(g.color_hex, f.color_hex),
        'collar', g.collar, 'sleeve', g.sleeve, 'designName', d.name, 'embroideryNote', g.embroidery_note,
        'unitPriceCents', g.unit_price_cents, 'photoPath', g.photo_path, 'available', g.stock > 0
      ) order by g.garment, g.code)
      from public.finished_garments g
      left join public.fabrics f on f.workshop_id = g.workshop_id and f.id = g.fabric_id
      left join public.embroidery_designs d on d.workshop_id = g.workshop_id and d.id = g.design_id
      where g.workshop_id = w.id and g.published
    ), '[]'::jsonb)
  )
  from public.workshops w join public.shop_profiles s on s.workshop_id = w.id
  where w.slug = p_slug and s.published;
$$;

-- La lista de tiendas dice qué ofrece cada una y su calificación.
create or replace function workshop_private.public_shops()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(shop.data order by shop.name), '[]'::jsonb)
  from (
    select w.name, jsonb_build_object(
      'slug', w.slug, 'name', w.name, 'kind', w.kind, 'headline', s.headline, 'city', s.city,
      'acceptsCustom', s.accepts_custom, 'wholesaleMin', s.wholesale_min,
      'rating', (select round(avg(r.rating), 1) from public.shop_requests r where r.workshop_id = w.id and r.rating is not null),
      'productCount', (select count(*) from public.finished_garments g where g.workshop_id = w.id and g.published),
      'photoPath', (select g.photo_path from public.finished_garments g
        where g.workshop_id = w.id and g.published and g.photo_path is not null order by g.created_at desc limit 1)
    ) as data
    from public.workshops w join public.shop_profiles s on s.workshop_id = w.id
    where s.published
    order by w.name
    limit 200
  ) shop;
$$;

-- Nombre y color de los materiales, sin claves, existencias ni costos.
create function workshop_private.public_shop_materials(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'fabrics', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'colorHex', f.color_hex) order by f.name)
      from public.fabrics f where f.workshop_id = w.id), '[]'::jsonb),
    'threads', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'colorHex', t.color_hex) order by t.name)
      from public.threads t where t.workshop_id = w.id), '[]'::jsonb),
    'embroideries', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'blocks', coalesce(e.color_blocks, 1),
      'widthMm', e.width_mm, 'heightMm', e.height_mm) order by e.name)
      from public.embroidery_designs e where e.workshop_id = w.id), '[]'::jsonb)
  )
  from public.workshops w join public.shop_profiles s on s.workshop_id = w.id
  where w.slug = p_slug and s.published and s.accepts_custom;
$$;

-- 7) Funciones públicas y permisos --------------------------------------------------------------
create function public.set_workshop_shop_requests(p_workshop uuid, p_custom boolean, p_reserve boolean, p_wholesale_min integer, p_payment_info text)
returns void language sql security invoker set search_path = '' as $$
  select workshop_private.set_shop_requests(p_workshop, p_custom, p_reserve, p_wholesale_min, p_payment_info);
$$;
create function public.save_client_profile(p_name text, p_phone text, p_size text, p_chest numeric, p_length numeric, p_sleeve numeric)
returns void language sql security invoker set search_path = '' as $$
  select workshop_private.save_client_profile(p_name, p_phone, p_size, p_chest, p_length, p_sleeve);
$$;
create function public.set_client_favorite(p_slug text, p_on boolean)
returns void language sql security invoker set search_path = '' as $$
  select workshop_private.set_client_favorite(p_slug, p_on);
$$;
create function public.client_favorite_slugs()
returns setof text language sql stable security invoker set search_path = '' as $$
  select workshop_private.client_favorite_slugs();
$$;
create function public.save_client_request(p_slug text, p_request uuid, p_data jsonb, p_send boolean)
returns text language sql security invoker set search_path = '' as $$
  select workshop_private.save_client_request(p_slug, p_request, p_data, p_send);
$$;
create function public.answer_client_request(p_request uuid, p_action text, p_reason text default null)
returns void language sql security invoker set search_path = '' as $$
  select workshop_private.answer_client_request(p_request, p_action, p_reason);
$$;
create function public.attach_client_receipt(p_request uuid, p_path text)
returns void language sql security invoker set search_path = '' as $$
  select workshop_private.attach_client_receipt(p_request, p_path);
$$;
create function public.rate_client_request(p_request uuid, p_stars integer, p_note text)
returns void language sql security invoker set search_path = '' as $$
  select workshop_private.rate_client_request(p_request, p_stars, p_note);
$$;
create function public.delete_client_account()
returns void language sql security invoker set search_path = '' as $$
  select workshop_private.delete_client_account();
$$;
create function public.client_requests()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select workshop_private.client_requests();
$$;
create function public.quote_shop_request(p_workshop uuid, p_request uuid, p_unit_cents integer, p_deposit_cents integer, p_ready_on date, p_note text)
returns void language sql security invoker set search_path = '' as $$
  select workshop_private.quote_shop_request(p_workshop, p_request, p_unit_cents, p_deposit_cents, p_ready_on, p_note);
$$;
create function public.reject_shop_request(p_workshop uuid, p_request uuid, p_reason text)
returns void language sql security invoker set search_path = '' as $$
  select workshop_private.reject_shop_request(p_workshop, p_request, p_reason);
$$;
create function public.confirm_shop_request(p_workshop uuid, p_request uuid)
returns text language sql security invoker set search_path = '' as $$
  select workshop_private.confirm_shop_request(p_workshop, p_request);
$$;
create function public.deliver_shop_request(p_workshop uuid, p_request uuid, p_method text, p_cash_received bigint)
returns text language sql security invoker set search_path = '' as $$
  select workshop_private.deliver_shop_request(p_workshop, p_request, p_method, p_cash_received);
$$;
create function public.public_shop_materials(p_slug text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select workshop_private.public_shop_materials(p_slug);
$$;

revoke all on function workshop_private.client_actor(), workshop_private.hold_stock(uuid, uuid, integer, text, uuid)
  from public, anon, authenticated;

do $$
declare
  fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname in ('public', 'workshop_private') and p.proname in (
      'set_workshop_shop_requests', 'set_shop_requests', 'save_client_profile', 'set_client_favorite', 'client_favorite_slugs',
      'save_client_request', 'answer_client_request', 'attach_client_receipt', 'rate_client_request', 'client_requests',
      'quote_shop_request', 'reject_shop_request', 'confirm_shop_request', 'deliver_shop_request',
      'delete_client_account', 'can_upload_receipt', 'can_read_receipt', 'can_delete_receipt', 'public_shop_materials'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end;
$$;
grant execute on function workshop_private.public_shop_materials(text), public.public_shop_materials(text) to anon;
