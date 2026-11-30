'use client'
import { useCallback, useEffect, useState } from 'react'

export interface StoredSecret {
  /** Valor atual; vazio enquanto nada estiver salvo. */
  value: string
  /** Falso até a leitura inicial do navegador terminar. */
  ready: boolean
  /** Guarda o valor neste navegador. Retorna falso se o armazenamento estiver bloqueado. */
  save: (value: string) => boolean
  remove: () => void
}

export function useStoredSecret(name: string): StoredSecret {
  const [value, setValue] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try { setValue(localStorage.getItem(name)?.trim() || '') } catch { /* armazenamento indisponível */ }
    setReady(true)
    const sync = (event: StorageEvent) => { if (event.key === name) setValue(event.newValue?.trim() || '') }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [name])

  const save = useCallback((next: string) => {
    const trimmed = next.trim()
    setValue(trimmed)
    try { localStorage.setItem(name, trimmed); return true } catch { return false }
  }, [name])

  const remove = useCallback(() => {
    setValue('')
    try { localStorage.removeItem(name) } catch { /* nada a remover */ }
  }, [name])

  return { value, ready, save, remove }
}
