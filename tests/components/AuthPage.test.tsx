import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AuthPage from '../../src/components/AuthPage'
import {
  AuthContext,
  type AuthContextValue,
} from '../../src/contexts/authContextValue'
import { testSession } from '../fixtures/auth'
import {
  resetSupabaseMock,
  supabaseClientMock,
} from '../mocks/supabaseClient'

vi.mock('../../src/lib/supabseClient', async () => {
  const { supabaseClientMock: mock } = await import('../mocks/supabaseClient')
  return { supabaseClient: mock }
})

const guestAuth: AuthContextValue = {
  session: null,
  isLoading: false,
  sessionError: null,
  signOut: async () => null,
}

function CurrentPath() {
  const location = useLocation()
  return <p data-testid="current-path">{location.pathname}</p>
}

function renderAuthPage(
  mode: 'login' | 'signup',
  state?: { from: string },
  session: AuthContextValue['session'] = null,
) {
  return render(
    <AuthContext.Provider value={{ ...guestAuth, session }}>
      <MemoryRouter
        initialEntries={[
          { pathname: `/${mode}`, state: state ? { ...state } : null },
        ]}
      >
        <Routes>
          <Route
            path={`/${mode}`}
            element={<AuthPage mode={mode} />}
          />
          <Route path="*" element={<CurrentPath />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('로그인 및 회원가입 화면', () => {
  beforeEach(() => {
    resetSupabaseMock()
  })

  it('[CI-AUTH-002] 회원가입 유효성을 검사하고 이메일 확인/세션 성공을 처리한다', async () => {
    const user = userEvent.setup()
    const view = renderAuthPage('signup', { from: '/items/item-001' })
    await user.type(screen.getByLabelText('이메일'), 'bad-email')
    await user.type(screen.getByLabelText('비밀번호'), 'short')
    await user.type(screen.getByLabelText('비밀번호 확인'), 'different')
    await user.click(screen.getByRole('button', { name: '회원가입' }))

    expect(screen.getByText('올바른 이메일 주소를 입력해 주세요.')).toBeVisible()
    expect(screen.getByText('비밀번호를 6자 이상 입력해 주세요.')).toBeVisible()
    expect(screen.getByText('비밀번호가 일치하지 않습니다.')).toBeVisible()
    expect(supabaseClientMock.auth.signUp).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText('이메일'))
    await user.type(screen.getByLabelText('이메일'), 'member@example.com')
    await user.clear(screen.getByLabelText('비밀번호'))
    await user.type(screen.getByLabelText('비밀번호'), 'password123')
    await user.clear(screen.getByLabelText('비밀번호 확인'))
    await user.type(screen.getByLabelText('비밀번호 확인'), 'password123')
    supabaseClientMock.auth.signUp.mockResolvedValue({
      data: { session: null },
      error: null,
    })
    await user.click(screen.getByRole('button', { name: '회원가입' }))
    expect(
      await screen.findByText(
        '인증 메일을 발송했습니다. 이메일 확인 후 로그인해 주세요.',
      ),
    ).toBeVisible()

    view.unmount()
    renderAuthPage('signup', { from: '/items/item-001' })
    supabaseClientMock.auth.signUp.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    await user.type(screen.getByLabelText('이메일'), 'member@example.com')
    await user.type(screen.getByLabelText('비밀번호'), 'password123')
    await user.type(screen.getByLabelText('비밀번호 확인'), 'password123')
    await user.click(screen.getByRole('button', { name: '회원가입' }))
    await waitFor(() =>
      expect(screen.getByTestId('current-path')).toHaveTextContent(
        '/items/item-001',
      ),
    )
  })

  it('[CI-AUTH-003] 로그인 로딩·오류·복귀 및 이미 인증된 사용자 리다이렉트를 처리한다', async () => {
    const user = userEvent.setup()
    const view = renderAuthPage('login', { from: '/items/item-002' })
    await user.type(screen.getByLabelText('이메일'), 'member@example.com')
    await user.type(screen.getByLabelText('비밀번호'), 'password123')

    let resolveLogin:
      | ((value: { data: { session: typeof testSession }; error: null }) => void)
      | undefined
    supabaseClientMock.auth.signInWithPassword.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve
        }),
    )
    const submit = screen.getByRole('button', { name: '로그인' })
    await user.click(submit)
    expect(submit).toBeDisabled()
    resolveLogin?.({ data: { session: testSession }, error: null })
    await waitFor(() =>
      expect(screen.getByTestId('current-path')).toHaveTextContent(
        '/items/item-002',
      ),
    )
    view.unmount()

    const errorView = renderAuthPage('login')
    await user.type(screen.getByLabelText('이메일'), 'member@example.com')
    await user.type(screen.getByLabelText('비밀번호'), 'wrong-password')
    supabaseClientMock.auth.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { code: 'invalid_credentials', message: 'Invalid login credentials' },
    })
    await user.click(screen.getByRole('button', { name: '로그인' }))
    expect(
      await screen.findByText('이메일 또는 비밀번호가 올바르지 않습니다.'),
    ).toBeVisible()

    errorView.unmount()
    renderAuthPage('login', undefined, testSession)
    expect(await screen.findByTestId('current-path')).toHaveTextContent('/')
  })
})
