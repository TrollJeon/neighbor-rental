import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { testSession } from '../fixtures/auth'
import NeighborhoodItemsSection from '../../src/components/NeighborhoodItemsSection'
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

const databaseItem = {
  id: '00000000-0000-4000-8000-000000000004',
  owner_id: 'user-004',
  item_name: 'DB 공구',
  category: 'TOOL',
  description: '거리 정보가 없는 공구',
  condition: '양호',
  daily_price: 1500,
  image_url: '/images/db-tool.jpg',
  created_at: '2026-12-21T03:00:00.000Z',
}

function installItemsFetch(items = fixtureItems) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items }),
    }),
  )
}

function setDatabaseItems(data: unknown[] = []) {
  supabaseClientMock.from.mockImplementation(() =>
    createQueryMock({ data, error: null }),
  )
}

describe('홈 목록 검색과 거리 조건', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/?distance=5')
    resetSupabaseMock()
    installItemsFetch()
    setDatabaseItems()
  })

  it('[CI-RECOMMENDED-001] 추천 물품은 상위 8개로 제한하고 전체 목록은 유지한다', async () => {
    const recommendationItems = Array.from({ length: 10 }, (_, index) => ({
      ...fixtureItems[0],
      itemid: `recommended-${index + 1}`,
      item_id: `RECOMMENDED-${index + 1}`,
      item_name: `추천 품목 ${index + 1}`,
    }))
    installItemsFetch(recommendationItems)
    render(<App />)

    const recommendedSection = await screen.findByRole('region', {
      name: '추천 물품',
    })
    expect(within(recommendedSection).getAllByRole('link')).toHaveLength(8)
    expect(
      within(recommendedSection).getByRole('heading', {
        name: '추천 품목 8',
      }),
    ).toBeVisible()
    expect(
      within(recommendedSection).queryByRole('heading', {
        name: '추천 품목 9',
      }),
    ).toBeNull()

    const itemList = screen.getByRole('region', { name: '물품 목록' })
    expect(within(itemList).getByRole('link', { name: /추천 품목 9/ })).toBeVisible()
    expect(within(itemList).getAllByRole('link')).toHaveLength(10)
  })

  it('[CI-LIST-001][TC-LIST-001~006,008] 검색·카테고리·초기화 및 빈 결과를 처리한다', async () => {
    const user = userEvent.setup()
    const view = render(<App />)
    const list = await screen.findByRole('region', { name: '물품 목록' })
    await waitFor(() => expect(within(list).getByText('총 3개')).toBeVisible())

    const search = screen.getByRole('searchbox', { name: '찾는 물건 이름' })
    await user.type(search, ' 드릴 ')
    await user.click(screen.getByRole('button', { name: '검색' }))
    expect(within(list).getByRole('link', { name: /전동드릴/ })).toBeVisible()
    expect(within(list).queryByRole('link', { name: /캠핑 의자/ })).toBeNull()

    await user.click(screen.getByRole('button', { name: '공구' }))
    expect(within(list).getByRole('link', { name: /전동드릴/ })).toBeVisible()

    await user.clear(search)
    await user.type(search, '매칭되지 않는 물품')
    expect(
      within(list).getByText('검색 조건에 맞는 물품이 없습니다.'),
    ).toBeVisible()

    await user.click(screen.getByRole('button', { name: '초기화' }))
    await waitFor(() => expect(within(list).getByText('총 3개')).toBeVisible())
    expect(search).toHaveValue('')
    expect(screen.getByRole('button', { name: '전체' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByLabelText('거리')).toHaveValue('5')
    view.unmount()

    render(<NeighborhoodItemsSection items={[]} returnTo="/" />)
    expect(
      screen.getByText('검색 조건에 맞는 물품이 없습니다.'),
    ).toBeVisible()
  })

  it('[CI-DIST-001] 1~5km 필터에서 거리 없는 DB 물품을 유지한다', async () => {
    setDatabaseItems([databaseItem])
    const user = userEvent.setup()
    render(<App />)
    const list = await screen.findByRole('region', { name: '물품 목록' })
    const distance = screen.getByLabelText('거리')

    await waitFor(() =>
      expect(within(list).getByRole('link', { name: /DB 공구/ })).toBeVisible(),
    )
    for (const option of ['1', '2', '3', '4', '5']) {
      await user.selectOptions(distance, option)
      expect(within(list).getByRole('link', { name: /DB 공구/ })).toBeVisible()
    }

    await user.selectOptions(distance, '1')
    expect(within(list).getByRole('link', { name: /전동드릴/ })).toBeVisible()
    expect(within(list).queryByRole('link', { name: /스팀 청소기/ })).toBeNull()
    expect(
      within(list).getByRole('link', { name: /DB 공구/ }),
    ).not.toHaveTextContent(/km|m$/)
  })

  it('활성 대여 RPC가 반환한 물품을 대여중으로 표시한다', async () => {
    supabaseClientMock.rpc.mockResolvedValue({
      data: [databaseItem.id],
      error: null,
    })
    setDatabaseItems([databaseItem])
    render(<App />)

    const itemList = await screen.findByRole('region', { name: '물품 목록' })
    const rentedItem = within(itemList).getByRole('link', { name: /DB 공구/ })
    expect(rentedItem).toHaveTextContent('대여중')
    expect(supabaseClientMock.rpc).toHaveBeenCalledWith(
      'lab_active_rented_items',
    )
  })

  it('로그인한 사용자의 물품을 홈 검색 결과와 추천 목록에서 제외한다', async () => {
    const itemsWithOwner = fixtureItems.map((item, index) =>
      index === 0 ? { ...item, owner_id: 'USER-001' } : item,
    )
    installItemsFetch(itemsWithOwner)
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: testSession },
      error: null,
    })

    render(<App />)

    const recommendations = await screen.findByRole('region', {
      name: '추천 물품',
    })
    const itemList = screen.getByRole('region', { name: '물품 목록' })
    expect(
      within(recommendations).queryByRole('link', { name: /전동드릴/ }),
    ).not.toBeInTheDocument()
    expect(
      within(itemList).queryByRole('link', { name: /전동드릴/ }),
    ).not.toBeInTheDocument()
    expect(within(itemList).getByText('총 2개')).toBeVisible()
  })

  it('비로그인 사용자에게는 등록자 본인의 물품도 표시한다', async () => {
    const itemsWithOwner = fixtureItems.map((item, index) =>
      index === 0 ? { ...item, owner_id: 'USER-001' } : item,
    )
    installItemsFetch(itemsWithOwner)
    supabaseClientMock.auth.getSession.mockResolvedValue({
      data: { session: null },
      error: null,
    })

    render(<App />)

    const recommendations = await screen.findByRole('region', {
      name: '추천 물품',
    })
    const itemList = screen.getByRole('region', { name: '물품 목록' })
    expect(
      within(recommendations).getByRole('link', { name: /전동드릴/ }),
    ).toBeVisible()
    expect(
      within(itemList).getByRole('link', { name: /전동드릴/ }),
    ).toBeVisible()
    expect(within(itemList).getByText('총 3개')).toBeVisible()
  })

  it('[CI-DIST-002] URL 검색·카테고리·거리 조건을 읽고 canonical query로 동기화한다', async () => {
    const params = new URLSearchParams({
      q: '드릴',
      category: '공구',
      distance: '2',
    })
    window.history.replaceState({}, '', `/?${params.toString()}`)
    const replaceState = vi.spyOn(window.history, 'replaceState')
    const user = userEvent.setup()
    render(<App />)

    const list = await screen.findByRole('region', { name: '물품 목록' })
    const search = screen.getByRole('searchbox', { name: '찾는 물건 이름' })
    await waitFor(() => {
      expect(search).toHaveValue('드릴')
      expect(screen.getByRole('button', { name: '공구' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      expect(screen.getByLabelText('거리')).toHaveValue('2')
      expect(window.location.search).toContain('keyword=%EB%93%9C%EB%A6%B4')
      expect(window.location.search).toContain('category_id=TOOL')
    })
    expect(within(list).getByRole('link', { name: /전동드릴/ })).toBeVisible()

    await user.click(screen.getByRole('button', { name: '초기화' }))
    await waitFor(() => {
      expect(search).toHaveValue('')
      expect(window.location.search).toContain('distance=5')
      expect(window.location.search).not.toContain('category_id')
      expect(window.location.search).not.toContain('keyword')
    })
    expect(replaceState).toHaveBeenCalled()
  })
})
