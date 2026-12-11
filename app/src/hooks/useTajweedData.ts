import { useEffect, useState } from 'react'
import { loadSurahs, type Surah } from '../lib/data'
import { loadTjCourse, loadTjIndex } from '../lib/tajweedCourse'
import type { TjCourse, TjIndex } from '../types/tajweed'

/** Курс таджвида, индекс правил и список сур (для названий); null — ещё грузится */
export function useTajweedData() {
  const [data, setData] = useState<{ course: TjCourse; index: TjIndex; surahs: Surah[] } | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    Promise.all([loadTjCourse(), loadTjIndex(), loadSurahs()])
      .then(([course, index, surahs]) => setData({ course, index, surahs }))
      .catch(() => setError(true))
  }, [])
  return { data, error }
}

/** Результат асинхронной загрузки для карточки (примеры, вопросы, сура): null — грузится */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): T | null {
  const [v, setV] = useState<T | null>(null)
  useEffect(() => {
    let alive = true
    setV(null)
    fn().then((x) => { if (alive) setV(x) }).catch(() => {})
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return v
}
