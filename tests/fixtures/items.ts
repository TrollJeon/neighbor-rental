import type { ItemRecord } from '../../src/types/item'

export const fixtureItems: ItemRecord[] = [
  {
    itemid: 'item-001',
    item_id: 'ITEM-001',
    item_name: '전동드릴',
    category_id: 'TOOL',
    description: '가정용 전동드릴',
    usage_precautions: '비트를 확인한 뒤 사용해 주세요.',
    condition: '양호',
    daily_price: 5000,
    image_url: '/images/drill.jpg',
  },
  {
    itemid: 'item-002',
    item_id: 'ITEM-002',
    item_name: '캠핑 의자',
    category_id: 'CAMPING',
    description: '접이식 캠핑 의자',
    usage_precautions: '평평한 바닥에서 사용해 주세요.',
    condition: '양호',
    daily_price: 3000,
    image_url: '/images/chair.jpg',
  },
  {
    itemid: 'item-003',
    item_id: 'ITEM-003',
    item_name: '스팀 청소기',
    category_id: 'HOME',
    description: '가정용 스팀 청소기',
    usage_precautions: '사용 후 충분히 식혀 주세요.',
    condition: '사용감 있음',
    daily_price: 7000,
    image_url: '/images/cleaner.jpg',
  },
]
