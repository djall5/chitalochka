/** Room links use their own token, independently of any teacher login in this browser. */
export async function readRoomData(url: string, key: string, roomId: string, tokenHash: string, fetcher: typeof fetch = fetch, timeoutMs = 15000): Promise<any> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { reject(new Error('Сервер урока не ответил за 15 секунд. Проверьте интернет и нажмите «Повторить загрузку».')); controller.abort(); }, timeoutMs);
  });
  try {
    return await Promise.race([(async () => {
      const response = await fetcher(`${url.replace(/\/$/, '')}/rest/v1/rpc/read_lesson_room`, {
        method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_room_id: roomId, p_token_hash: tokenHash }), signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || 'Не удалось загрузить комнату. Повторите попытку.');
      return data;
    })(), timeout]);
  } catch (error) {
    if (error instanceof TypeError) throw new Error('Не удалось связаться с сервером урока. Проверьте интернет и нажмите «Повторить загрузку».');
    throw error;
  } finally { clearTimeout(timer!); }
}
