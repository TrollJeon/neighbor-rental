import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import WishlistPage from '../../src/components/WishlistPage'
import type { RentalPeriod } from '../../src/types/item'
import { fixtureItems } from '../fixtures/items'

function WishlistHarness() {
  const [wishlistIds, setWishlistIds] = useState(
    fixtureItems.map((item) => item.itemid),
  )
  const rentalPeriods: Record<string, RentalPeriod> = {
    'item-001': {
      startDate: '2026-12-18',
      endDate: '2026-12-18',
    },
  }

  return (
    <WishlistPage
      status="success"
      items={fixtureItems}
      wishlistIds={wishlistIds}
      rentalPeriods={rentalPeriods}
      storageLimited={false}
      onRemoveFromWishlist={(itemId) =>
        setWishlistIds((ids) => ids.filter((id) => id !== itemId))
      }
      onRetry={vi.fn()}
    />
  )
}

describe('희망 목록 화면', () => {
  it('[CI-WISH-004][TC-WISH-001~004,011] 카드·기간·제거·빈 상태·상세 이동을 지원한다', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <WishlistHarness />
      </MemoryRouter>,
    )

    expect(screen.getByText('저장한 물품 3개')).toBeVisible()
    const drillLink = screen.getByRole('link', { name: /전동드릴/ })
    expect(drillLink).toHaveAttribute('href', '/items/item-001')
    expect(screen.getAllByText('기간 미설정')).toHaveLength(2)
    expect(screen.getByText('5,000원')).toBeVisible()

    await user.click(
      screen.getByRole('button', {
        name: '캠핑 의자 희망 목록에서 제거',
      }),
    )
    expect(screen.getByText('저장한 물품 2개')).toBeVisible()
    expect(screen.queryByRole('link', { name: /캠핑 의자/ })).toBeNull()
    expect(screen.getAllByText('기간 미설정')).toHaveLength(1)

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
})
