-- Free visual edits, preserving plots, purchases and shared wallet.
begin;
create or replace function public.edit_student_city_object(p_action jsonb, p_student_id text default null, p_token_hash text default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_teacher uuid; v_student text; v_result jsonb; v_state jsonb;
  v_objects jsonb; v_object jsonb; v_index integer; v_scale numeric;
begin
  if p_token_hash is not null then
    select teacher_id, student_id into v_teacher, v_student from public.student_portal_links where token_hash = p_token_hash;
  elsif auth.uid() is not null then v_teacher := auth.uid(); v_student := p_student_id;
  end if;
  if v_teacher is null or v_student is null then raise exception 'Нет доступа к городу.'; end if;
  perform 1 from public.teacher_workspaces where user_id = v_teacher for update;
  v_result := public.read_student_desert(v_student, p_token_hash);
  select state into v_state from public.student_deserts where teacher_id = v_teacher and student_id = v_student for update;
  v_objects := coalesce(v_state->'city'->'objects', '[]'::jsonb);
  if p_action->>'type' is distinct from 'edit' or jsonb_typeof(p_action->'scale') is distinct from 'number' or jsonb_typeof(p_action->'mirrored') is distinct from 'boolean' then raise exception 'Некорректное изменение предмета.'; end if;
  v_scale := (p_action->>'scale')::numeric;
  if v_scale < 0.5 or v_scale > 1.5 then raise exception 'Выбери размер от 50%% до 150%%.'; end if;
  select value, (ordinality - 1)::integer into v_object, v_index
    from jsonb_array_elements(v_objects) with ordinality where value->>'id' = p_action->>'id' limit 1;
  if v_object is null then raise exception 'Предмет уже убран. Обнови город.'; end if;
  v_objects := jsonb_set(v_objects, array[v_index::text], v_object || jsonb_build_object('scale', v_scale, 'mirrored', (p_action->>'mirrored')::boolean));
  v_state := jsonb_set(v_state, '{city,objects}', v_objects);
  update public.student_deserts set state = v_state, updated_at = now() where teacher_id = v_teacher and student_id = v_student;
  return jsonb_build_object('city', v_state->'city', 'available', greatest(0, (v_result->>'earned')::integer - coalesce((v_state->>'spent')::integer, 0)));
end; $$;
revoke all on function public.edit_student_city_object(jsonb,text,text) from public, anon;
grant execute on function public.edit_student_city_object(jsonb,text,text) to anon, authenticated;
commit;
