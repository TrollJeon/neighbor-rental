import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../src/contexts/AuthContext'
import WishlistPage from '../../src/components/WishlistPage'
import type { RentalPeriod } from '../../src/types/item'
import { getLocalDateString } from '../../src/utils/rentalDays'
import { testSession } from '../fixtures/auth'
import { fixtureItems } from '../fixtures/items'
import {
  resetSupabaseMock,
  supabaseClientMock,
} from '../mocks/supabaseClient'

vi.mock('../../src/lib/supabseClient', async () => {
  const { supabaseClientMock: mock } = await import('../mocks/supabaseClient')
  return { supabaseClient: mock }
})

function WishlistHarness({
  items = fixtureItems,
  wishlistIds,
  rentalPeriods = {
    'item-001': {
      startDate: '2026-12-18',
      endDate: '2026-12-18',
    },
  },
}: {
  items?: typeof fixtureItems
  wishlistIds?: string[]
  rentalPeriods?: Record<string, RentalPeriod>
}) {
  const [currentWishlistIds, setWishlistIds] = useState(
    wishlistIds ?? items.map((item) => item.itemid),
  )

  return (
    <WishlistPage
      status="success"
      items={items}
      wishlistIds={currentWishlistIds}
      rentalPeriods={rentalPeriods}
      storageLimited={false}
      onRemoveFromWishlist={(itemId) =>
        setWishlistIds((ids) => ids.filter((id) => id !== itemId))
      }
      onRetry={vi.fn()}
    />
  )
}

function renderWishlistPage(
  rentalPeriods?: Record<string, RentalPeriod>,
  items: typeof fixtureItems = fixtureItems,
  wishlistIds?: string[],
) {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <WishlistHarness
          items={items}
          wishlistIds={wishlistIds}
          rentalPeriods={rentalPeriods}
        />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('희망 목록 화면', () => {
  beforeEach(() => {
    resetSupabaseMock()
  })

  it('실제 카드와 존재하지 않는 저장 ID는 숫자에 포함하지 않는다', () => {
    renderWishlistPage(undefined, fixtureItems, [
      'item-001',
      'item-deleted-1',
      'item-deleted-2',
    ])

    expect(screen.getByText('저장한 물품 1개')).toBeVisible()
  })

  it('로그인한 사용자의 물품은 저장되어 있어도 희망 목록에서 숨긴다', async () => {
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    const ownItem = { ...fixtureItems[0], owner_id: 'USER-001' }
    renderWishlistPage(undefined, [ownItem], [ownItem.itemid])

    expect(await screen.findByText('저장한 물품 0개')).toBeVisible()
    expect(
      screen.getByText('아직 희망 목록에 담긴 물품이 없습니다.'),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: /대여 신청/ }),
    ).not.toBeInTheDocument()
  })

  it('[CI-WISH-004][TC-WISH-001~004,011] 카드·기간·제거·빈 상태·상세 이동을 지원한다', async () => {
    const user = userEvent.setup()
    renderWishlistPage()

    expect(screen.getByText('저장한 물품 3개')).toBeVisible()
    const drillLink = screen.getByRole('link', { name: /전동드릴/ })
    expect(drillLink).toHaveAttribute('href', '/items/item-001')
    expect(screen.getAllByText(/\(1일\)/)).toHaveLength(3)
    expect(screen.getByText('5,000원')).toBeVisible()

    await user.click(
      screen.getByRole('button', {
        name: '캠핑 의자 희망 목록에서 제거',
      }),
    )
    expect(screen.getByText('저장한 물품 2개')).toBeVisible()
    expect(screen.queryByRole('link', { name: /캠핑 의자/ })).toBeNull()
    expect(screen.getAllByText(/\(1일\)/)).toHaveLength(2)

    await user.click(
      screen.getByRole('button', {
        name: '전동드릴 희망 목록에서 제거',
      }),
    )
    await user.click(
      screen.getByRole('button', {
        name: '스팀 청소기 희망 목록에서 제거',
      }),
    )
    expect(
      screen.getByText('아직 희망 목록에 담긴 물품이 없습니다.'),
    ).toBeVisible()
    expect(
      screen.getByRole('link', { name: '물품 목록 둘러보기' }),
    ).toHaveAttribute('href', '/#items')
  })

  it('[CI-WISH-RENTAL-001] 비로그인 사용자는 안내와 로그인 링크를 본다', async () => {
    const user = userEvent.setup()
    renderWishlistPage()
    const requestButton = await screen.findByRole('button', {
      name: '전동드릴 대여 신청',
    })

    await user.click(requestButton)

    expect(
      screen.getByText('로그인 후 대여 신청할 수 있습니다.'),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: '로그인하기' })).toHaveAttribute(
      'href',
      '/login',
    )
    expect(supabaseClientMock.from).not.toHaveBeenCalled()
  })

  it('[CI-WISH-RENTAL-002] 기간이 유효하지 않으면 신청을 중단한다', async () => {
    const user = userEvent.setup()
    renderWishlistPage({
      'item-001': { startDate: '2026-12-20', endDate: '2026-12-19' },
    })
    const requestButton = await screen.findByRole('button', {
      name: '전동드릴 대여 신청',
    })

    expect(requestButton).toBeDisabled()
    expect(
      screen.getByText(/대여 기간이 올바르지 않습니다/),
    ).toBeVisible()
    await user.click(requestButton)
    expect(supabaseClientMock.from).not.toHaveBeenCalled()
  })

  it('체험용 샘플 물품은 대여 신청을 차단한다', async () => {
    const user = userEvent.setup()
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    renderWishlistPage(undefined, [{ ...fixtureItems[0], owner_id: undefined }])

    await user.click(
      await screen.findByRole('button', { name: '전동드릴 대여 신청' }),
    )

    expect(
      screen.getByText(
        '체험용 샘플 물품은 대여 신청할 수 없습니다. 실제 등록된 물품을 선택해 주세요.',
      ),
    ).toBeVisible()
    expect(supabaseClientMock.from).not.toHaveBeenCalled()
  })

  it('신청 직전 RPC에서 활성 대여가 확인되면 중복 대여를 막는다', async () => {
    const user = userEvent.setup()
    const insert = vi.fn().mockResolvedValue({ error: null })
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockReturnValue({ insert })
    supabaseClientMock.rpc.mockResolvedValue({
      data: [{ item_id: 'ITEM-001' }],
      error: null,
    })
    renderWishlistPage()

    await user.click(
      await screen.findByRole('button', { name: '전동드릴 대여 신청' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '현재 다른 사용자가 대여 중인 물품입니다.',
    )
    expect(insert).not.toHaveBeenCalled()
  })

  it('[CI-WISH-RENTAL-003] 저장 실패 시 희망 목록을 유지하고 재시도할 수 있다', async () => {
    const user = userEvent.setup()
    const insert = vi.fn().mockResolvedValue({
      error: new Error('database unavailable'),
    })
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockReturnValue({ insert })
    renderWishlistPage()
    const requestButton = await screen.findByRole('button', {
      name: '전동드릴 대여 신청',
    })

    await user.click(requestButton)

    await waitFor(() => expect(insert).toHaveBeenCalledOnce())
    expect(screen.getByText('저장한 물품 3개')).toBeVisible()
    expect(
      screen.getByText(/대여 신청에 실패했습니다/),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: '전동드릴 대여 신청' }),
    ).toBeEnabled()
  })

  it('[CI-WISH-RENTAL-004] 기간 미설정 항목은 오늘 하루로 신청한다', async () => {
    const user = userEvent.setup()
    const insert = vi.fn().mockResolvedValue({ error: null })
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockReturnValue({ insert })
    renderWishlistPage({})

    await user.click(
      await screen.findByRole('button', { name: '전동드릴 대여 신청' }),
    )

    await waitFor(() => expect(insert).toHaveBeenCalledOnce())
    const today = getLocalDateString()
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        start_date: today,
        end_date: today,
        daily_price: 5000,
        total_price: 5000,
        status: 'APPROVED',
      }),
    )
    expect(screen.getByText('저장한 물품 2개')).toBeVisible()
  })
})
