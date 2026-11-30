'use client'
import { useEffect, useState } from 'react'
import { ANTHROPIC_KEY, useStoredSecret, type StoredSecret } from './useStoredSecret'

/**
 * De onde vem a IA nesta visita:
 * - 'browser': chave Anthropic salva neste navegador (uso do responsável ou de testes);
 * - 'server': chave do site, guardada no servidor e válida para todos os visitantes;
 * - 'none': nenhuma das duas; só as análises locais funcionam.
 */
export interface AiAccess {
  ready: boolean
  mode: 'browser' | 'server' | 'none'
  /** O servidor pede um código de acesso que ainda não foi informado neste navegador. */
  locked: boolean
  /** O servidor tem a chave do site configurada. */
  serverActive: boolean
  serverNeedsCode: boolean
  key: StoredSecret
  code: StoredSecret
}

export const AI_ENDPOINT = '/api/ai'
const ACCESS_CODE = 'vh_access_code'

export function useAiAccess(): AiAccess {
  const key = useStoredSecret(ANTHROPIC_KEY)
  const code = useStoredSecret(ACCESS_CODE)
  const [server, setServer] = useState<{ checked: boolean; available: boolean; needsCode: boolean }>({ checked: false, available: false, needsCode: false })

  useEffect(() => {
    let cancelled = false
    fetch(AI_ENDPOINT, { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(status => { if (!cancelled) setServer({ checked: true, available: Boolean(status?.available), needsCode: Boolean(status?.needsCode) }) })
      .catch(() => { if (!cancelled) setServer({ checked: true, available: false, needsCode: false }) })
    return () => { cancelled = true }
  }, [])

  const mode = key.value ? 'browser' : server.available ? 'server' : 'none'
  return {
    ready: key.ready && code.ready && server.checked,
    mode,
    locked: mode === 'server' && server.needsCode && !code.value,
    serverActive: server.available,
    serverNeedsCode: server.needsCode,
    key, code,
  }
}
