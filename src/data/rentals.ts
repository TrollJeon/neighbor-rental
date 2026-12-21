import type { ItemRecord, RentalPeriod } from '../types/item'
import { loadActiveRentedItemIds } from './items'
import { getRentalDays } from '../utils/rentalDays'

export type RentalRecord = {
  id: string
  item_id: string
  renter_id: string
  owner_id: string
  item_name: string
  image_url: string
  start_date: string
  end_date: string
  rental_days: number
  daily_price: number
  total_price: number
  status: string
  approved_at: string
  created_at: string
}

export type RentalReview = {
  rental_id: string
  author_id: string
  target_id: string
  rating: number
  body: string
  created_at: string
}

export type ReviewRental = {
  id: string
  item_id: string
  renter_id: string
  owner_id: string
  status: string
  item_name: string
}

type ApprovedRentalInput = {
  item: ItemRecord
  renterId: string
  rentalPeriod: RentalPeriod
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readTotalPrice(value: unknown): number | null {
  if (
    typeof value !== 'number' &&
    (typeof value !== 'string' || !/^\d+$/.test(value))
  ) {
    return null
  }

  const totalPrice = Number(value)
  return Number.isSafeInteger(totalPrice) && totalPrice >= 0
    ? totalPrice
    : null
}

function isTimestamp(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    Number.isFinite(Date.parse(value))
  )
}

type RentalItemDetails = {
  id: string
  owner_id: string
  item_name: string
  image_url: string
}

async function loadRentalItemDetails(
  itemIds: string[],
): Promise<Map<string, RentalItemDetails>> {
  const { supabaseClient } = await import('../lib/supabseClient')
  const { data, error } = await supabaseClient
    .from('lab_items')
    .select('id,owner_id,item_name,image_url')
    .in('id', itemIds)

  if (error) throw error
  if (!Array.isArray(data)) {
    throw new Error('대여 물품 정보를 불러오지 못했습니다.')
  }

  const items = new Map<string, RentalItemDetails>()
  data.forEach((value, index) => {
    if (
      !isRecord(value) ||
      typeof value.id !== 'string' ||
      typeof value.owner_id !== 'string' ||
      typeof value.item_name !== 'string' ||
      typeof value.image_url !== 'string'
    ) {
      throw new Error(`lab_items의 ${index + 1}번째 대여 물품 정보가 올바르지 않습니다.`)
    }
    items.set(value.id.toLowerCase(), {
      id: value.id,
      owner_id: value.owner_id,
      item_name: value.item_name,
      image_url: value.image_url,
    })
  })

  return items
}

function parseRentalRecord(
  value: unknown,
  index: number,
  item: RentalItemDetails,
): RentalRecord {
  if (!isRecord(value)) {
    throw new Error(`lab_rentals의 ${index + 1}번째 대여 데이터가 올바르지 않습니다.`)
  }

  const calculatedDays =
    typeof value.start_date === 'string' && typeof value.end_date === 'string'
      ? getRentalDays(value.start_date, value.end_date)
      : null
  const rentalDays = calculatedDays
  const totalPrice = readTotalPrice(value.total_price)
  const dailyPrice = value.daily_price

  if (
    typeof value.id !== 'string' ||
    value.id.length === 0 ||
    typeof value.item_id !== 'string' ||
    value.item_id.length === 0 ||
    typeof value.renter_id !== 'string' ||
    value.renter_id.length === 0 ||
    typeof value.status !== 'string' ||
    value.status.length === 0 ||
    typeof value.start_date !== 'string' ||
    typeof value.end_date !== 'string' ||
    rentalDays === null ||
    calculatedDays !== rentalDays ||
    typeof dailyPrice !== 'number' ||
    !Number.isSafeInteger(dailyPrice) ||
    dailyPrice < 0 ||
    dailyPrice > 2_147_483_647 ||
    totalPrice === null ||
    totalPrice !== dailyPrice * rentalDays ||
    !isTimestamp(value.approved_at) ||
    !isTimestamp(value.created_at)
  ) {
    throw new Error(`lab_rentals의 ${index + 1}번째 대여 데이터가 올바르지 않습니다.`)
  }

  return {
    id: value.id,
    item_id: value.item_id,
    renter_id: value.renter_id,
    owner_id: item.owner_id,
    item_name: item.item_name,
    image_url: item.image_url,
    start_date: value.start_date,
    end_date: value.end_date,
    rental_days: rentalDays,
    daily_price: dailyPrice,
    total_price: totalPrice,
    status: value.status,
    approved_at: value.approved_at,
    created_at: value.created_at,
  }
}

export async function createApprovedRental({
  item,
  renterId,
  rentalPeriod,
}: ApprovedRentalInput): Promise<void> {
  const rentalDays = getRentalDays(
    rentalPeriod.startDate,
    rentalPeriod.endDate,
  )
  if (rentalDays === null) {
    throw new Error('대여 기간은 1일부터 30일까지로 설정해 주세요.')
  }

  if (
    !Number.isSafeInteger(item.daily_price) ||
    item.daily_price < 0 ||
    item.daily_price > 2_147_483_647
  ) {
    throw new Error('물품 대여료 정보가 올바르지 않습니다.')
  }

  const totalPrice = item.daily_price * rentalDays
  if (!Number.isSafeInteger(totalPrice)) {
    throw new Error('총 대여료를 계산할 수 없습니다.')
  }
  if (!item.owner_id) {
    throw new Error(
      '체험용 샘플 물품은 대여 신청할 수 없습니다. 실제 등록된 물품을 선택해 주세요.',
    )
  }
  if (item.owner_id === renterId) {
    throw new Error('본인이 등록한 물품은 대여 신청할 수 없습니다.')
  }
  const activeRentedItemIds = await loadActiveRentedItemIds()
  if (activeRentedItemIds.has(item.item_id.toLowerCase())) {
    throw new Error('현재 다른 사용자가 대여 중인 물품입니다.')
  }

  const { supabaseClient } = await import('../lib/supabseClient')
  const { error } = await supabaseClient.from('lab_rentals').insert({
    item_id: item.item_id,
    renter_id: renterId,
    start_date: rentalPeriod.startDate,
    end_date: rentalPeriod.endDate,
    daily_price: item.daily_price,
    total_price: totalPrice,
    status: 'APPROVED',
    approved_at: new Date().toISOString(),
  })

  if (error) throw error
}

export async function loadRentals(
  renterId: string,
  signal?: AbortSignal,
): Promise<RentalRecord[]> {
  const { supabaseClient } = await import('../lib/supabseClient')
  const query = supabaseClient
    .from('lab_rentals')
    .select(
      'id,item_id,renter_id,start_date,end_date,daily_price,total_price,status,approved_at,created_at',
    )
    .eq('renter_id', renterId)
    .order('created_at', { ascending: false })
  const { data, error } = await (
    signal ? query.abortSignal(signal) : query
  )

  if (error) throw error
  if (!Array.isArray(data)) {
    throw new Error('대여 목록 데이터 형식이 올바르지 않습니다.')
  }

  if (data.length === 0) return []

  const itemIds = data.map((rental) => {
    if (!isRecord(rental) || typeof rental.item_id !== 'string') {
      throw new Error('lab_rentals 물품 ID 데이터 형식이 올바르지 않습니다.')
    }
    return rental.item_id
  })
  const items = await loadRentalItemDetails(itemIds)

  return data.map((rental, index) => {
    if (!isRecord(rental) || typeof rental.item_id !== 'string') {
      throw new Error('lab_rentals 물품 ID 데이터 형식이 올바르지 않습니다.')
    }
    const item = items.get(rental.item_id.toLowerCase())
    if (!item) {
      throw new Error(`lab_items에서 ${rental.item_id} 물품을 찾을 수 없습니다.`)
    }
    return parseRentalRecord(rental, index, item)
  })
}

export async function returnRental(
  rentalId: string,
  renterId: string,
): Promise<void> {
  const { supabaseClient } = await import('../lib/supabseClient')
  const { error } = await supabaseClient
    .from('lab_rentals')
    .update({
      status: 'RETURNED',
      returned_at: new Date().toISOString(),
    })
    .eq('id', rentalId)
    .eq('renter_id', renterId)

  if (error) throw error
}

function parseRentalReview(value: unknown): RentalReview {
  if (
    !isRecord(value) ||
    typeof value.rental_id !== 'string' ||
    typeof value.author_id !== 'string' ||
    typeof value.target_id !== 'string' ||
    typeof value.rating !== 'number' ||
    !Number.isInteger(value.rating) ||
    value.rating < 1 ||
    value.rating > 5 ||
    typeof value.body !== 'string' ||
    !isTimestamp(value.created_at)
  ) {
    throw new Error('리뷰 데이터 형식이 올바르지 않습니다.')
  }

  return {
    rental_id: value.rental_id,
    author_id: value.author_id,
    target_id: value.target_id,
    rating: value.rating,
    body: value.body,
    created_at: value.created_at,
  }
}

export async function loadRentalReviews(
  rentalIds: string[],
  authorId: string,
): Promise<RentalReview[]> {
  if (rentalIds.length === 0) return []

  const { supabaseClient } = await import('../lib/supabseClient')
  const { data, error } = await supabaseClient
    .from('lab_reviews')
    .select('rental_id,author_id,target_id,rating,body,created_at')
    .eq('author_id', authorId)
    .in('rental_id', rentalIds)

  if (error) throw error
  if (!Array.isArray(data)) {
    throw new Error('리뷰 목록 데이터 형식이 올바르지 않습니다.')
  }

  return data.map(parseRentalReview)
}

export async function loadReviewRental(
  rentalId: string,
): Promise<ReviewRental | null> {
  const { supabaseClient } = await import('../lib/supabseClient')
  const { data, error } = await supabaseClient
    .from('lab_rentals')
    .select('id,item_id,renter_id,status')
    .eq('id', rentalId)
    .maybeSingle()

  if (error) throw error
  if (data === null) return null
  if (
    !isRecord(data) ||
    typeof data.id !== 'string' ||
    typeof data.item_id !== 'string' ||
    typeof data.renter_id !== 'string' ||
    typeof data.status !== 'string'
  ) {
    throw new Error('대여 정보 형식이 올바르지 않습니다.')
  }

  const items = await loadRentalItemDetails([data.item_id])
  const item = items.get(data.item_id.toLowerCase())
  if (!item) {
    throw new Error(`lab_items에서 ${data.item_id} 물품을 찾을 수 없습니다.`)
  }

  return {
    id: data.id,
    item_id: data.item_id,
    renter_id: data.renter_id,
    owner_id: item.owner_id,
    status: data.status,
    item_name: item.item_name,
  }
}

export async function loadRentalReview(
  rentalId: string,
  authorId: string,
): Promise<RentalReview | null> {
  const { supabaseClient } = await import('../lib/supabseClient')
  const { data, error } = await supabaseClient
    .from('lab_reviews')
    .select('rental_id,author_id,target_id,rating,body,created_at')
    .eq('rental_id', rentalId)
    .eq('author_id', authorId)
    .maybeSingle()

  if (error) throw error
  if (data === null) return null
  return parseRentalReview(data)
}
