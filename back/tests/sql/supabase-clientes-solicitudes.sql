begin;

-- Clientes, favoritos, solicitudes a medida, apartados, comprobante y calificación. Termina en rollback.
insert into auth.users(id, email) values
  ('c1000000-0000-4000-8000-000000000001', 'taller-c1@example.invalid'),
  ('c1000000-0000-4000-8000-000000000002', 'ana-c1@example.invalid'),
  ('c1000000-0000-4000-8000-000000000003', 'beto-c1@example.invalid'),
  ('c1000000-0000-4000-8000-000000000004', 'produccion-c1@example.invalid'),
  ('c1000000-0000-4000-8000-000000000005', 'tienda-c1@example.invalid');

create function pg_temp.assert_c1(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if p_ok is distinct from true then raise exception '%', p_message; end if;
end;
$$;
create function pg_temp.expect_c1(p_command text, p_state text) returns void language plpgsql security invoker as $$
begin
  begin
    execute p_command;
  exception when others then
    if sqlstate <> p_state then raise; end if;
    return;
  end;
  raise exception 'Se esperaba el código % en %', p_state, p_command;
end;
$$;
create function pg_temp.act_as(p_user int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', case when p_user = 0 then '' else 'c1000000-0000-4000-8000-00000000000' || p_user end, true);
$$;
create function pg_temp.garment_c1(p_changes jsonb default '{}') returns jsonb language sql as $$
  select '{"garment":"Guayabera tradicional","size":"40","quantity":2,"fabricId":"c1300000-0000-4000-8000-000000000001","collar":"Mao",
    "sleeve":"Larga","pockets":4,"frontPleats":6,"backPleats":3,"pleatWidthCm":0.3,"pleatGapCm":0.3,
    "embroideries":[{"zone":"chest-left","designId":"c1500000-0000-4000-8000-000000000001",
      "threadIds":["c1400000-0000-4000-8000-000000000001"],"repeat":1,"mirror":false}]}'::jsonb || p_changes;
$$;
create temp table ids_c1(key text primary key, id uuid, slug text) on commit drop;
grant all on ids_c1 to anon, authenticated;
grant execute on function pg_temp.assert_c1(boolean, text), pg_temp.expect_c1(text, text), pg_temp.act_as(int), pg_temp.garment_c1(jsonb)
  to anon, authenticated;

set local role authenticated;
select pg_temp.act_as(1);
insert into ids_c1(key, id) values ('taller', public.create_workshop('Taller C1 Tekit', 'maker'));
select pg_temp.act_as(5);
insert into ids_c1(key, id) values ('tienda', public.create_workshop('Tienda C1 Mérida', 'reseller'));
reset role;
update ids_c1 i set slug = w.slug from public.workshops w where w.id = i.id;
insert into public.workshop_members(workshop_id, user_id, role) select id, 'c1000000-0000-4000-8000-000000000004', 'production' from ids_c1 where key = 'taller';
insert into public.fabrics(workshop_id, id, code, name, stock_meters, color_hex)
  select id, 'c1300000-0000-4000-8000-000000000001', 'LINO', 'Lino arena', 20, '#D8C7A3' from ids_c1 where key = 'taller';
insert into public.threads(workshop_id, id, code, name, stock_spools, color_hex)
  select id, 'c1400000-0000-4000-8000-000000000001', 'AZUL', 'Azul añil', 5, '#1F4E79' from ids_c1 where key = 'taller';
insert into public.embroidery_designs(workshop_id, id, code, name)
  select id, 'c1500000-0000-4000-8000-000000000001', 'FLOR', 'Flor de mayo' from ids_c1 where key = 'taller';

-- 1) Configurar qué solicitudes se reciben.
set local role authenticated;
select pg_temp.act_as(5);
do $$
declare shop uuid := (select id from ids_c1 where key = 'tienda');
begin
  perform pg_temp.expect_c1(format('select public.set_workshop_shop_requests(%L, false, true, null, '''')', shop), '22023');
  perform public.set_workshop_shop_profile(shop, true, '', 'Mérida', '', '', null);
  -- Una tienda que revende no ofrece diseños a medida.
  perform pg_temp.expect_c1(format('select public.set_workshop_shop_requests(%L, true, true, null, '''')', shop), '22023');
end;
$$;
select pg_temp.act_as(1);
do $$
declare shop uuid := (select id from ids_c1 where key = 'taller');
begin
  perform public.set_workshop_shop_profile(shop, true, '', 'Tekit', '', '', '9991234567');
  perform public.save_workshop_product(shop, 'c1600000-0000-4000-8000-000000000001', '{"code":"HECHA-40","title":"Guayabera hecha",
    "description":"","garment":"Guayabera tradicional","size":"40","fabricId":"c1300000-0000-4000-8000-000000000001","fabricName":null,
    "colorHex":null,"collar":"Camisero","sleeve":"Larga","designId":null,"embroideryNote":"","unitCents":80000,"published":true}');
  perform public.move_workshop_finished_stock(shop, 'c1600000-0000-4000-8000-000000000001', 0, 'Producción terminada', 3, null, null, null);
end;
$$;

-- 2) Sin cuenta: materiales solo si la tienda recibe diseños, y sin claves ni existencias.
set local role anon;
select pg_temp.act_as(0);
select pg_temp.assert_c1(public.public_shop_materials((select slug from ids_c1 where key = 'taller')) is null, 'Materiales visibles antes de activarlos');
set local role authenticated;
select pg_temp.act_as(1);
select public.set_workshop_shop_requests((select id from ids_c1 where key = 'taller'), true, true, 4, '  Banco Prueba, a nombre de Taller C1  ');
set local role anon;
select pg_temp.act_as(0);
do $$
declare
  shop text := (select slug from ids_c1 where key = 'taller');
  materials jsonb := public.public_shop_materials(shop);
begin
  perform pg_temp.assert_c1(materials->'fabrics'->0 = '{"id":"c1300000-0000-4000-8000-000000000001","name":"Lino arena","colorHex":"#D8C7A3"}'::jsonb,
    'La tela pública solo lleva nombre y color');
  perform pg_temp.assert_c1(not (materials->'threads'->0 ? 'code') and not (materials->'embroideries'->0 ? 'dstPath'), 'Se filtran claves o archivos');
  perform pg_temp.assert_c1((public.public_shop(shop)->>'acceptsCustom')::boolean and not (public.public_shop(shop) ? 'paymentInfo'),
    'La página pública no debe mostrar los datos bancarios');
  perform pg_temp.expect_c1(format('select public.save_client_request(%L, gen_random_uuid(), ''{}'', true)', shop), '42501');
  perform pg_temp.expect_c1('select public.client_requests()', '42501');
  perform pg_temp.expect_c1('select count(*) from public.shop_requests', '42501');
  perform pg_temp.expect_c1('select count(*) from public.client_profiles', '42501');
end;
$$;

-- 3) Borrador privado, perfil obligatorio para enviar, envío y reintento.
set local role authenticated;
select pg_temp.act_as(2);
do $$
declare
  shop text := (select slug from ids_c1 where key = 'taller');
  custom uuid := 'c1700000-0000-4000-8000-000000000001';
  data jsonb := jsonb_build_object('kind', 'custom', 'garment', pg_temp.garment_c1(), 'name', 'Para la boda', 'note', 'Tela ligera');
  folio text;
begin
  perform pg_temp.assert_c1(public.save_client_request(shop, custom, data, false) is null, 'Un borrador no lleva folio');
  perform pg_temp.expect_c1(format('select public.save_client_request(%L, %L, %L, true)', shop, custom, data), '22023');
  perform pg_temp.expect_c1('select public.save_client_profile(''A'', ''9990000000'', null, null, null, null)', '22023');
  perform pg_temp.expect_c1('select public.save_client_profile(''Ana Prueba'', ''999'', null, null, null, null)', '22023');
  perform public.save_client_profile('Ana Prueba', '9990000000', '40', 102.5, 74, null);
  perform pg_temp.expect_c1(format('select public.save_client_request(%L, gen_random_uuid(), %L, true)', shop,
    jsonb_build_object('kind', 'custom', 'garment', pg_temp.garment_c1('{"fabricId":"c1300000-0000-4000-8000-0000000000ff"}'))), '22023');
  folio := public.save_client_request(shop, custom, data, true);
  perform pg_temp.assert_c1(folio ~ '^S-[0-9]{4}-001$', 'Folio inesperado: ' || coalesce(folio, 'nulo'));
  perform pg_temp.assert_c1(public.save_client_request(shop, custom, data, true) = folio, 'Reintentar debe devolver el mismo folio');
  perform pg_temp.assert_c1(public.client_requests()->0->'snapshot'->>'fabricName' = 'Lino arena', 'Falta el nombre de la tela');
  perform pg_temp.assert_c1((select count(*) from public.shop_requests) = 0, 'El cliente no lee la tabla directa');
  -- Favoritos.
  perform public.set_client_favorite(shop, true);
  perform public.set_client_favorite(shop, true);
  perform pg_temp.assert_c1((select array_agg(s) from public.client_favorite_slugs() s) = array[shop], 'Favorito incorrecto');
  -- No puede aceptar antes de la cotización ni usar funciones del negocio.
  perform pg_temp.expect_c1(format('select public.answer_client_request(%L, ''accept'')', custom), '22023');
  perform pg_temp.expect_c1(format('select public.quote_shop_request(%L, %L, 100, 0, current_date, '''')',
    (select id from ids_c1 where key = 'taller'), custom), '42501');
end;
$$;

-- 4) Otro cliente no ve ni toca la solicitud.
select pg_temp.act_as(3);
do $$
declare
  shop text := (select slug from ids_c1 where key = 'taller');
  custom uuid := 'c1700000-0000-4000-8000-000000000001';
begin
  perform pg_temp.assert_c1(public.client_requests() = '[]'::jsonb, 'Beto no debe ver solicitudes ajenas');
  perform pg_temp.assert_c1((select count(*) from public.client_profiles) = 0, 'Beto no debe ver perfiles ajenos');
  perform pg_temp.expect_c1(format('select public.answer_client_request(%L, ''cancel'')', custom), '42501');
  perform pg_temp.expect_c1(format('select public.save_client_request(%L, %L, ''{"kind":"reserve"}'', false)', shop, custom), '42501');
end;
$$;

-- 5) Producción no ve solicitudes; otro negocio tampoco.
select pg_temp.act_as(4);
select pg_temp.assert_c1((select count(*) from public.shop_requests) = 0, 'Producción no debe ver solicitudes');
select pg_temp.act_as(5);
select pg_temp.assert_c1((select count(*) from public.shop_requests) = 0, 'Otro negocio no debe ver la solicitud');

-- 6) Cotización del taller.
select pg_temp.act_as(1);
do $$
declare
  shop uuid := (select id from ids_c1 where key = 'taller');
  custom uuid := 'c1700000-0000-4000-8000-000000000001';
begin
  perform pg_temp.assert_c1((select count(*) = 1 and max(contact_phone) = '9990000000' from public.shop_requests), 'El taller debe ver la solicitud y el contacto');
  perform pg_temp.expect_c1(format('select public.quote_shop_request(%L, %L, 120000, 300000, current_date + 20, '''')', shop, custom), '22023');
  perform pg_temp.expect_c1(format('select public.quote_shop_request(%L, %L, 120000, 100000, current_date - 5, '''')', shop, custom), '22023');
  perform pg_temp.expect_c1(format('select public.quote_shop_request(%L, %L, null, 0, current_date + 20, '''')', shop, custom), '22023');
  perform public.quote_shop_request(shop, custom, 120000, 100000, current_date + 20, 'Incluye bordado');
  perform pg_temp.expect_c1(format('select public.confirm_shop_request(%L, %L)', shop, custom), '22023');
end;
$$;

-- 7) El cliente acepta y sube el comprobante. Los datos para pagar aparecen solo entonces.
select pg_temp.act_as(2);
do $$
declare custom uuid := 'c1700000-0000-4000-8000-000000000001';
begin
  perform pg_temp.assert_c1(public.client_requests()->0->>'paymentInfo' is null, 'Datos de pago visibles antes de aceptar');
  perform pg_temp.assert_c1((public.client_requests()->0->>'totalCents')::int = 240000, 'Total incorrecto');
  perform public.answer_client_request(custom, 'accept');
  perform public.answer_client_request(custom, 'accept');
  perform pg_temp.assert_c1(public.client_requests()->0->>'paymentInfo' = 'Banco Prueba, a nombre de Taller C1', 'Faltan los datos de pago');
  perform pg_temp.expect_c1(format('select public.attach_client_receipt(%L, ''otra/ruta.png'')', custom), '22023');
end;
$$;
select pg_temp.act_as(1);
select pg_temp.expect_c1(format('select public.confirm_shop_request(%L, %L)', (select id from ids_c1 where key = 'taller'),
  'c1700000-0000-4000-8000-000000000001'), '22023');

-- Política del bucket: solo la clienta sube a la carpeta de su solicitud; ella y el taller lo leen.
create function pg_temp.receipt_c1() returns text language sql as $$
  select id || '/c1700000-0000-4000-8000-000000000001/c1800000-0000-4000-8000-000000000001.png' from ids_c1 where key = 'taller';
$$;
grant execute on function pg_temp.receipt_c1() to authenticated;
select pg_temp.act_as(3);
select pg_temp.expect_c1(format('insert into storage.objects(bucket_id, name) values (''receipts'', %L)', pg_temp.receipt_c1()), '42501');
select pg_temp.act_as(2);
insert into storage.objects(bucket_id, name) values ('receipts', pg_temp.receipt_c1());
select public.attach_client_receipt('c1700000-0000-4000-8000-000000000001', pg_temp.receipt_c1());
select pg_temp.assert_c1((select count(*) from storage.objects where bucket_id = 'receipts') = 1, 'La clienta debe ver su comprobante');
select pg_temp.act_as(3);
select pg_temp.assert_c1((select count(*) from storage.objects where bucket_id = 'receipts') = 0, 'Comprobante visible para otra persona');
select pg_temp.act_as(4);
select pg_temp.assert_c1((select count(*) from storage.objects where bucket_id = 'receipts') = 0, 'Producción no debe ver comprobantes');

-- 8) Confirmar crea cliente, pedido con anticipo, fecha y ficha. Reintentar no duplica.
select pg_temp.act_as(1);
do $$
declare
  shop uuid := (select id from ids_c1 where key = 'taller');
  custom uuid := 'c1700000-0000-4000-8000-000000000001';
  folio text;
begin
  perform pg_temp.assert_c1((select count(*) from storage.objects where bucket_id = 'receipts') = 1, 'El taller debe ver el comprobante');
  folio := public.confirm_shop_request(shop, custom);
  perform pg_temp.assert_c1(folio like 'TK-%' and public.confirm_shop_request(shop, custom) = folio, 'Confirmar debe devolver el pedido');
  perform pg_temp.assert_c1((select count(*) = 1 and max(due_on) = current_date + 20 from public.orders where workshop_id = shop), 'Pedido incorrecto');
  perform pg_temp.assert_c1((select sum(amount_cents) = 100000 from public.payments where workshop_id = shop), 'Anticipo incorrecto');
  perform pg_temp.assert_c1((select count(*) = 1 and max(name) = 'Ana Prueba' from public.customers where workshop_id = shop), 'Cliente incorrecto');
  perform pg_temp.expect_c1(format('select public.reject_shop_request(%L, %L, ''No'')', shop, custom), '22023');
end;
$$;
select pg_temp.act_as(2);
select pg_temp.assert_c1(public.client_requests()->0->>'stage' = 'pending', 'La clienta debe ver la etapa de su pedido');
select pg_temp.expect_c1('select public.rate_client_request(''c1700000-0000-4000-8000-000000000001'', 5, '''')', '22023');

-- 9) Apartado: aceptar descuenta, cancelar devuelve, entregar registra la venta sin descontar dos veces.
do $$
declare
  shop text := (select slug from ids_c1 where key = 'taller');
  data jsonb := '{"kind":"reserve","itemId":"c1600000-0000-4000-8000-000000000001","quantity":2}';
begin
  perform pg_temp.expect_c1(format('select public.save_client_request(%L, gen_random_uuid(), %L, true)', shop, data || '{"quantity":9}'), '22023');
  perform public.save_client_request(shop, 'c1700000-0000-4000-8000-000000000002', data, true);
  perform public.save_client_request(shop, 'c1700000-0000-4000-8000-000000000003', data, true);
end;
$$;
select pg_temp.act_as(1);
do $$
declare shop uuid := (select id from ids_c1 where key = 'taller');
begin
  perform public.quote_shop_request(shop, 'c1700000-0000-4000-8000-000000000002', 80000, 0, current_date, '');
  perform public.quote_shop_request(shop, 'c1700000-0000-4000-8000-000000000003', 80000, 0, current_date, '');
end;
$$;
select pg_temp.act_as(2);
select public.answer_client_request('c1700000-0000-4000-8000-000000000002', 'accept');
-- Quedaba 1 pieza: el segundo apartado de 2 no cabe.
select pg_temp.expect_c1('select public.answer_client_request(''c1700000-0000-4000-8000-000000000003'', ''accept'')', '22023');
select public.answer_client_request('c1700000-0000-4000-8000-000000000002', 'cancel', 'Cambié de idea');
select public.answer_client_request('c1700000-0000-4000-8000-000000000003', 'accept');
select pg_temp.act_as(1);
do $$
declare
  shop uuid := (select id from ids_c1 where key = 'taller');
  reserve uuid := 'c1700000-0000-4000-8000-000000000003';
  folio text;
begin
  perform pg_temp.assert_c1((select stock = 1 from public.finished_garments where workshop_id = shop), 'Deben quedar 1 disponible y 2 apartadas');
  perform public.confirm_shop_request(shop, reserve);
  perform pg_temp.expect_c1(format('select public.deliver_shop_request(%L, %L, ''Efectivo'', 1000)', shop, reserve), '22023');
  folio := public.deliver_shop_request(shop, reserve, 'Efectivo', 200000);
  perform pg_temp.assert_c1(folio like 'V-%' and public.deliver_shop_request(shop, reserve, 'Efectivo', 200000) = folio, 'La entrega debe registrar una sola venta');
  perform pg_temp.assert_c1((select stock = 1 from public.finished_garments where workshop_id = shop), 'La entrega no debe descontar dos veces');
  perform pg_temp.assert_c1((select total_cents = 160000 from public.counter_sales where workshop_id = shop), 'Venta incorrecta');
  perform pg_temp.assert_c1((select count(*) from public.customers where workshop_id = shop) = 1, 'No debe duplicar a la clienta');
  perform pg_temp.assert_c1((select sum(quantity_delta) = 1 from public.finished_garment_movements where workshop_id = shop),
    'Los movimientos deben sumar la existencia');
end;
$$;

-- Mayoreo: respeta el mínimo, junta tallas y la entrega descuenta cada una.
select pg_temp.act_as(5);
do $$
declare
  shop text := (select slug from ids_c1 where key = 'taller');
  bulk uuid := 'c1700000-0000-4000-8000-000000000004';
  item jsonb := '{"itemId":"c1600000-0000-4000-8000-000000000001"}';
begin
  perform public.save_client_profile('Tere Tienda', '9995550000', null, null, null, null);
  perform pg_temp.expect_c1(format('select public.save_client_request(%L, gen_random_uuid(), %L, true)', shop,
    jsonb_build_object('kind', 'wholesale', 'lines', jsonb_build_array(item || '{"quantity":3}'))), '22023');
  perform pg_temp.expect_c1(format('select public.save_client_request(%L, gen_random_uuid(), %L, true)', shop,
    jsonb_build_object('kind', 'wholesale', 'lines', jsonb_build_array(item || '{"quantity":3}', item || '{"quantity":3}'))), '22023');
  perform public.save_client_request(shop, bulk, jsonb_build_object('kind', 'wholesale', 'lines', jsonb_build_array(item || '{"quantity":4}')), true);
  perform pg_temp.assert_c1(public.client_requests()->0->'snapshot'->>'businessName' = 'Tienda C1 Mérida', 'El mayoreo debe decir qué negocio compra');
end;
$$;
select pg_temp.act_as(1);
select public.quote_shop_request((select id from ids_c1 where key = 'taller'), 'c1700000-0000-4000-8000-000000000004', 60000, 0, current_date + 15, '');
select pg_temp.act_as(5);
select public.answer_client_request('c1700000-0000-4000-8000-000000000004', 'accept');
select pg_temp.act_as(1);
do $$
declare
  shop uuid := (select id from ids_c1 where key = 'taller');
  bulk uuid := 'c1700000-0000-4000-8000-000000000004';
begin
  perform public.confirm_shop_request(shop, bulk);
  -- Solo hay 1 pieza: primero se produce lo que falta.
  perform pg_temp.expect_c1(format('select public.deliver_shop_request(%L, %L, ''Transferencia'', null)', shop, bulk), '22023');
  perform public.move_workshop_finished_stock(shop, 'c1600000-0000-4000-8000-000000000001', 1, 'Producción terminada', 5, null, null, null);
  perform public.deliver_shop_request(shop, bulk, 'Transferencia', null);
  perform pg_temp.assert_c1((select stock = 2 from public.finished_garments where workshop_id = shop), 'El mayoreo debe descontar 4 de 6');
end;
$$;

-- 10) Calificar solo lo recibido, y la calificación se publica.
select pg_temp.act_as(2);
select pg_temp.expect_c1('select public.rate_client_request(''c1700000-0000-4000-8000-000000000003'', 9, '''')', '22023');
select public.rate_client_request('c1700000-0000-4000-8000-000000000003', 4, 'Muy bien');
select pg_temp.assert_c1((public.public_shop((select slug from ids_c1 where key = 'taller'))->>'rating')::numeric = 4, 'Calificación pública incorrecta');

-- 11) Eliminar la cuenta: nunca la del equipo ni con pedidos en curso; lo cerrado queda sin datos personales.
select pg_temp.act_as(1);
select pg_temp.expect_c1('select public.delete_client_account()', '22023');
reset role;
create temp table open_c1 on commit drop as
  select client_id, count(*) filter (where status in ('accepted', 'receipt', 'confirmed')) as open, count(*) as total
  from public.shop_requests group by client_id;
set local role authenticated;
select pg_temp.act_as(2);
do $$
begin
  begin
    perform public.delete_client_account();
  exception when sqlstate '22023' then
    null;
  end;
end;
$$;
reset role;
select pg_temp.assert_c1(
  exists (select 1 from auth.users where id = 'c1000000-0000-4000-8000-000000000002')
    = exists (select 1 from open_c1 where client_id = 'c1000000-0000-4000-8000-000000000002' and open > 0),
  'La cuenta solo se elimina sin pedidos en curso');
-- Un pedido a medida ya entregado cuenta como cerrado aunque la solicitud siga «confirmed».
update public.production_orders p set stage = 'delivered'
  from public.shop_requests r where r.client_id = 'c1000000-0000-4000-8000-000000000002' and r.workshop_id = p.workshop_id and r.order_id = p.order_id;
select pg_temp.assert_c1(exists (select 1 from public.shop_requests where client_id = 'c1000000-0000-4000-8000-000000000002' and status = 'confirmed' and order_id is not null),
  'Falta un pedido a medida confirmado para probar la baja');
-- Con todo cerrado sí se elimina.
update public.shop_requests set status = 'completed' where client_id = 'c1000000-0000-4000-8000-000000000002' and status in ('accepted', 'receipt', 'confirmed') and order_id is null;
set local role authenticated;
do $$
begin
  if exists (select 1 from public.client_profiles) then perform public.delete_client_account(); end if;
end;
$$;
reset role;
select pg_temp.assert_c1(not exists (select 1 from auth.users where id = 'c1000000-0000-4000-8000-000000000002'), 'La cuenta debe eliminarse');
select pg_temp.assert_c1(not exists (select 1 from public.client_profiles where user_id = 'c1000000-0000-4000-8000-000000000002'), 'El perfil debe borrarse');
select pg_temp.assert_c1(exists (select 1 from public.shop_requests where client_id is null and contact_name = 'Cuenta eliminada')
  and not exists (select 1 from public.shop_requests where client_id is null and (contact_phone is not null or client_note <> '' or receipt_path is not null)),
  'Lo cerrado debe conservarse sin datos personales');

rollback;
