import { useCallback, useEffect, useRef, useState } from 'react'
import { setPlayback, setRecording } from '../lib/audioSession'
import { recorderSupported } from './useRecorder'

const pickMime = () => ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m))

/**
 * Запись себя для сравнения с чтецом: по ключу (аят) — одна запись, хранится только пока открыт экран.
 * Никуда не отправляется. Проверку ИИ или учителем добавим позже.
 */
export function useSelfRecord() {
  const supported = recorderSupported()
  const [recKey, setRecKey] = useState<string | null>(null) // что пишется сейчас
  const [playKey, setPlayKey] = useState<string | null>(null) // что играет
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const mr = useRef<MediaRecorder | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const all = useRef<string[]>([])

  const stopPlay = useCallback(() => { audio.current?.pause(); audio.current = null; setPlayKey(null) }, [])

  useEffect(() => () => {
    mr.current?.state === 'recording' && mr.current.stop()
    audio.current?.pause()
    all.current.forEach((u) => URL.revokeObjectURL(u))
    setPlayback()
  }, [])

  const start = useCallback(async (key: string) => {
    setError('')
    stopPlay()
    try {
      setRecording()
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = pickMime()
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      const parts: Blob[] = []
      r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
      r.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop())
        setPlayback()
        setRecKey(null)
        if (!parts.length) return
        const url = URL.createObjectURL(new Blob(parts, { type: r.mimeType }))
        all.current.push(url)
        setUrls((u) => ({ ...u, [key]: url }))
      }
      mr.current = r
      r.start()
      setRecKey(key)
    } catch {
      setPlayback()
      setError('mic')
    }
  }, [stopPlay])

  const stop = useCallback(() => { if (mr.current?.state === 'recording') mr.current.stop() }, [])

  const play = useCallback((key: string) => {
    if (playKey === key) { stopPlay(); return }
    stopPlay()
    const url = urls[key]
    if (!url) return
    const el = new Audio(url)
    el.onended = () => setPlayKey((k) => (k === key ? null : k))
    audio.current = el
    setPlayKey(key)
    el.play().catch(() => setPlayKey(null))
  }, [playKey, urls, stopPlay])

  return { supported, recKey, playKey, has: (k: string) => !!urls[k], start, stop, play, stopPlay, error }
}
