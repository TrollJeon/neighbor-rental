import { Link } from 'react-router-dom'
import type {
  ItemRecord,
  LoadStatus,
  RentalPeriod,
} from '../types/item'
import DataStateNotice from './DataStateNotice'
import WishlistItemCard from './WishlistItemCard'

type WishlistPageProps = {
  status: LoadStatus
  items: ItemRecord[]
  wishlistIds: string[]
  rentalPeriods: Record<string, RentalPeriod>
  storageLimited: boolean
  onRemoveFromWishlist: (itemId: string) => void
  onRetry: () => void
}

function WishlistPage({
  status,
  items,
  wishlistIds,
  rentalPeriods,
  storageLimited,
  onRemoveFromWishlist,
  onRetry,
}: WishlistPageProps) {
  const savedItems = items.filter((item) => wishlistIds.includes(item.itemid))

  return (
    <main className="wishlist-page">
      <section className="wishlist-content" aria-labelledby="wishlist-heading">
        <div className="wishlist-heading">
          <span className="section-eyebrow">관심 있는 물품</span>
          <h1 id="wishlist-heading">희망 목록</h1>
          <p>저장한 물품 {wishlistIds.length}개</p>
        </div>

        {storageLimited && (
          <p className="storage-warning" role="status">
            저장소 제한으로 새로고침 시 유지되지 않습니다
          </p>
        )}

        {status !== 'success' ? (
          <DataStateNotice status={status} onRetry={onRetry} />
        ) : savedItems.length > 0 ? (
          <div className="wishlist-grid">
            {savedItems.map((item) => (
              <WishlistItemCard
                item={item}
                key={item.itemid}
                rentalPeriod={rentalPeriods[item.itemid]}
                onRemove={() => onRemoveFromWishlist(item.itemid)}
              />
            ))}
          </div>
        ) : (
          <div className="wishlist-empty">
            <p>아직 희망 목록에 담긴 물품이 없습니다.</p>
            <Link className="hero-button" to="/#items">
              물품 목록 둘러보기
            </Link>
          </div>
        )}
      </section>
    </main>
  )
}

export default WishlistPage
