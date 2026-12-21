import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ItemDetailPage from '../../src/components/ItemDetailPage'
import ItemCoreInformation from '../../src/components/ItemCoreInformation'
import { fixtureItems } from '../fixtures/items'

function renderDetail(itemId: string, currentUserId: string | null = null) {
  return render(
    <MemoryRouter initialEntries={[`/items/${itemId}`]}>
      <Routes>
        <Route
          path="/items/:itemId"
          element={
            <ItemDetailPage
              status="success"
              items={fixtureItems}
              currentUserId={currentUserId}
              onRetry={vi.fn()}
              wishlistIds={[]}
              storageLimited={false}
              rentalPeriods={{}}
              onAddToWishlist={vi.fn()}
              onSaveRentalPeriod={vi.fn()}
              onRemoveFromWishlist={vi.fn()}
            />
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

describe('물품 상세 화면과 대여 계산', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 18, 12))
  })

  it('[CI-DETAIL-001][TC-DETAIL-001/002] 상세 정보를 표시하고 없는 ID는 안내한다', () => {
    const view = renderDetail('item-001')
    expect(screen.getByRole('heading', { name: '전동드릴' })).toBeVisible()
    expect(screen.getByText('물품 ID: item-001')).toBeVisible()
    expect(screen.getByText('공구')).toBeVisible()
    expect(screen.getByText('양호')).toBeVisible()
    expect(screen.getByText('가정용 전동드릴')).toBeVisible()
    expect(screen.getByText('비트를 확인한 뒤 사용해 주세요.')).toBeVisible()
    expect(screen.getAllByText('5,000원')).toHaveLength(2)
    expect(
      screen.getByText(
        '체험용 MVP입니다. 실제 예약·결제·거래는 지원하지 않습니다.',
      ),
    ).toBeVisible()
    view.unmount()

    renderDetail('item-999')
    expect(screen.getByText('ITEM_NOT_FOUND')).toBeVisible()
    expect(
      screen.getByRole('link', { name: '목록으로 이동' }),
    ).toHaveAttribute('href', '/#items')
  })

  it('내가 등록한 물품에는 희망 목록 추가 버튼을 렌더링하지 않는다', () => {
    renderDetail('item-001', 'USER-002')

    expect(screen.getByText('내가 등록한 물품입니다.')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: '희망 목록 추가' }),
    ).not.toBeInTheDocument()
  })

  it('[CI-DETAIL-003][TC-DETAIL-003~007,012~014] 유효 기간에 맞춰 계산하고 잘못된 기간이면 금액을 숨긴다', () => {
    render(
      <ItemCoreInformation
        item={fixtureItems[0]}
        currentUserId={null}
        rentalStatus="available"
        isWishlisted={false}
        storageLimited={false}
        onAddToWishlist={vi.fn()}
        onSaveRentalPeriod={vi.fn()}
        onRemoveFromWishlist={vi.fn()}
      />,
    )
    const endDate = screen.getByLabelText('대여 종료일')
    expect(screen.getByText('예상 금액 (1일)')).toBeVisible()
    expect(screen.getAllByText('5,000원')).toHaveLength(2)

    fireEvent.change(endDate, { target: { value: '2026-12-20' } })
    expect(screen.getByText('예상 금액 (3일)')).toBeVisible()
    expect(screen.getByText('15,000원')).toBeVisible()

    fireEvent.change(endDate, { target: { value: '2026-12-22' } })
    expect(screen.getByText('예상 금액 (5일)')).toBeVisible()
    expect(screen.getByText('25,000원')).toBeVisible()

    fireEvent.change(endDate, { target: { value: '2027-01-16' } })
    expect(screen.getByText('예상 금액 (30일)')).toBeVisible()
    expect(screen.getByText('150,000원')).toBeVisible()

    fireEvent.change(endDate, { target: { value: '2027-01-17' } })
    expect(screen.getByRole('alert')).toHaveTextContent('INVALID_RENTAL_PERIOD')
    expect(screen.queryByText('150,000원')).not.toBeInTheDocument()

    fireEvent.change(endDate, { target: { value: '' } })
    expect(
      screen.queryByText(/^예상 금액 \(\d+일\)$/),
    ).not.toBeInTheDocument()
  })
})
