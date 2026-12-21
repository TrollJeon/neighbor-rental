import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RentalsPage from '../../src/components/RentalsPage'
import { AuthProvider } from '../../src/contexts/AuthContext'
import { testSession } from '../fixtures/auth'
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
  item_id: 'ITEM-002',
  renter_id: 'user-001',
  start_date: '2026-12-24',
  end_date: '2026-12-25',
  daily_price: 3000,
  total_price: 6000,
  status: 'APPROVED',
  approved_at: '2026-12-21T03:00:00.000Z',
  created_at: '2026-12-21T03:00:00.000Z',
}

const itemFixture = {
  id: 'ITEM-002',
  owner_id: 'user-002',
  item_name: '캠핑 의자',
  image_url: '/images/chair.jpg',
}

function mockRentalTables(rentals: unknown[], reviews: unknown[] = []) {
  supabaseClientMock.from.mockImplementation((table: string) => {
    if (table === 'lab_rentals') {
      return createQueryMock({ data: rentals, error: null })
    }
    if (table === 'lab_items') {
      return createQueryMock({ data: [itemFixture], error: null })
    }
    if (table === 'lab_reviews') {
      return createQueryMock({ data: reviews, error: null })
    }
    return createQueryMock({ data: [], error: null })
  })
}
function renderRentalsPage() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <RentalsPage />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('대여 목록 화면', () => {
  beforeEach(() => {
    resetSupabaseMock()
  })

  it('[CI-RENTALS-001] 로그인 사용자의 대여를 조회해 최신순 조건과 정보를 표시한다', async () => {
    const rentalQuery = createQueryMock({
      data: [rentalFixture],
      error: null,
    })
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockImplementation((table: string) =>
      table === 'lab_rentals'
        ? rentalQuery
        : table === 'lab_items'
          ? createQueryMock({ data: [itemFixture], error: null })
          : createQueryMock({ data: [], error: null }),
    )

    renderRentalsPage()

    expect(await screen.findByText('대여 수락')).toBeVisible()
    expect(
      screen.getByRole('link', { name: /캠핑 의자/ }),
    ).toHaveAttribute('href', '/items/item-002')
    expect(screen.getByText('2026-12-24 ~ 2026-12-25')).toBeVisible()
    expect(screen.getByText(/2일/)).toBeVisible()
    expect(screen.getByText('3,000원')).toBeVisible()
    expect(screen.getByText('6,000원')).toBeVisible()
    expect(rentalQuery.eq).toHaveBeenCalledWith('renter_id', 'user-001')
    expect(rentalQuery.order).toHaveBeenCalledWith('created_at', {
      ascending: false,
    })
  })

  it('[CI-RENTALS-002] 비로그인 사용자에게 로그인 안내를 표시한다', async () => {
    renderRentalsPage()

    expect(
      await screen.findByText('로그인 후 대여 목록을 확인할 수 있습니다.'),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: '로그인하기' })).toHaveAttribute(
      'href',
      '/login',
    )
    expect(supabaseClientMock.from).not.toHaveBeenCalled()
  })

  it('[CI-RENTALS-003] 빈 대여 목록과 이동 링크를 표시한다', async () => {
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    mockRentalTables([])

    renderRentalsPage()

    expect(
      await screen.findByText('대여 중인 물품이 없습니다.'),
    ).toBeVisible()
    expect(
      screen.getByRole('link', { name: '물품 둘러보기' }),
    ).toHaveAttribute('href', '/#items')
    expect(screen.getByRole('link', { name: '희망 목록' })).toHaveAttribute(
      'href',
      '/wishlist',
    )
  })

  it('[CI-RENTALS-004] 조회 실패를 안내하고 재시도하면 목록을 불러온다', async () => {
    const user = userEvent.setup()
    let rentalAttempts = 0
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockImplementation((table: string) => {
      if (table === 'lab_rentals') {
        return rentalAttempts++ === 0
          ? createQueryMock({
              data: null,
              error: new Error('database unavailable'),
            })
          : createQueryMock({ data: [rentalFixture], error: null })
      }
      if (table === 'lab_items') {
        return createQueryMock({ data: [itemFixture], error: null })
      }
      return createQueryMock({ data: [], error: null })
    })

    renderRentalsPage()

    expect(
      await screen.findByText(
        '대여 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
      ),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByText('대여 수락')).toBeVisible()
  })

  it('[CI-RENTALS-005] 인증 확인 중에는 로딩 상태를 표시한다', async () => {
    supabaseClientMock.auth.getSession.mockReturnValue(
      new Promise(() => {}),
    )

    renderRentalsPage()

    expect(
      screen.getByText('대여 목록을 불러오는 중입니다.'),
    ).toBeVisible()
    expect(supabaseClientMock.from).not.toHaveBeenCalled()
  })

  it('대여자가 반납하면 RETURNED로 저장하고 해당 리뷰 페이지로 이동한다', async () => {
    const user = userEvent.setup()
    const rentalQuery = createQueryMock({
      data: [rentalFixture],
      error: null,
    })
    const returnQuery = createQueryMock({ data: null, error: null })
    let rentalRead = true
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockImplementation((table: string) => {
      if (table === 'lab_rentals') {
        if (rentalRead) {
          rentalRead = false
          return rentalQuery
        }
        return returnQuery
      }
      if (table === 'lab_items') {
        return createQueryMock({ data: [itemFixture], error: null })
      }
      if (table === 'lab_reviews') {
        return createQueryMock({ data: [], error: null })
      }
      return createQueryMock({ data: [], error: null })
    })

    render(
      <MemoryRouter initialEntries={['/rentals']}>
        <AuthProvider>
          <Routes>
            <Route path="/rentals" element={<RentalsPage />} />
            <Route
              path="/rentals/:rentalId/review"
              element={<p>리뷰 페이지</p>}
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: '반납하기' }))

    expect(await screen.findByText('리뷰 페이지')).toBeVisible()
    expect(returnQuery.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'RETURNED',
        returned_at: expect.any(String),
      }),
    )
    expect(Date.parse(returnQuery.update.mock.calls[0][0].returned_at)).not.toBeNaN()
    expect(returnQuery.eq).toHaveBeenNthCalledWith(1, 'id', 'rental-001')
    expect(returnQuery.eq).toHaveBeenNthCalledWith(2, 'renter_id', 'user-001')
  })

  it('반납된 거래에 내 리뷰가 있으면 작성 완료 배지를 표시한다', async () => {
    const returnedRental = { ...rentalFixture, status: 'RETURNED' }
    const review = {
      rental_id: returnedRental.id,
      author_id: 'user-001',
      target_id: 'user-002',
      rating: 5,
      body: '좋은 거래였습니다.',
      created_at: '2026-12-25T03:00:00.000Z',
    }
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockImplementation((table: string) =>
      table === 'lab_rentals'
        ? createQueryMock({ data: [returnedRental], error: null })
        : table === 'lab_items'
          ? createQueryMock({ data: [itemFixture], error: null })
          : createQueryMock({ data: [review], error: null }),
    )

    renderRentalsPage()

    expect(await screen.findByText('반납 완료')).toBeVisible()
    expect(await screen.findByText('리뷰 작성 완료 · 5점')).toBeVisible()
    expect(screen.queryByRole('link', { name: '리뷰 작성' })).not.toBeInTheDocument()
  })

  it('반납된 거래에 내 리뷰가 없으면 리뷰 작성 링크를 표시한다', async () => {
    const returnedRental = { ...rentalFixture, status: 'RETURNED' }
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockImplementation((table: string) =>
      table === 'lab_rentals'
        ? createQueryMock({ data: [returnedRental], error: null })
        : table === 'lab_items'
          ? createQueryMock({ data: [itemFixture], error: null })
          : createQueryMock({ data: [], error: null }),
    )

    renderRentalsPage()

    expect(await screen.findByRole('link', { name: '리뷰 작성' })).toHaveAttribute(
      'href',
      '/rentals/rental-001/review',
    )
  })

  it('반납 실패 시 상태를 유지하고 재시도할 수 있다', async () => {
    const user = userEvent.setup()
    let rentalQueryCount = 0
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockImplementation((table: string) => {
      if (table === 'lab_rentals') {
        if (rentalQueryCount === 0) {
          rentalQueryCount += 1
          return createQueryMock({ data: [rentalFixture], error: null })
        }
        rentalQueryCount += 1
        return createQueryMock({
          data: null,
          error: rentalQueryCount === 2 ? new Error('network error') : null,
        })
      }
      if (table === 'lab_items') {
        return createQueryMock({ data: [itemFixture], error: null })
      }
      return createQueryMock({ data: [], error: null })
    })

    render(
      <MemoryRouter initialEntries={['/rentals']}>
        <AuthProvider>
          <Routes>
            <Route path="/rentals" element={<RentalsPage />} />
            <Route path="/rentals/:rentalId/review" element={<p>리뷰 페이지</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: '반납하기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '반납 처리에 실패했습니다. 잠시 후 다시 시도해 주세요.',
    )
    expect(screen.getByText('대여 수락')).toBeVisible()
    await user.click(screen.getByRole('button', { name: '반납하기' }))
    expect(await screen.findByText('리뷰 페이지')).toBeVisible()
  })
})
