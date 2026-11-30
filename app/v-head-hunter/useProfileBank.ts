'use client'
import { useCallback, useEffect, useState } from 'react'
import { addDoc, emptyBank, removeFactFor, sanitizeBank, upsertFact, type BankData, type BankFact } from '../../lib/profileBank'

const KEY = 'vh_profile_bank'

export interface ProfileBank extends BankData {
  /** Falso até a leitura inicial do navegador terminar. */
  ready: boolean
  /** Mensagem quando o navegador recusa salvar (armazenamento cheio ou bloqueado). */
  error: string
  saveDoc: (name: string, text: string) => void
  removeDoc: (id: string) => void
  saveFact: (fact: Omit<BankFact, 'id' | 'at'>) => void
  forgetFact: (atribuicao: string) => void
  removeFact: (id: string) => void
  setNotes: (notes: string) => void
  setEnabled: (enabled: boolean) => void
  replaceAll: (data: unknown) => void
  clear: () => void
}

/** Banco de perfil guardado neste navegador. Nada daqui vai para o servidor do site. */
export function useProfileBank(): ProfileBank {
  const [data, setData] = useState<BankData>(emptyBank)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    try { setData(sanitizeBank(JSON.parse(localStorage.getItem(KEY) || 'null'))) } catch { /* nada salvo ou armazenamento indisponível */ }
    setReady(true)
    const sync = (event: StorageEvent) => { if (event.key === KEY) { try { setData(sanitizeBank(JSON.parse(event.newValue || 'null'))) } catch { /* ignora */ } } }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  const change = useCallback((update: (current: BankData) => BankData) => {
    setData(current => {
      const next = update(current)
      try { localStorage.setItem(KEY, JSON.stringify(next)); setError('') }
      catch { setError('O navegador não conseguiu salvar o banco de perfil (espaço cheio ou armazenamento bloqueado). O conteúdo vale só enquanto esta página estiver aberta.') }
      return next
    })
  }, [])

  return {
    ...data, ready, error,
    saveDoc: useCallback((name, text) => change(current => ({ ...current, docs: addDoc(current.docs, name, text) })), [change]),
    removeDoc: useCallback(id => change(current => ({ ...current, docs: current.docs.filter(doc => doc.id !== id) })), [change]),
    saveFact: useCallback(fact => change(current => ({ ...current, facts: upsertFact(current.facts, fact) })), [change]),
    forgetFact: useCallback(atribuicao => change(current => ({ ...current, facts: removeFactFor(current.facts, atribuicao) })), [change]),
    removeFact: useCallback(id => change(current => ({ ...current, facts: current.facts.filter(fact => fact.id !== id) })), [change]),
    setNotes: useCallback(notes => change(current => ({ ...current, notes })), [change]),
    setEnabled: useCallback(enabled => change(current => ({ ...current, enabled })), [change]),
    replaceAll: useCallback(raw => change(() => sanitizeBank(raw)), [change]),
    clear: useCallback(() => change(() => emptyBank), [change]),
  }
}
