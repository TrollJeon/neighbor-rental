import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fixtureItems } from '../fixtures/items'

async function renderFreshWishlist() {
  vi.resetModules()
  const { useWishlist } = await import('../../src/hooks/useWishlist')
  return renderHook(() => useWishlist())
}

describe('희망 목록 저장소', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    window.localStorage.clear()
  })

  it('[CI-WISH-001][TC-DETAIL-008/009,TC-WISH-007/009/010] 추가·중복 방지·없는 ID 거부를 처리한다', async () => {
    const { result } = await renderFreshWishlist()
    const period = { startDate: '2026-12-18', endDate: '2026-12-18' }

    act(() => {
      result.current.addWishlistItem('item-001', fixtureItems, period)
      result.current.addWishlistItem('item-001', fixtureItems, period)
      result.current.addWishlistItem('item-999', fixtureItems, period)
    })

    expect(result.current.wishlistIds).toEqual(['item-001'])
    expect(window.localStorage.getItem('gakkai_wishlist:guest')).toBe(
      '["item-001"]',
    )
  })

  it('[CI-WISH-002][TC-WISH-005/012/013] 정상 복원·손상 복구·중복 ID 정규화를 수행한다', async () => {
    window.localStorage.setItem(
      'gakkai_wishlist:guest',
      '["ITEM-001","item-001","item-002"]',
    )
    const first = await renderFreshWishlist()
    expect(first.result.current.wishlistIds).toEqual(['item-001', 'item-002'])
    expect(window.localStorage.getItem('gakkai_wishlist:guest')).toBe(
      '["item-001","item-002"]',
    )
    first.unmount()

    window.localStorage.setItem('gakkai_wishlist:guest', '{broken json')
    const second = await renderFreshWishlist()
    expect(second.result.current.wishlistIds).toEqual([])
    expect(window.localStorage.getItem('gakkai_wishlist:guest')).toBe('[]')
  })

  it('[CI-WISH-003][TC-WISH-006] localStorage 차단 시 메모리 상태와 제한 표시를 유지한다', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage is blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage is blocked')
    })
    const { result } = await renderFreshWishlist()
    const period = { startDate: '2026-12-18', endDate: '2026-12-18' }

    expect(result.current.storageLimited).toBe(true)
    act(() => {
      result.current.addWishlistItem('item-001', fixtureItems, period)
    })
    expect(result.current.wishlistIds).toEqual(['item-001'])
    expect(result.current.storageLimited).toBe(true)
  })

  it('로그인 계정별 희망 목록을 분리한다', async () => {
    vi.resetModules()
    const { useWishlist } = await import('../../src/hooks/useWishlist')
    const first = renderHook(
      ({ userId }: { userId: string }) => useWishlist(userId),
      { initialProps: { userId: 'a-user' } },
    )
    const period = { startDate: '2026-12-18', endDate: '2026-12-18' }

    act(() => {
      first.result.current.addWishlistItem('item-001', fixtureItems, period)
    })
    expect(first.result.current.wishlistIds).toEqual(['item-001'])
    expect(window.localStorage.getItem('gakkai_wishlist:a-user')).toBe(
      '["item-001"]',
    )

    const second = renderHook(() => useWishlist('b-user'))
    expect(second.result.current.wishlistIds).toEqual([])

    act(() => {
      second.result.current.addWishlistItem(
        'item-002',
        fixtureItems,
        period,
      )
    })
    expect(first.result.current.wishlistIds).toEqual(['item-001'])
    expect(second.result.current.wishlistIds).toEqual(['item-002'])
    expect(window.localStorage.getItem('gakkai_wishlist:b-user')).toBe(
      '["item-002"]',
    )
  })
})
