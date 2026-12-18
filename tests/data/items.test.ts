import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemRecord } from '../../src/types/item'
import {
  createQueryMock,
  resetSupabaseMock,
  supabaseClientMock,
} from '../mocks/supabaseClient'

vi.mock('../../src/lib/supabseClient', async () => {
  const { supabaseClientMock: mock } = await import('../mocks/supabaseClient')
  return { supabaseClient: mock }
})

const staticCollection = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public', 'data', 'items.json'), 'utf8'),
) as { items: ItemRecord[] }

function mockFetch(items: ItemRecord[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items }),
    }),
  )
}

describe('물품 데이터', () => {
  beforeEach(() => {
    resetSupabaseMock()
    mockFetch(staticCollection.items)
  })

  it('[CI-DATA-001][TC-DATA-001] 정적 데이터의 필수 필드와 코드표를 검증한다', () => {
    const ids = staticCollection.items.map((item) => item.itemid)
    const validCategories = ['TOOL', 'CAMPING', 'APPLIANCE', 'HOME', 'ETC']
    const validConditions = ['새 상품 수준', '양호', '사용감 있음']

    expect(new Set(ids).size).toBe(staticCollection.items.length)
    for (const item of staticCollection.items) {
      expect(item).toEqual(
        expect.objectContaining({
          itemid: expect.any(String),
          item_id: expect.any(String),
          item_name: expect.any(String),
          category_id: expect.stringMatching(
            /^(TOOL|CAMPING|APPLIANCE|HOME|ETC)$/,
          ),
          description: expect.any(String),
          usage_precautions: expect.any(String),
          condition: expect.stringMatching(/^(새 상품 수준|양호|사용감 있음)$/),
          daily_price: expect.any(Number),
          image_url: expect.any(String),
        }),
      )
      expect(validCategories).toContain(item.category_id)
      expect(validConditions).toContain(item.condition)
      expect(Number.isSafeInteger(item.daily_price)).toBe(true)
    }
  })

  it('[CI-DATA-002][TC-DATA-002] 중복 물품 ID 데이터는 로드를 거부한다', async () => {
    const { loadItems } = await import('../../src/data/items')
    mockFetch([...staticCollection.items, staticCollection.items[0]])

    await expect(loadItems()).rejects.toThrow('중복된 itemid')
    expect(supabaseClientMock.from).not.toHaveBeenCalled()
  })

  it('[CI-DATA-003] 정적 데이터와 거리 필드 없는 DB 물품을 병합하고 DB 오류를 전달한다', async () => {
    const { loadItems } = await import('../../src/data/items')
    const databaseItem = {
      item_id: 'ITEM-004',
      item_name: 'DB 물품',
      category_id: 'ETC',
      description: '데이터베이스에서 조회한 물품',
      condition: '새 상품 수준',
      daily_price: 1200,
      image_url: 'https://storage.example/db-item.png',
    }
    supabaseClientMock.from.mockImplementation(() =>
      createQueryMock({ data: [databaseItem], error: null }),
    )

    const loadedItems = await loadItems()
    expect(loadedItems.map((item) => item.itemid)).toEqual([
      'item-004',
      'item-001',
      'item-002',
      'item-003',
    ])
    expect(loadedItems[0]).toMatchObject({
      itemid: 'item-004',
      item_id: 'ITEM-004',
      usage_precautions: '',
    })
    expect(loadedItems[0]).not.toHaveProperty('distanceKm')

    const databaseError = new Error('mock database error')
    supabaseClientMock.from.mockImplementation(() =>
      createQueryMock({ data: null, error: databaseError }),
    )
    await expect(loadItems()).rejects.toBe(databaseError)
  })
})
