-- Un diseño a medida ya entregado no impide eliminar la cuenta. La entrega se registra en producción
-- y la solicitud se quedaba «confirmed»; ahora se cierra antes de revisar los pedidos en curso.
-- El resto de la función es igual y conserva sus permisos.
create or replace function workshop_private.delete_client_account()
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
  update public.shop_requests r set status = 'completed'
    where r.client_id = actor and r.status = 'confirmed' and exists (
      select 1 from public.production_orders p
      where p.workshop_id = r.workshop_id and p.order_id = r.order_id and p.stage = 'delivered'
    );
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
