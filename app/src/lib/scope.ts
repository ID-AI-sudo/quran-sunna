// Тестовая версия (/test/) живёт на том же адресе, что и основная, поэтому у них общий localStorage.
// Чтобы версии не смешивались (последняя сура, настройки, прогресс…), тестовая хранит всё под своими именами:
// каждый ключ localStorage получает приставку test__ (и в облаке Telegram, и в аккаунте — см. telegram.ts, account.ts).
// Основная версия ничего не меняет. Подключается первой строкой в main.tsx — до любого чтения хранилища.
export const IS_TEST_SITE = typeof location !== 'undefined' && (import.meta.env.DEV || location.pathname.includes('/test/'))
export const SCOPE = IS_TEST_SITE ? 'test__' : ''

if (SCOPE && typeof Storage !== 'undefined') {
  const proto = Storage.prototype
  const get = proto.getItem, set = proto.setItem, del = proto.removeItem, key = proto.key
  const lenDesc = Object.getOwnPropertyDescriptor(proto, 'length')
  const ls = (() => { try { return window.localStorage } catch { return null } })()
  if (ls) {
    // первый запуск тестовой версии после разделения: взять копию нынешних данных, дальше — отдельно
    if (get.call(ls, SCOPE + '_scoped') === null) {
      const all: string[] = []
      for (let i = 0; i < (lenDesc?.get?.call(ls) ?? 0); i++) { const k = key.call(ls, i); if (k && !k.startsWith(SCOPE)) all.push(k) }
      for (const k of all) { const v = get.call(ls, k); if (v !== null) set.call(ls, SCOPE + k, v) }
      set.call(ls, SCOPE + '_scoped', '1')
    }
    proto.getItem = function (k: string) { return this === ls ? get.call(this, SCOPE + k) : get.call(this, k) }
    proto.setItem = function (k: string, v: string) { return this === ls ? set.call(this, SCOPE + k, v) : set.call(this, k, v) }
    proto.removeItem = function (k: string) { return this === ls ? del.call(this, SCOPE + k) : del.call(this, k) }
  }
}
