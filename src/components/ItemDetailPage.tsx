import { Link, useLocation, useParams } from 'react-router-dom'
import {
  categoryLabels,
  type ItemRecord,
  type LoadStatus,
  type RentalPeriod,
} from '../types/item'
import { rentalStatusTestData } from '../data/itemTestData'
import DataStateNotice from './DataStateNotice'
import ItemCoreInformation from './ItemCoreInformation'
import ItemImage from './ItemImage'

type ItemDetailPageProps = {
  status: LoadStatus
  items: ItemRecord[]
  onRetry: () => void
  wishlistIds: string[]
  storageLimited: boolean
  rentalPeriods: Record<string, RentalPeriod>
  onAddToWishlist: (itemId: string, rentalPeriod: RentalPeriod) => void
  onSaveRentalPeriod: (
    itemId: string,
    rentalPeriod: RentalPeriod | null,
  ) => void
  onRemoveFromWishlist: (itemId: string) => void
}

type ItemDetailLocationState = {
  returnTo?: unknown
}

function ItemDetailPage({
  status,
  items,
  onRetry,
  wishlistIds,
  storageLimited,
  rentalPeriods,
  onAddToWishlist,
  onSaveRentalPeriod,
  onRemoveFromWishlist,
}: ItemDetailPageProps) {
  const { itemId } = useParams()
  const location = useLocation()
  const item = items.find(
    (record) => record.itemid === itemId?.toLowerCase(),
  )
  const locationState = location.state as ItemDetailLocationState | null
  const storedReturnTo = locationState?.returnTo
  const returnTo =
    typeof storedReturnTo === 'string' &&
    storedReturnTo.startsWith('/') &&
    !storedReturnTo.startsWith('//')
      ? storedReturnTo
      : '/#items'

  if (status !== 'success') {
    return (
      <main className="item-detail-page">
        <section className="item-detail-content">
          <div className="item-detail-topbar">
            <Link className="item-detail-back-link" to={returnTo}>
              ← 목록으로 돌아가기
            </Link>
            <p className="mvp-notice">
              체험용 MVP입니다. 실제 예약·결제·거래는 지원하지 않습니다.
            </p>
          </div>
          <DataStateNotice status={status} onRetry={onRetry} />
        </section>
      </main>
    )
  }

  if (!item) {
    return (
      <main className="item-detail-page">
        <section className="item-detail-content">
          <div className="item-detail-topbar">
            <Link className="item-detail-back-link" to={returnTo}>
              ← 목록으로 돌아가기
            </Link>
            <p className="mvp-notice">
              체험용 MVP입니다. 실제 예약·결제·거래는 지원하지 않습니다.
            </p>
          </div>
          <div className="item-not-found" role="status">
            <p className="section-eyebrow">ITEM_NOT_FOUND</p>
            <h1>물품을 찾을 수 없습니다.</h1>
            <p>주소를 확인하거나 물품 목록에서 다시 선택해 주세요.</p>
            <Link className="hero-button" to={returnTo}>
              목록으로 이동
            </Link>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="item-detail-page">
      <section className="item-detail-content">
        <div className="item-detail-topbar">
          <Link className="item-detail-back-link" to={returnTo}>
            ← 목록으로 돌아가기
          </Link>
          <p className="mvp-notice">
            체험용 MVP입니다. 실제 예약·결제·거래는 지원하지 않습니다.
          </p>
        </div>

        <header className="item-detail-heading">
          <span className="detail-category-badge">
            {categoryLabels[item.category_id]}
          </span>
          <h1>{item.item_name}</h1>
        </header>

        <div className="item-detail-layout" key={item.itemid}>
          <ItemImage
            className="item-detail-image"
            src={item.image_url}
            alt={`${item.item_name} 대표 이미지`}
          />
          <ItemCoreInformation
            item={item}
            rentalStatus={
              rentalStatusTestData[item.itemid] ?? 'available'
            }
            isWishlisted={wishlistIds.includes(item.itemid)}
            rentalPeriod={rentalPeriods[item.itemid]}
            storageLimited={storageLimited}
            onAddToWishlist={(period) =>
              onAddToWishlist(item.itemid, period)
            }
            onSaveRentalPeriod={(period) =>
              onSaveRentalPeriod(item.itemid, period)
            }
            onRemoveFromWishlist={() => onRemoveFromWishlist(item.itemid)}
          />
        </div>
      </section>
    </main>
  )
}

export default ItemDetailPage
