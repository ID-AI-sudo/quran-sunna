import type { Bg, PKey } from '../../lib/prayer'
import { useEffect, useState } from 'react'
import { PRAYER_WALLS } from '../../lib/features'
import { idbGet, idbPut } from '../../lib/idb'
import { SCOPE } from '../../lib/scope'

/** Фон экрана намаза: пока — небо по времени суток (градиент). Нарисованную мечеть убрали, позже — фото-обои */
export type Phase = 'night' | 'dawn' | 'day' | 'sunset' | 'emerald'

export const phaseOf = (bg: Bg, cur: PKey | null): Phase => {
  if (bg !== 'auto') return bg
  switch (cur) {
    case 'fajr': return 'dawn'
    case 'sunrise': case 'dhuhr': return 'day'
    case 'asr': case 'maghrib': return 'sunset'
    default: return 'night'
  }
}

const SKY: Record<Phase, [string, string, string]> = {
  night: ['#0B1330', '#1B2A55', '#3A3F6B'],
  dawn: ['#1E2B57', '#6C5B8F', '#E9A07A'],
  day: ['#2F79C6', '#6FB0E3', '#CFE6F5'],
  sunset: ['#3B4A78', '#B8697A', '#F2A65A'],
  emerald: ['#062A1F', '#0D4A35', '#13704B'],
}

/** Фото-обои (пока только в тесте: права на снимки не оформлены — в релиз папка не попадает) */
export const WALLS: { id: string; name: string }[] = PRAYER_WALLS ? [
  { id: 'kaaba-door', name: 'Дверь Каабы' },
  { id: 'kaaba-arch', name: 'Кааба в арке' },
  { id: 'madinah-umbrellas', name: 'Зонты Мечети Пророка' },
  { id: 'madinah-hall', name: 'В Мечети Пророка' },
  { id: 'clock-blue', name: 'Часовая башня' },
  { id: 'clock-top', name: 'Часы Мекки' },
  { id: 'clock-city', name: 'Башня над Меккой' },
] : []

/** Своя картинка: хранится только на этом устройстве (IndexedDB), в настройках — wall: 'custom' */
export const CUSTOM_WALL = 'custom'
const CUSTOM_KEY = 'wall:' + SCOPE + 'prayer-custom'
let customUrl: string | null = null
const subs = new Set<() => void>()

export async function loadCustomWall(): Promise<string | null> {
  if (customUrl) return customUrl
  const b = await idbGet<Blob>(CUSTOM_KEY)
  if (b instanceof Blob) customUrl = URL.createObjectURL(b)
  return customUrl
}

/** Сжать выбранное фото (до 1080×1920) и сохранить */
export async function saveCustomWall(file: File): Promise<boolean> {
  try {
    const bmp = await createImageBitmap(file)
    const k = Math.min(1, 1080 / bmp.width, 1920 / bmp.height)
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.82))
    if (!blob) return false
    await idbPut(CUSTOM_KEY, blob)
    if (customUrl) URL.revokeObjectURL(customUrl)
    customUrl = URL.createObjectURL(blob)
    subs.forEach((f) => f())
    return true
  } catch { return false }
}

export function useCustomWall(): string | null {
  const [u, setU] = useState(customUrl)
  useEffect(() => {
    const f = () => setU(customUrl)
    subs.add(f)
    loadCustomWall().then(f)
    return () => { subs.delete(f) }
  }, [])
  return u
}
export const wallSrc = (id: string, small = false) => `${import.meta.env.BASE_URL}data/prayer-walls/${id}${small ? '-s' : ''}.jpg`

/** Какой фон показывать: в тесте «Неба» в выборе нет — пустой/неизвестный выбор = первое фото */
export const wallOf = (wall: string | undefined, custom: string | null): string => {
  if (wall === CUSTOM_WALL && custom) return CUSTOM_WALL
  if (wall && WALLS.some((w) => w.id === wall)) return wall
  return WALLS[0]?.id ?? ''
}

export function Scene({ phase, wall }: { phase: Phase; wall?: string }) {
  const [a, b, c] = SKY[phase]
  const custom = useCustomWall()
  wall = wallOf(wall, custom)
  if (wall === CUSTOM_WALL && custom) {
    return <div className={'pr-scene pr-photo ph-' + phase} style={{ background: `url("${custom}") center / cover no-repeat, ${a}` }}><div className="pr-scene-dim photo" /></div>
  }
  if (wall && WALLS.some((w) => w.id === wall)) {
    return <div className={'pr-scene pr-photo ph-' + phase} style={{ background: `url("${wallSrc(wall)}") center / cover no-repeat, ${a}` }}><div className="pr-scene-dim photo" /></div>
  }
  return <div className={'pr-scene ph-' + phase} style={{ background: `linear-gradient(180deg, ${a} 0%, ${b} 55%, ${c} 100%)` }}><div className="pr-scene-dim" /></div>
}
