import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { ItemRecord, RentalPeriod } from '../types/item'
import { formatPrice } from '../data/items'
import {
  formatRentalPeriod,
  getLocalDateString,
  getRentalDays,
} from '../utils/rentalDays'
import ItemImage from './ItemImage'

type WishlistItemCardProps = {
  item: ItemRecord
  isRented: boolean
  rentalPeriod?: RentalPeriod
  authLoading: boolean
  isProcessing: boolean
  loginRequired: boolean
  errorMessage: string | null
  onRequestRental: (rentalPeriod: RentalPeriod) => void
  onRemove: () => void
}

function WishlistItemCard({
  item,
  isRented,
  rentalPeriod,
  authLoading,
  isProcessing,
  loginRequired,
  errorMessage,
  onRequestRental,
  onRemove,
}: WishlistItemCardProps) {
  const [today] = useState(getLocalDateString)
  const effectiveRentalPeriod = rentalPeriod ?? {
    startDate: today,
    endDate: today,
  }
  const rentalDays = getRentalDays(
    effectiveRentalPeriod.startDate,
    effectiveRentalPeriod.endDate,
  )
  const formattedPeriod =
    rentalDays === null
      ? null
      : formatRentalPeriod(
          effectiveRentalPeriod.startDate,
          effectiveRentalPeriod.endDate,
        )
  const rentalPrice =
    rentalDays === null
      ? '기간 확인 필요'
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
          <strong>
            {formattedPeriod ?? '기간 오류'}
            {rentalDays !== null && ` (${rentalDays}일)`}
          </strong>
        </div>
        <div>
          <span>예상 대여료</span>
          <strong>{rentalPrice}</strong>
        </div>
        {isRented && (
          <p className="wishlist-rented-notice" role="status">
            대여중 · 반납 후 다시 신청할 수 있습니다.
          </p>
        )}
        {rentalDays === null && (
          <p className="rental-days-error" role="alert">
            대여 기간이 올바르지 않습니다. 1~30일 범위로 다시 설정해 주세요.
          </p>
        )}
        {loginRequired && (
          <p className="rental-request-notice" role="alert">
            로그인 후 대여 신청할 수 있습니다.{' '}
            <Link to="/login" state={{ from: '/wishlist' }}>
              로그인하기
            </Link>
          </p>
        )}
        {errorMessage && (
          <p className="rental-request-error" role="alert">
            {errorMessage}
          </p>
        )}
        <button
          className="wishlist-rent-button"
          type="button"
          aria-label={`${item.item_name} 대여 신청`}
          disabled={
            authLoading || isProcessing || rentalDays === null || isRented
          }
          onClick={() => onRequestRental(effectiveRentalPeriod)}
        >
          {isRented
            ? '대여중'
            : authLoading
            ? '로그인 확인 중...'
            : isProcessing
              ? '신청 처리 중...'
              : '대여 신청'}
        </button>
        <button
          className="wishlist-remove-button"
          type="button"
          disabled={isProcessing}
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
