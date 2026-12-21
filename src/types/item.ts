export const itemCategories = [
  { id: 'ALL', label: '전체' },
  { id: 'TOOL', label: '공구' },
  { id: 'CAMPING', label: '캠핑' },
  { id: 'APPLIANCE', label: '전자기기' },
  { id: 'HOME', label: '생활용품' },
  { id: 'ETC', label: '기타' },
] as const

export const distanceOptions = ['1', '2', '3', '4', '5'] as const

export const categoryLabels = {
  TOOL: '공구',
  CAMPING: '캠핑',
  APPLIANCE: '전자기기',
  HOME: '생활용품',
  ETC: '기타',
} as const

export const itemConditions = ['새 상품 수준', '양호', '사용감 있음'] as const
export const conditionClassNames = {
  '새 상품 수준': 'pristine',
  '양호': 'good',
  '사용감 있음': 'worn',
} as const
export const rentalStatusLabels = {
  available: '대여 가능',
  rented: '대여중',
} as const

export type CategoryId = keyof typeof categoryLabels
export type CategoryFilter = (typeof itemCategories)[number]['id']
export type DistanceFilter = (typeof distanceOptions)[number]
export type ItemCondition = (typeof itemConditions)[number]
export type RentalStatus = keyof typeof rentalStatusLabels
export type RentalPeriod = {
  startDate: string
  endDate: string
}

export type ItemRecord = {
  itemid: string
  item_id: string
  owner_id?: string
  is_rented?: boolean
  item_name: string
  category_id: CategoryId
  description: string
  usage_precautions: string
  condition: ItemCondition
  daily_price: number
  image_url: string
}

export type BrowsableItem = ItemRecord & {
  distanceKm?: number
}

export type ItemCollection = {
  items: ItemRecord[]
}

export type LoadStatus = 'loading' | 'success' | 'error'
