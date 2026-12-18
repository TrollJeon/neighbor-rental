import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { useAuth } from '../../src/hooks/useAuth'
import { AuthProvider } from '../../src/contexts/AuthContext'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  resetSupabaseMock,
  supabaseClientMock,
} from '../mocks/supabaseClient'

vi.mock('../../src/lib/supabseClient', async () => {
  const { supabaseClientMock: mock } = await import('../mocks/supabaseClient')
  return { supabaseClient: mock }
})

const session: Session = {
  access_token: 'access-token',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: 4102444800,
  refresh_token: 'refresh-token',
  user: {
    id: 'user-001',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00.000Z',
    email: 'member@example.com',
  },
}

function AuthProbe() {
  const { session: currentSession, isLoading, signOut } = useAuth()
  return (
    <div>
      <span role="status">{isLoading ? 'loading' : 'ready'}</span>
      <span>{currentSession?.user.email ?? 'guest'}</span>
      <button type="button" onClick={() => void signOut()}>
        로그아웃
      </button>
    </div>
  )
}

describe('인증 컨텍스트', () => {
  beforeEach(() => {
    resetSupabaseMock()
  })

  it('[CI-AUTH-004] 세션 이벤트와 로그아웃을 반영하고 구독을 정리한다', async () => {
    let authCallback:
      | ((event: AuthChangeEvent, session: Session | null) => void)
      | undefined
    const unsubscribe = vi.fn()
    supabaseClientMock.auth.onAuthStateChange.mockImplementation(
      (callback: (event: AuthChangeEvent, session: Session | null) => void) => {
        authCallback = callback
        return { data: { subscription: { unsubscribe } } }
      },
    )
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: null },
      error: null,
    })
    supabaseClientMock.auth.signOut.mockResolvedValue({ error: null })

    const user = userEvent.setup()
    const view = render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    )
    await screen.findByText('ready')
    expect(screen.getByText('guest')).toBeInTheDocument()

    act(() => authCallback?.('SIGNED_IN', session))
    expect(await screen.findByText('member@example.com')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '로그아웃' }))
    await waitFor(() => expect(screen.getByText('guest')).toBeInTheDocument())
    expect(supabaseClientMock.auth.signOut).toHaveBeenCalledOnce()

    view.unmount()
    await waitFor(() => expect(unsubscribe).toHaveBeenCalledOnce())
  })
})
