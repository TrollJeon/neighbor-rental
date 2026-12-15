import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getAuthErrorMessage } from '../utils/authErrors'
import { AuthContext } from './authContextValue'

type AuthProviderProps = {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionError, setSessionError] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true
    let authEventCount = 0
    let unsubscribe: (() => void) | null = null

    const initializeAuth = async () => {
      try {
        const { supabaseClient } = await import('../lib/supabseClient')
        if (!isMounted) return

        const {
          data: { subscription },
        } = supabaseClient.auth.onAuthStateChange((_event, nextSession) => {
          authEventCount += 1
          setSession(nextSession)
          setSessionError(null)
          setIsLoading(false)
        })
        unsubscribe = () => subscription.unsubscribe()

        const initialAuthEventCount = authEventCount
        const { data, error } = await supabaseClient.auth.getSession()
        if (!isMounted) return

        if (error) {
          setSessionError(getAuthErrorMessage(error))
        } else if (authEventCount === initialAuthEventCount) {
          setSession(data.session)
        }
        setIsLoading(false)
      } catch (error) {
        if (!isMounted) return
        setSessionError(getAuthErrorMessage(error))
        setIsLoading(false)
      }
    }

    void initializeAuth()

    return () => {
      isMounted = false
      unsubscribe?.()
    }
  }, [])

  const signOut = useCallback(async () => {
    try {
      const { supabaseClient } = await import('../lib/supabseClient')
      const { error } = await supabaseClient.auth.signOut()
      if (error) return getAuthErrorMessage(error)
      setSession(null)
      setSessionError(null)
      return null
    } catch (error) {
      return getAuthErrorMessage(error)
    }
  }, [])

  return (
    <AuthContext.Provider
      value={{ session, isLoading, sessionError, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}
