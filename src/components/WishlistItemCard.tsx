import { Link } from 'react-router-dom'
import type { ItemRecord, RentalPeriod } from '../types/item'
import { formatPrice } from '../data/items'
import { formatRentalPeriod, getRentalDays } from '../utils/rentalDays'
import ItemImage from './ItemImage'

type WishlistItemCardProps = {
  item: ItemRecord
  rentalPeriod?: RentalPeriod
  onRemove: () => void
}

function WishlistItemCard({
  item,
  rentalPeriod,
  onRemove,
}: WishlistItemCardProps) {
  const rentalDays = rentalPeriod
    ? getRentalDays(rentalPeriod.startDate, rentalPeriod.endDate)
    : null
  const formattedPeriod = rentalPeriod
    ? formatRentalPeriod(rentalPeriod.startDate, rentalPeriod.endDate)
    : null
  const rentalPrice =
    rentalDays === null
      ? `${formatPrice(item.daily_price)} / 일`
      : formatPrice(item.daily_price * rentalDays)

  return (
    <article className="wishlist-card">
      <Link
        className="wishlist-card-link"
        to={`/items/${encodeURIComponent(item.itemid)}`}
        state={{ returnTo: '/wishlist' }}
      >
        <ItemImage
          className="wishlist-card-image"
          src={item.image_url}
          alt={`${item.item_name} 대표 이미지`}
        />
        <h2>{item.item_name}</h2>
      </Link>
      <div className="wishlist-rental-summary">
        <div>
          <span>대여 기간</span>
          <strong>{formattedPeriod ?? '기간 미설정'}</strong>
        </div>
        <div>
          <span>대여료</span>
          <strong>{rentalPrice}</strong>
        </div>
        <button
          className="wishlist-remove-button"
          type="button"
          onClick={onRemove}
          aria-label={`${item.item_name} 희망 목록에서 제거`}
        >
          희망 목록에서 제거
        </button>
      </div>
    </article>
  )
}

export default WishlistItemCard
