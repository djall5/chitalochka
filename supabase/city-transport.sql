begin;
create or replace function public.city_catalog()
returns table(item_id text, price integer, width integer, height integer)
language sql immutable set search_path=pg_catalog,pg_temp
as $$ values ('car',50,2,1), ('taxi',60,2,1), ('bus',100,3,1), ('truck',75,3,1), ('cottage',60,3,2), ('townhouse',90,3,2), ('library',120,4,3), ('playground',80,4,3), ('police',130,4,3), ('fire',130,4,3), ('school',150,5,3), ('bakery',90,3,2), ('tree',20,2,2), ('birch',25,2,2), ('fir',25,2,2), ('bush',15,2,1), ('lilac',20,2,2), ('berryBush',25,2,1), ('flowerBox',20,3,1), ('roseGarden',25,2,2), ('flowers',15,2,1), ('bench',15,2,1), ('lamp',20,1,1), ('fountain',70,3,3); $$;
revoke all on function public.city_catalog() from public,anon,authenticated;

create or replace function public.mutate_student_city_roads(p_action jsonb,p_student_id text default null,p_token_hash text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare t uuid; s text; r jsonb; st jsonb; roads jsonb; asphalt jsonb; entry jsonb; cell_id integer; cost integer:=0; spent integer; surface text;
begin
if p_token_hash is not null then select teacher_id,student_id into t,s from public.student_portal_links where token_hash=p_token_hash;
elsif auth.uid() is not null then t:=auth.uid(); s:=p_student_id; end if;
if t is null or s is null then raise exception 'Нет доступа к городу.'; end if;
perform 1 from public.teacher_workspaces where user_id=t for update;
r:=public.read_student_desert(s,p_token_hash);
insert into public.student_deserts(teacher_id,student_id,state) values(t,s,r->'desert') on conflict do nothing;
select state into st from public.student_deserts where teacher_id=t and student_id=s for update;
roads:=coalesce(st->'city'->'roads','[]'::jsonb); asphalt:=coalesce(st->'city'->'asphalt','[]'::jsonb); spent:=coalesce((st->>'spent')::integer,0);
surface:=coalesce(p_action->>'surface','pavers');
if p_action->>'type' is null or p_action->>'type' not in ('build','remove') or surface not in ('pavers','asphalt') then raise exception 'Неизвестный материал дороги.'; end if;
if jsonb_typeof(p_action->'cells') is distinct from 'array' then raise exception 'Некорректная дорога.'; end if;
if jsonb_array_length(p_action->'cells')>480 then raise exception 'Слишком длинная дорога.'; end if;
for entry in select distinct value from jsonb_array_elements(p_action->'cells') loop
if jsonb_typeof(entry)<>'number' or entry::text !~ '^[0-9]{1,3}$' then raise exception 'Некорректный участок.'; end if;
cell_id:=entry::text::integer;
if cell_id<0 or cell_id>=480 then raise exception 'Участок за пределами города.'; end if;
if p_action->>'type'='build' and not roads @> jsonb_build_array(cell_id) then
roads:=roads||jsonb_build_array(cell_id);
if surface='asphalt' then asphalt:=asphalt||jsonb_build_array(cell_id); cost:=cost+8; else cost:=cost+5; end if;
elsif p_action->>'type'='remove' and roads @> jsonb_build_array(cell_id) then
cost:=cost-case when asphalt @> jsonb_build_array(cell_id) then 8 else 5 end;
select coalesce(jsonb_agg(value),'[]'::jsonb) into roads from jsonb_array_elements(roads) where value<>to_jsonb(cell_id);
select coalesce(jsonb_agg(value),'[]'::jsonb) into asphalt from jsonb_array_elements(asphalt) where value<>to_jsonb(cell_id);
end if;
end loop;
if cost>0 and (r->>'earned')::integer-spent<cost then raise exception 'Не хватает баллов для строительства.'; end if;
if spent+cost<0 then raise exception 'Некорректный баланс.'; end if;
st:=st||jsonb_build_object('spent',spent+cost,'city',coalesce(st->'city','{}'::jsonb)||jsonb_build_object('roads',roads,'asphalt',asphalt));
update public.student_deserts set state=st,updated_at=now() where teacher_id=t and student_id=s;
return jsonb_build_object('city',st->'city','available',greatest(0,(r->>'earned')::integer-spent-cost));
end; $$;
revoke all on function public.mutate_student_city_roads(jsonb,text,text) from public,anon;
grant execute on function public.mutate_student_city_roads(jsonb,text,text) to anon,authenticated;

commit;
