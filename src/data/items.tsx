import {
  categoryLabels,
  itemConditions,
  type CategoryId,
  type BrowsableItem,
  type ItemCondition,
  type ItemCollection,
  type ItemRecord,
} from '../types/item'

const itemFields = [
  'itemid',
  'item_id',
  'item_name',
  'category_id',
  'description',
  'usage_precautions',
  'condition',
  'daily_price',
  'image_url',
]

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export async function loadActiveRentedItemIds(): Promise<Set<string>> {
  const { supabaseClient } = await import('../lib/supabseClient')
  const { data, error } = await supabaseClient.rpc('lab_active_rented_items')
  if (error) throw error
  if (!Array.isArray(data)) {
    throw new Error('현재 대여 중인 물품 데이터 형식이 올바르지 않습니다.')
  }

  const itemIds = new Set<string>()
  data.forEach((value, index) => {
    const itemId =
      typeof value === 'string'
        ? value
        : isRecord(value)
          ? typeof value.item_id === 'string'
            ? value.item_id
            : typeof value.id === 'string'
              ? value.id
              : null
          : null
    if (!itemId || itemId.trim().length === 0) {
      throw new Error(
        `현재 대여 중인 물품 데이터의 ${index + 1}번째 ID가 올바르지 않습니다.`,
      )
    }
    itemIds.add(itemId.toLowerCase())
  })

  return itemIds
}

const isCategoryId = (value: unknown): value is CategoryId =>
  typeof value === 'string' &&
  Object.prototype.hasOwnProperty.call(categoryLabels, value)

const isItemCondition = (value: unknown): value is ItemCondition =>
  typeof value === 'string' && itemConditions.some((condition) => condition === value)

export function isItemRecord(value: unknown): value is ItemRecord {
  if (!isRecord(value)) return false

  const keys = Object.keys(value)
  return (
    (keys.length === itemFields.length ||
      (keys.length === itemFields.length + 1 && keys.includes('owner_id'))) &&
    itemFields.every((field) => keys.includes(field)) &&
    (!keys.includes('owner_id') ||
      (typeof value.owner_id === 'string' && value.owner_id.trim().length > 0)) &&
    typeof value.itemid === 'string' &&
    value.itemid.trim().length > 0 &&
    typeof value.item_id === 'string' &&
    value.item_id.trim().length > 0 &&
    value.itemid === value.item_id.toLowerCase() &&
    typeof value.item_name === 'string' &&
    value.item_name.trim().length > 0 &&
    isCategoryId(value.category_id) &&
    typeof value.description === 'string' &&
    value.description.trim().length > 0 &&
    typeof value.usage_precautions === 'string' &&
    value.usage_precautions.trim().length > 0 &&
    isItemCondition(value.condition) &&
    typeof value.daily_price === 'number' &&
    Number.isSafeInteger(value.daily_price) &&
    value.daily_price >= 0 &&
    Number.isSafeInteger(value.daily_price * 30) &&
    typeof value.image_url === 'string' &&
    value.image_url.trim().length > 0
  )
}

function isItemCollection(value: unknown): value is ItemCollection {
  return (
    isRecord(value) &&
    Object.keys(value).length === 1 &&
    Array.isArray(value.items) &&
    value.items.every(isItemRecord)
  )
}

export async function loadItems(signal?: AbortSignal): Promise<ItemRecord[]> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/items.json`, {
    signal,
  })

  if (!response.ok) {
    throw new Error(`물품 데이터 요청 실패 (${response.status})`)
  }

  const collection: unknown = await response.json()
  if (!isItemCollection(collection)) {
    throw new Error('물품 데이터 형식이 올바르지 않습니다.')
  }

  const items = collection.items
  const itemIds = new Set(items.map((item) => item.itemid))
  if (itemIds.size !== items.length) {
    throw new Error('물품 데이터에 중복된 itemid가 있습니다.')
  }

  const { supabaseClient } = await import('../lib/supabseClient')
  const query = supabaseClient
    .from('lab_items')
    .select(
      'id,owner_id,item_name,category,condition,daily_price,description,image_url,created_at',
    )
    .order('created_at', { ascending: false })
  const { data, error } = await (
    signal ? query.abortSignal(signal) : query
  )

  if (error) throw error
  if (!data) throw new Error('Supabase 물품 데이터가 비어 있습니다.')

  const databaseItems = data.map((row, index) => {
    if (
      !isRecord(row) ||
      typeof row.id !== 'string' ||
      row.id.trim().length === 0 ||
      typeof row.owner_id !== 'string' ||
      row.owner_id.trim().length === 0 ||
      typeof row.item_name !== 'string' ||
      row.item_name.trim().length === 0 ||
      !isCategoryId(row.category) ||
      typeof row.description !== 'string' ||
      typeof row.condition !== 'string' ||
      !isItemCondition(row.condition) ||
      typeof row.daily_price !== 'number' ||
      !Number.isInteger(row.daily_price) ||
      row.daily_price < 1 ||
      row.daily_price > 2147483647 ||
      typeof row.image_url !== 'string' ||
      row.image_url.trim().length === 0 ||
      typeof row.created_at !== 'string' ||
      !Number.isFinite(Date.parse(row.created_at))
    ) {
      throw new Error(`lab_items의 ${index + 1}번째 물품 데이터가 올바르지 않습니다.`)
    }

    return {
      itemid: row.id.toLowerCase(),
      item_id: row.id,
      owner_id: row.owner_id,
      item_name: row.item_name,
      category_id: row.category,
      description: row.description,
      usage_precautions: '',
      condition: row.condition,
      daily_price: row.daily_price,
      image_url: row.image_url,
    }
  })

  const databaseItemIds = new Set(
    databaseItems.map((item) => item.item_id.toLowerCase()),
  )
  const activeRentedItemIds = await loadActiveRentedItemIds()
  return [
    ...databaseItems,
    ...items.filter(
      (item) => !databaseItemIds.has(item.item_id.toLowerCase()),
    ),
  ].map((item) => ({
    ...item,
    is_rented: activeRentedItemIds.has(item.item_id.toLowerCase()),
  }))
}

export const formatPrice = (price: number) =>
  `${price.toLocaleString('ko-KR')}원`

const distanceTestData: Partial<Record<string, number>> = {
  'item-001': 0.35,
  'item-002': 2.5,
  'item-003': 1.6,
}

export function withDistanceTestData(items: ItemRecord[]): BrowsableItem[] {
  return items.map((item) => ({
    ...item,
    distanceKm: distanceTestData[item.itemid],
  }))
}

export const formatDistance = (distanceKm: number) =>
  distanceKm < 1
    ? `${Math.round(distanceKm * 1000)}m`
    : `${Number.isInteger(distanceKm) ? distanceKm : distanceKm.toFixed(1)}km`
