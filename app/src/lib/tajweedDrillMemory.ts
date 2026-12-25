// Память упражнений на время урока: сколько раз задан каждый вопрос и где остановились в каждой карточке
import type { DrillTask } from './tajweedDrill'
import type { TjCard } from '../types/tajweed'

export interface DrillState {
  tasks: DrillTask[]
  queue: DrillTask[]
  pos: number
  firstOk: number
  missed: Set<string>
  seenWrong: Set<DrillTask>
  matchMiss: boolean
  skipped: number
  noSound: boolean
  /** итог уже засчитан — при возврате второй раз не считаем */
  finished: boolean
}

export interface DrillMemory {
  seen: Map<string, number>
  saved: Map<TjCard, DrillState>
}

export const newDrillMemory = (): DrillMemory => ({ seen: new Map(), saved: new Map() })
