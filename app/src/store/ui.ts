import { create } from 'zustand'

// Состояние интерфейса, которое не сохраняется: текущая (уже вычисленная) тема;
// news — окно «Что нового» ещё проверяется или открыто (подсказки в это время ждут, чтобы не лечь поверх него)
export const useUi = create<{ theme: 'light' | 'dark'; news: boolean }>(() => ({ theme: 'dark', news: true }))
