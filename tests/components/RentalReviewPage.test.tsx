import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RentalReviewPage from '../../src/components/RentalReviewPage'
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
  status: 'RETURNED',
}

const itemFixture = {
  id: 'ITEM-002',
  owner_id: 'user-002',
  item_name: '캠핑 의자',
  image_url: '/images/chair.jpg',
}

function renderReviewPage() {
  return render(
    <MemoryRouter initialEntries={['/rentals/rental-001/review']}>
      <AuthProvider>
        <Routes>
          <Route
            path="/rentals/:rentalId/review"
            element={<RentalReviewPage items={[]} />}
          />
          <Route path="/rentals" element={<p>대여 목록으로 이동했습니다.</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('리뷰 작성 화면', () => {
  beforeEach(() => {
    resetSupabaseMock()
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })
    supabaseClientMock.from.mockImplementation((table: string) => {
      if (table === 'lab_rentals') {
        return createQueryMock({ data: rentalFixture, error: null })
      }
      if (table === 'lab_items') {
        return createQueryMock({ data: [itemFixture], error: null })
      }
      return createQueryMock({ data: null, error: null })
    })
  })

  it('별점 미선택, 공백 후기와 300자 초과 후기를 제출하지 않는다', async () => {
    const user = userEvent.setup()
    renderReviewPage()

    const bodyField = await screen.findByLabelText('후기 (필수)')
    const submit = screen.getByRole('button', { name: '리뷰 등록' })

    await user.type(bodyField, '좋은 거래였습니다.')
    await user.click(submit)
    expect(
      screen.getByRole('alert', { name: '' }),
    ).toHaveTextContent('별점을 1점부터 5점까지 선택해 주세요.')

    await user.click(screen.getByRole('radio', { name: '5점' }))
    await user.clear(bodyField)
    await user.type(bodyField, '   ')
    await user.click(submit)
    expect(screen.getByRole('alert')).toHaveTextContent(
      '후기는 공백 제외 1자 이상 300자 이하로 입력해 주세요.',
    )

    await user.clear(bodyField)
    await user.type(bodyField, '가'.repeat(301))
    expect(screen.getByText('301 / 300자')).toBeVisible()
    await user.click(submit)
    expect(screen.getByRole('alert')).toHaveTextContent(
      '후기는 공백 제외 1자 이상 300자 이하로 입력해 주세요.',
    )
    expect(supabaseClientMock.rpc).not.toHaveBeenCalled()
  })

  it('유효한 리뷰는 lab_review_add RPC로 등록하고 대여 목록으로 이동한다', async () => {
    const user = userEvent.setup()
    renderReviewPage()

    await user.click(await screen.findByRole('radio', { name: '4점' }))
    await user.type(
      await screen.findByLabelText('후기 (필수)'),
      '친절하고 물품 상태가 좋았습니다.',
    )
    await user.click(screen.getByRole('button', { name: '리뷰 등록' }))

    expect(
      await screen.findByText('대여 목록으로 이동했습니다.'),
    ).toBeVisible()
    expect(supabaseClientMock.rpc).toHaveBeenCalledWith('lab_review_add', {
      p_id: 'rental-001',
      p_rating: 4,
      p_body: '친절하고 물품 상태가 좋았습니다.',
    })
  })

  it('중복 리뷰 RPC 오류를 안내하고 현재 화면에 남는다', async () => {
    const user = userEvent.setup()
    supabaseClientMock.rpc.mockResolvedValue({
      error: { message: '이미 리뷰를 작성했습니다' },
    })
    renderReviewPage()

    await user.click(await screen.findByRole('radio', { name: '5점' }))
    await user.type(
      await screen.findByLabelText('후기 (필수)'),
      '좋은 거래였습니다.',
    )
    await user.click(screen.getByRole('button', { name: '리뷰 등록' }))

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('이미 리뷰를 작성했습니다')
    expect(screen.getByRole('button', { name: '리뷰 등록' })).toBeEnabled()
  })

  it('본인 등록 물품 거래의 리뷰 제약 오류를 한국어로 안내한다', async () => {
    const user = userEvent.setup()
    supabaseClientMock.rpc.mockResolvedValue({
      error: { message: 'new row violates check constraint lab_reviews_check' },
    })
    renderReviewPage()

    await user.click(await screen.findByRole('radio', { name: '3점' }))
    await user.type(
      await screen.findByLabelText('후기 (필수)'),
      '거래가 완료되었습니다.',
    )
    await user.click(screen.getByRole('button', { name: '리뷰 등록' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '본인이 등록한 물품 거래에는 리뷰를 작성할 수 없습니다.',
    )
  })

  it('이미 작성한 리뷰가 있으면 내용과 별점을 보여 주고 입력을 막는다', async () => {
    const review = {
      rental_id: 'rental-001',
      author_id: 'user-001',
      target_id: 'user-002',
      rating: 4,
      body: '약속한 시간에 잘 거래했습니다.',
      created_at: '2026-12-25T03:00:00.000Z',
    }
    supabaseClientMock.from.mockImplementation((table: string) => {
      if (table === 'lab_rentals') {
        return createQueryMock({ data: rentalFixture, error: null })
      }
      if (table === 'lab_items') {
        return createQueryMock({ data: [itemFixture], error: null })
      }
      return createQueryMock({ data: [review], error: null })
    })
    renderReviewPage()

    expect(await screen.findByRole('heading', { name: '리뷰 작성 완료' })).toBeVisible()
    expect(screen.getByText('약속한 시간에 잘 거래했습니다.')).toBeVisible()
    expect(screen.getByText('4 / 5점')).toBeVisible()
    expect(screen.queryByRole('button', { name: '리뷰 등록' })).not.toBeInTheDocument()
    expect(supabaseClientMock.rpc).not.toHaveBeenCalled()
  })

  it('반납되지 않은 거래는 접근 불가 안내를 표시한다', async () => {
    supabaseClientMock.from.mockImplementation((table: string) => {
      if (table === 'lab_rentals') {
        return createQueryMock({
            data: { ...rentalFixture, status: 'ACTIVE' },
            error: null,
          })
      }
      return createQueryMock({ data: [itemFixture], error: null })
    })
    renderReviewPage()

    expect(
      await screen.findByText('반납 완료된 본인 거래만 리뷰를 작성할 수 있습니다.'),
    ).toBeVisible()
    expect(supabaseClientMock.from).toHaveBeenCalledTimes(2)
  })
})
