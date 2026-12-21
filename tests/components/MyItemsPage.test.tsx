import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import Header from '../../src/components/Header'
import MyItemsPage from '../../src/components/MyItemsPage'
import {
  AuthContext,
  type AuthContextValue,
} from '../../src/contexts/authContextValue'
import { testSession } from '../fixtures/auth'
import { fixtureItems } from '../fixtures/items'

function renderWithAuth(auth: AuthContextValue) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter>
        <Header wishlistCount={0} />
        <MyItemsPage
          status="success"
          items={[
            { ...fixtureItems[0], owner_id: testSession.user.id.toUpperCase() },
            { ...fixtureItems[1], owner_id: 'another-user' },
          ]}
          onRetry={vi.fn()}
        />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('내 물품 페이지', () => {
  it('로그인한 사용자의 물품만 보여 주고 메뉴를 표시한다', () => {
    renderWithAuth({
      session: testSession,
      isLoading: false,
      sessionError: null,
      signOut: async () => null,
    })

    expect(screen.getByRole('link', { name: '내 물품' })).toHaveAttribute(
      'href',
      '/my-items',
    )
    expect(screen.getByRole('heading', { name: '전동드릴' })).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: '캠핑 의자' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('등록한 물품 1개')).toBeVisible()
  })

  it('비로그인 사용자에게 내 물품 메뉴를 숨기고 로그인을 안내한다', () => {
    renderWithAuth({
      session: null,
      isLoading: false,
      sessionError: null,
      signOut: async () => null,
    })

    expect(screen.queryByRole('link', { name: '내 물품' })).not.toBeInTheDocument()
    expect(
      screen.getByText('로그인 후 내가 등록한 물품을 확인할 수 있습니다.'),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: '로그인하기' })).toHaveAttribute(
      'href',
      '/login',
    )
  })
})
