import { getCloudClient, hashPortalToken } from './cloudWorkspace';
import { CityAction, CitySnapshot, normalizeCity } from '../city/cityModel';

export async function cityRequest(studentId: string, token: string, action?: CityAction): Promise<CitySnapshot> {
  const client = getCloudClient();
  if (!client) throw new Error('Облачное хранилище не настроено.');
  const { data, error } = await client.rpc(action?.type === 'build' || action?.type === 'remove' ? 'mutate_student_city_roads' : action?.type === 'edit' || (action?.type === 'place' && action.x !== undefined) ? 'customize_student_city_object' : action ? 'mutate_student_city' : 'read_student_city', {
    p_student_id: token ? null : studentId,
    p_token_hash: token ? await hashPortalToken(token) : null,
    ...(action ? { p_action: action } : {}),
  });
  if (error) throw new Error(error.code === 'PGRST202' ? 'Для сохранения города нужно подключить обновление базы city-game.sql.' : error.message);
  if (!data || !Number.isSafeInteger(data.available) || data.available < 0) throw new Error('Не удалось прочитать баланс города.');
  return { city: normalizeCity(data.city), available: data.available };
}
