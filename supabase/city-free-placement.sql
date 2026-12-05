begin;
create or replace function public.customize_student_city_object(p_action jsonb,p_student_id text default null,p_token_hash text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare t uuid; s text; r jsonb; st jsonb; objs jsonb; obj jsonb; idx integer; px numeric; py numeric; sc numeric; cost integer:=0; w integer; h integer; ident text; item text;
begin
if p_token_hash is not null then select teacher_id,student_id into t,s from public.student_portal_links where token_hash=p_token_hash;
elsif auth.uid() is not null then t:=auth.uid(); s:=p_student_id; end if;
if t is null or s is null then raise exception 'Нет доступа к городу.'; end if;
perform 1 from public.teacher_workspaces where user_id=t for update;
r:=public.read_student_desert(s,p_token_hash);
insert into public.student_deserts(teacher_id,student_id,state) values(t,s,r->'desert') on conflict do nothing;
select state into st from public.student_deserts where teacher_id=t and student_id=s for update;
objs:=coalesce(st->'city'->'objects','[]'::jsonb);
ident:=p_action->>'id';
if ident is null or ident !~ '^[a-zA-Z0-9-]{1,80}$' or p_action->>'type' is null or p_action->>'type' not in ('place','edit') then raise exception 'Некорректный предмет.'; end if;
select value,(ordinality-1)::integer into obj,idx from jsonb_array_elements(objs) with ordinality where value->>'id'=ident limit 1;
if p_action->>'type'='edit' then
if obj is null then raise exception 'Предмет уже убран. Обнови город.'; end if;
item:=obj->>'itemId';
if jsonb_typeof(p_action->'scale') is distinct from 'number' or jsonb_typeof(p_action->'mirrored') is distinct from 'boolean' then raise exception 'Некорректный размер или отражение.'; end if;
sc:=(p_action->>'scale')::numeric;
if sc<0.5 or sc>1.5 then raise exception 'Выбери размер от 50%% до 150%%.'; end if;
else item:=p_action->>'itemId'; end if;
if jsonb_typeof(p_action->'x') is distinct from 'number' or jsonb_typeof(p_action->'y') is distinct from 'number' then raise exception 'Выбери место на поле.'; end if;
px:=(p_action->>'x')::numeric; py:=(p_action->>'y')::numeric;
select width,height into w,h from public.city_catalog() where item_id=item;
if w is null or px<0 or py<0 or px+w>40 or py+h>12 then raise exception 'Предмет должен помещаться на поле.'; end if;
if p_action->>'type'='place' then
if obj is not null then
if obj->>'itemId' is distinct from item or (obj->>'x')::numeric is distinct from px or (obj->>'y')::numeric is distinct from py then raise exception 'Покупка уже обработана.'; end if;
else
select price into cost from public.city_catalog() where item_id=item;
if (r->>'earned')::integer-coalesce((st->>'spent')::integer,0)<cost then raise exception 'Не хватает баллов для покупки.'; end if;
obj:=jsonb_build_object('id',ident,'itemId',item,'cell',floor(py)::integer*40+floor(px)::integer,'x',px,'y',py,'paid',cost);
if p_action ? 'scale' and (jsonb_typeof(p_action->'scale') is distinct from 'number' or (p_action->>'scale')::numeric < 0.5 or (p_action->>'scale')::numeric > 1.5) then raise exception 'Некорректный размер.'; end if;
if p_action ? 'mirrored' and jsonb_typeof(p_action->'mirrored') is distinct from 'boolean' then raise exception 'Некорректное отражение.'; end if;
if p_action ? 'direction' and coalesce(p_action->>'direction','') not in ('side','front','back') then raise exception 'Неизвестный ракурс.'; end if;
obj:=obj||jsonb_build_object('scale',coalesce((p_action->>'scale')::numeric,1),'mirrored',coalesce((p_action->>'mirrored')::boolean,false),'direction',coalesce(p_action->>'direction','side'));
objs:=objs||jsonb_build_array(obj);
end if;
else
obj:=obj||jsonb_build_object('cell',floor(py)::integer*40+floor(px)::integer,'x',px,'y',py,'scale',sc,'mirrored',(p_action->>'mirrored')::boolean);
if p_action ? 'direction' and coalesce(p_action->>'direction','') not in ('side','front','back') then raise exception 'Неизвестный ракурс машины.'; end if;
obj:=obj||jsonb_build_object('direction',coalesce(p_action->>'direction',obj->>'direction','side'));
objs:=jsonb_set(objs,array[idx::text],obj);
end if;
st:=st||jsonb_build_object('spent',coalesce((st->>'spent')::integer,0)+cost,'city',coalesce(st->'city','{}'::jsonb)||jsonb_build_object('objects',objs));
update public.student_deserts set state=st,updated_at=now() where teacher_id=t and student_id=s;
return jsonb_build_object('city',st->'city','available',greatest(0,(r->>'earned')::integer-(st->>'spent')::integer));
end; $$;
revoke all on function public.customize_student_city_object(jsonb,text,text) from public,anon;
grant execute on function public.customize_student_city_object(jsonb,text,text) to anon,authenticated;
commit;
