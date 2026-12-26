import { CUSTOM_WALL, WALLS, wallOf, saveCustomWall, useCustomWall, wallSrc } from './Scene'
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Sheet, SheetHead } from '../../components/ui'
import {
  asrOf, choosePlace, cityPlace, countryName, locate, methodOf, METHODS, PICON, PKEYS, PNAME, samePlace, searchCities, usePrayer,
  type City, type Place, type PKey, type RowKey,
} from '../../lib/prayer'
import { PRAYER_NOTIFY, askNotifyPermission, syncPrayerNotify } from '../../lib/prayerNotify'
import { haptic } from '../../lib/telegram'
import { BEFORE, NOTIFY, Seg, Step, clampAdj } from './controls'
import { PrayerNotifyBlock } from './PrayerNotifyBlock'
import { t } from '../../i18n'

/** Настройки времени намаза */
export function PrayerSettings({ onClose, onPlace }: { onClose: () => void; onPlace: () => void }) {
  const s = usePrayer()
  const custom = useCustomWall()
  const cur = wallOf(s.wall, custom)
  const [methods, setMethods] = useState(false)
  const m = methodOf(s)
  const mi = METHODS.find((x) => x.id === m)!
  const upd = (p: Parameters<typeof s.set>[0]) => { s.set(p); void syncPrayerNotify() }
  if (methods) return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={t('Метод расчёта')} onClose={() => setMethods(false)} />
      <div className="body">
        <p className="pr-note">{t('Углы солнца для фаджра и иши у разных муфтиятов разные. По умолчанию — метод вашей страны.')}</p>
        <div className="group">
          {METHODS.map((x) => (
            <button key={x.id} className="sitem" onClick={() => { haptic.tap(); upd({ method: x.id }); setMethods(false) }}>
              <span className="t">{x.name}<small className="pr-sub">{x.sub}</small></span>
              {x.id === m && <Icon id="check" className="icon pr-chk" />}
            </button>
          ))}
        </div>
        {s.method && <button className="dl-link" style={{ marginTop: 12 }} onClick={() => { upd({ method: null }); setMethods(false) }}>{t('Вернуть метод страны')}</button>}
      </div>
    </Sheet>
  )
  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={t('Время намаза')} sub={t('Настройки расчёта')} onClose={onClose} />
      <div className="body pr-set">
        {/* сверху — две карточки: где считаем и каким методом */}
        <div className="ps-hero">
          <button className="ps-card" onClick={onPlace}>
            <span className="ps-ic"><Icon id={s.place?.gps ? 'locate' : 'pin'} /></span>
            <small>{t('Город')}</small>
            <b>{s.place?.name ?? t('Не выбрано')}</b>
            <span>{s.place ? countryName(s.place.cc) : t('Выбрать')}</span>
          </button>
          <button className="ps-card" onClick={() => setMethods(true)}>
            <span className="ps-ic"><Icon id="p-fajr" /></span>
            <small>{t('Метод')}</small>
            <b>{mi.name}</b>
            <span>{s.method ? t('выбран вручную') : t('по стране')}</span>
          </button>
        </div>

        <PrayerNotifyBlock />

        <div className="group-t">{t('Расчёт')}</div>
        <div className="ps-opt">
          <div className="ps-h"><Icon id="p-asr" />{t('Время асра')}</div>
          <Seg v={asrOf(s)} opts={[['shafi', t('Стандартный')], ['hanafi', t('Ханафитский')]]} on={(v) => upd({ asr: v })} />
          <small className="pr-sub">{asrOf(s) === 'hanafi' ? t('Тень вдвое длиннее предмета — позже') : t('Тень равна предмету — шафиитский, маликитский, ханбалитский мазхабы')}</small>
        </div>
        <div className="ps-opt">
          <div className="ps-h"><Icon id="p-night" />{t('Высокие широты')}</div>
          <Seg v={s.high} opts={[['auto', t('Авто')], ['middle', t('½ ночи')], ['seventh', t('1/7 ночи')], ['angle', t('По углу')]]} on={(v) => upd({ high: v })} />
          <small className="pr-sub">{t('Летом на севере ночь короткая и фаджр с ишей по углу могут не наступить — тогда их считают по доле ночи.')}</small>
        </div>
        <div className="ps-opt">
          <div className="ps-h"><Icon id="clock" />{t('Летнее время')}</div>
          <Seg v={s.dst} opts={[[0, t('Авто')], [1, t('+1 ч')], [-1, t('−1 ч')]]} on={(v) => upd({ dst: v })} />
          <small className="pr-sub">{t('«Авто» — по часовому поясу города. Сдвиг нужен, только если время расходится ровно на час.')}</small>
        </div>

        <div className="group-t">{t('Поправки, минут')}</div>
        <div className="ps-adj">
          {PKEYS.map((k) => (
            <div key={k} className="ps-adj-i"><span><Icon id={PICON[k]} />{PNAME[k]}</span><Step v={s.adj[k]} on={(v) => upd({ adj: { ...s.adj, [k]: clampAdj(v) } })} /></div>
          ))}
        </div>
        <p className="pr-note">{t('Поправку добавляют, если время в вашей мечети отличается от расчёта на несколько минут.')}{mi.adj ? ' ' + t('В методе ДУМК уже учтены поправки муфтията (восход −5, зухр, аср и магриб +5).') : ''}</p>

        {WALLS.length > 0 && <>
        <div className="group-t">{t('Фон')}</div>
        <div className="pr-walls">
          <label className="pr-wall add"><Icon id="plus" /><span>{t(custom ? 'Заменить' : 'Своя')}</span>
            <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f && (await saveCustomWall(f))) upd({ wall: CUSTOM_WALL }) }} />
          </label>
          {custom && <button className={'pr-wall' + (cur === CUSTOM_WALL ? ' on' : '')} style={{ backgroundImage: `url("${custom}")` }} onClick={() => upd({ wall: CUSTOM_WALL })} aria-label={t('Своя картинка')} />}
          {WALLS.map((w) => (
            <button key={w.id} className={'pr-wall' + (cur === w.id ? ' on' : '')} style={{ backgroundImage: `url("${wallSrc(w.id, true)}")` }} onClick={() => upd({ wall: w.id })} aria-label={t(w.name)} />
          ))}
        </div>
        <p className="pr-note small">{t('Своя картинка хранится только на этом устройстве.')}</p>
        </>}

        <div className="group-t">{t('Показывать')}</div>
        <div className="group">
          <button className="sitem" onClick={() => upd({ show: { ...s.show, tahajjud: !s.show.tahajjud } })}><span className="t">{t('Тахаджуд')}<small className="pr-sub">{t('Начало последней трети ночи')}</small></span><span className={'switch' + (s.show.tahajjud ? ' on' : '')} /></button>
          <button className="sitem" onClick={() => upd({ show: { ...s.show, midnight: !s.show.midnight } })}><span className="t">{t('Полночь')}<small className="pr-sub">{t('Середина ночи — желательный конец времени иши')}</small></span><span className={'switch' + (s.show.midnight ? ' on' : '')} /></button>
        </div>
        <p className="pr-note small">{t('Расчёт — на вашем телефоне, без интернета. Города: GeoNames (CC BY 4.0).')}</p>
      </div>
    </Sheet>
  )
}

/** Выбор города: поиск по названию или GPS */
export function LocationSheet({ onClose }: { onClose: () => void }) {
  const s = usePrayer()
  const [q, setQ] = useState('')
  const [res, setRes] = useState<City[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const inp = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let live = true
    const id = setTimeout(() => { void searchCities(q).then((r) => live && setRes(r)).catch(() => {}) }, 150)
    return () => { live = false; clearTimeout(id) }
  }, [q])
  const pick = (c: City) => use(cityPlace(c))
  const use = (p: Place) => { haptic.tap(); choosePlace(p); void syncPrayerNotify(); onClose() }
  const del = (p: Place) => { haptic.tap(); s.set({ saved: s.saved.filter((x) => x !== p) }) }
  // текущий город всегда в списке, даже если выбран до появления списка
  const list = s.place && !s.place.guess && !s.saved.some((x) => samePlace(x, s.place!)) ? [s.place, ...s.saved] : s.saved
  const gps = async () => {
    haptic.tap(); setBusy(true); setErr('')
    const p = await locate()
    setBusy(false)
    if (!p) { setErr(t('Не получилось определить место. Разрешите доступ к геолокации или найдите город по названию.')); return }
    use(p)
  }
  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={t('Местоположение')} sub={s.place ? s.place.name : undefined} onClose={onClose} />
      <div className="body">
        <button className="bigbtn" onClick={gps} disabled={busy}><Icon id="locate" />{busy ? t('Определяем…') : t('Определить по GPS')}</button>
        {err && <p className="pr-note err">{err}</p>}
        <div className="pr-search"><Icon id="search" /><input ref={inp} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Найти город')} /></div>
        {!q && list.length > 0 && (
          <>
            <div className="group-t">{t('Сохранённые города')}</div>
            <div className="group">
              {list.map((p, i) => {
                const cur = !!s.place && samePlace(p, s.place)
                return (
                  <div key={i} className={'sitem pr-saved' + (cur ? ' cur' : '')}>
                    <button className="t" onClick={() => cur ? onClose() : use(p)}>
                      {p.name}<small className="pr-sub">{countryName(p.cc)}{p.gps ? ' · ' + t('по GPS') : ''}{cur ? ' · ' + t('сейчас') : ''}</small>
                    </button>
                    {cur ? <Icon id="check" className="icon pr-saved-ok" /> : <button className="pr-saved-x" aria-label={t('Убрать из списка')} onClick={() => del(p)}><Icon id="close" /></button>}
                  </div>
                )
              })}
            </div>
          </>
        )}
        {res.length > 0 && (
          <div className="group">
            {res.map((c, i) => (
              <button key={i} className="sitem" onClick={() => pick(c)}>
                <span className="t">{c.ru}<small className="pr-sub">{countryName(c.cc)}{c.ru !== c.en ? ' · ' + c.en : ''}</small></span>
              </button>
            ))}
          </div>
        )}
        {q.length >= 2 && !res.length && <p className="pr-note">{t('Не нашли. Попробуйте ближайший крупный город или GPS.')}</p>}
      </div>
    </Sheet>
  )
}

/** Нажали на намаз в списке: уведомление и поправка именно для него */
export function PrayerItemSheet({ k, time, onClose }: { k: RowKey; time: string; onClose: () => void }) {
  const s = usePrayer()
  if (k === 'midnight' || k === 'tahajjud') return (
    <Sheet onClose={onClose}>
      <SheetHead title={`${PNAME[k]} · ${time}`} onClose={onClose} />
      <div className="body">
        <p className="pr-note big">{k === 'tahajjud'
          ? t('Последняя треть ночи — между магрибом и фаджром. Лучшее время для ночной молитвы и мольбы: в это время Аллах спускается к ближнему небу и говорит: «Кто взывает ко Мне, чтобы Я ответил ему?» (аль-Бухари, Муслим).')
          : t('Середина ночи между магрибом и фаджром. Желательное время иши — до полуночи.')}</p>
      </div>
    </Sheet>
  )
  const pk = k as PKey
  const c = s.cfg[pk]
  const setCfg = async (p: Partial<typeof c>) => {
    if (p.notify && p.notify !== 'off' && !(await askNotifyPermission())) return
    s.set({ cfg: { ...s.cfg, [pk]: { ...c, ...p } } }); void syncPrayerNotify()
  }
  return (
    <Sheet onClose={onClose}>
      <SheetHead title={`${PNAME[pk]} · ${time}`} onClose={onClose} />
      <div className="body pr-set">
        {PRAYER_NOTIFY ? (
          <>
            <div className="group-t">{t('Уведомление')}</div>
            <Seg v={c.notify} opts={NOTIFY} on={(v) => void setCfg({ notify: v })} />
            {c.notify !== 'off' && (
              <>
                <div className="group-t">{t('Напомнить заранее, минут')}</div>
                <Seg v={c.before} opts={BEFORE} on={(v) => void setCfg({ before: v })} />
              </>
            )}
          </>
        ) : <p className="pr-note">{t('Уведомления о намазе работают в Telegram и в приложении для телефона.')}</p>}
        <div className="group-t">{t('Поправка времени')}</div>
        <div className="group"><div className="sitem"><span className="t">{t('Минут к расчёту')}</span><Step v={s.adj[pk]} on={(v) => { s.set({ adj: { ...s.adj, [pk]: clampAdj(v) } }); void syncPrayerNotify() }} /></div></div>
      </div>
    </Sheet>
  )
}
