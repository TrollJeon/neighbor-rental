import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { testSession } from '../fixtures/auth'
import { fixtureItems } from '../fixtures/items'
import {
  createQueryMock,
  resetSupabaseMock,
  supabaseClientMock,
} from '../mocks/supabaseClient'

vi.mock('../../src/lib/supabseClient', async () => {
  const { supabaseClientMock: mock } = await import('../mocks/supabaseClient')
  return { supabaseClient: mock }
})

const rentalFixture = {
  id: 'rental-001',
  item_id: 'ITEM-001',
  renter_id: 'user-001',
  start_date: '2026-12-24',
  end_date: '2026-12-25',
  daily_price: 5000,
  total_price: 10000,
  status: 'APPROVED',
  approved_at: '2026-12-21T03:00:00.000Z',
  created_at: '2026-12-21T03:00:00.000Z',
}

const itemFixture = {
  id: 'ITEM-001',
  owner_id: 'user-002',
  item_name: '전동드릴',
  category: 'TOOL',
  condition: '양호',
  daily_price: 5000,
  description: '가정용 전동드릴',
  image_url: '/images/drill.jpg',
  created_at: '2026-12-21T03:00:00.000Z',
}

describe('희망 목록 대여 신청 흐름', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/wishlist')
    resetSupabaseMock()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ items: fixtureItems }),
      }),
    )
  })

  it('[CI-RENTAL-FLOW-001] 신청을 승인 저장하고 희망 목록에서 제거한 뒤 대여 목록으로 이동한다', async () => {
    const user = userEvent.setup()
    const rentalLoadQuery = createQueryMock({
      data: [rentalFixture],
      error: null,
    })
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockImplementation((table: string) => {
      if (table === 'lab_items') {
        return createQueryMock({ data: [itemFixture], error: null })
      }
      if (table === 'lab_reviews') {
        return createQueryMock({ data: [], error: null })
      }
      if (table === 'lab_rentals') {
        return rentalLoadQuery
      }
      return createQueryMock({ data: [], error: null })
    })
    window.localStorage.setItem(
      'gakkai_wishlist:user-001',
      '["item-001"]',
    )
    window.localStorage.setItem(
      'gakkai_rental_periods:user-001',
      JSON.stringify({
        'item-001': {
          startDate: '2026-12-24',
          endDate: '2026-12-25',
        },
      }),
    )

    render(<App />)
    await user.click(
      await screen.findByRole('button', { name: '전동드릴 대여 신청' }),
    )

    expect(await screen.findByRole('heading', { name: '대여 목록' })).toBeVisible()
    expect(
      screen.getByText('대여 신청이 자동 수락되었습니다.'),
    ).toBeVisible()
    expect(screen.getByText('대여 수락')).toBeVisible()
    expect(rentalLoadQuery.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        item_id: 'ITEM-001',
        renter_id: 'user-001',
        start_date: '2026-12-24',
        end_date: '2026-12-25',
        daily_price: 5000,
        total_price: 10000,
        status: 'APPROVED',
        approved_at: expect.any(String),
      }),
    )
    const insertedRental = rentalLoadQuery.insert.mock.calls[0][0]
    expect(Date.parse(insertedRental.approved_at)).not.toBeNaN()
    expect(insertedRental).not.toHaveProperty('created_at')
    await waitFor(() => {
      expect(
        window.localStorage.getItem('gakkai_wishlist:user-001'),
      ).toBe('[]')
      expect(
        window.localStorage.getItem('gakkai_rental_periods:user-001'),
      ).toBe('{}')
    })
    expect(
      within(screen.getByRole('navigation', { name: '주 메뉴' })).getByLabelText(
        '0개',
      ),
    ).toBeVisible()
  })
})
