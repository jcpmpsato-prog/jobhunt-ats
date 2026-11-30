'use client'
import { useEffect, useState } from 'react'
import { useStoredSecret, type StoredSecret } from './useStoredSecret'

/**
 * De onde vem a IA nesta visita:
 * - 'server': chave do site, guardada no servidor e válida para todos os visitantes;
 * - 'none': a chave do site não está configurada; só as análises locais funcionam.
 * Nenhuma chave de API fica no navegador.
 */
export interface AiAccess {
  ready: boolean
  mode: 'server' | 'none'
  /** O servidor pede um código de acesso que ainda não foi informado neste navegador. */
  locked: boolean
  /** O servidor tem a chave do site configurada. */
  serverActive: boolean
  serverNeedsCode: boolean
  code: StoredSecret
}

export const AI_ENDPOINT = '/api/ai'
const ACCESS_CODE = 'vh_access_code'
// Chaves de API que versões anteriores do site salvavam no navegador. Não são mais usadas e são apagadas.
const LEGACY_KEYS = ['ats_mvp_key', 'vh_openai_key']

export function useAiAccess(): AiAccess {
  const code = useStoredSecret(ACCESS_CODE)
  const [server, setServer] = useState<{ checked: boolean; available: boolean; needsCode: boolean }>({ checked: false, available: false, needsCode: false })

  useEffect(() => {
    try { LEGACY_KEYS.forEach(name => localStorage.removeItem(name)) } catch { /* armazenamento indisponível */ }
    let cancelled = false
    fetch(AI_ENDPOINT, { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(status => { if (!cancelled) setServer({ checked: true, available: Boolean(status?.available), needsCode: Boolean(status?.needsCode) }) })
      .catch(() => { if (!cancelled) setServer({ checked: true, available: false, needsCode: false }) })
    return () => { cancelled = true }
  }, [])

  return {
    ready: code.ready && server.checked,
    mode: server.available ? 'server' : 'none',
    locked: server.available && server.needsCode && !code.value,
    serverActive: server.available,
    serverNeedsCode: server.needsCode,
    code,
  }
}
