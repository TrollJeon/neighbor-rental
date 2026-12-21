import { useState } from 'react'
import {
  conditionClassNames,
  rentalStatusLabels,
  type ItemRecord,
  type RentalPeriod,
  type RentalStatus,
} from '../types/item'
import { formatPrice } from '../data/items'
import {
  addDaysToDate,
  getLocalDateString,
  getRentalDays,
} from '../utils/rentalDays'

type ItemCoreInformationProps = {
  item: ItemRecord
  currentUserId?: string | null
  rentalStatus: RentalStatus
  isWishlisted: boolean
  rentalPeriod?: RentalPeriod
  storageLimited: boolean
  onAddToWishlist: (period: RentalPeriod) => void
  onSaveRentalPeriod: (period: RentalPeriod | null) => void
  onRemoveFromWishlist: () => void
}

function ItemCoreInformation({
  item,
  currentUserId = null,
  rentalStatus,
  isWishlisted,
  rentalPeriod: savedRentalPeriod,
  storageLimited,
  onAddToWishlist,
  onSaveRentalPeriod,
  onRemoveFromWishlist,
}: ItemCoreInformationProps) {
  const isOwner = Boolean(
    currentUserId &&
      item.owner_id?.toLowerCase() === currentUserId.toLowerCase(),
  )
  const [rentalPeriod, setRentalPeriod] = useState<RentalPeriod>(() => {
    if (savedRentalPeriod) return savedRentalPeriod
    const today = getLocalDateString()
    return { startDate: today, endDate: today }
  })
  const today = getLocalDateString()
  const rentalDays = getRentalDays(
    rentalPeriod.startDate,
    rentalPeriod.endDate,
  )
  const hasValidPeriod =
    rentalDays !== null && rentalPeriod.startDate >= today
  const expectedAmount = hasValidPeriod
    ? item.daily_price * rentalDays
    : null
  const maxEndDate = rentalPeriod.startDate
    ? addDaysToDate(rentalPeriod.startDate, 29)
    : undefined

  const updateRentalPeriod = (nextPeriod: RentalPeriod) => {
    setRentalPeriod(nextPeriod)
    if (isWishlisted) {
      const nextDays = getRentalDays(nextPeriod.startDate, nextPeriod.endDate)
      onSaveRentalPeriod(
        nextDays !== null && nextPeriod.startDate >= today ? nextPeriod : null,
      )
    }
  }

  const handleStartDateChange = (startDate: string) => {
    let endDate = rentalPeriod.endDate
    if (startDate && (!endDate || endDate < startDate)) {
      endDate = startDate
    } else if (
      startDate &&
      getRentalDays(startDate, endDate) === null &&
      endDate > addDaysToDate(startDate, 29)
    ) {
      endDate = addDaysToDate(startDate, 29)
    }

    updateRentalPeriod({ startDate, endDate })
  }

  return (
    <section className="item-detail-information" aria-label="물품 핵심 정보">
      <div className="item-detail-badges">
        <span
          className={`condition-badge condition-${conditionClassNames[item.condition]}`}
        >
          {item.condition}
        </span>
        <span className={`rental-status-badge rental-status-${rentalStatus}`}>
          {rentalStatusLabels[rentalStatus]}
        </span>
      </div>
      {isOwner && (
        <p className="item-owner-notice" role="status">
          내가 등록한 물품입니다.
        </p>
      )}

      <section className="item-detail-copy" aria-labelledby="item-description-heading">
        <h2 id="item-description-heading">물품 설명</h2>
        <p className="item-detail-description">{item.description}</p>
      </section>
      {item.usage_precautions && (
        <section
          className="item-detail-precautions"
          aria-labelledby="item-precautions-heading"
        >
          <h2 id="item-precautions-heading">사용 시 주의사항</h2>
          <p>{item.usage_precautions}</p>
        </section>
      )}

      <div className="item-detail-daily-price">
        <span>일일 대여료</span>
        <strong>{formatPrice(item.daily_price)}</strong>
      </div>
      <p className="item-detail-id">물품 ID: {item.itemid}</p>

      <div className="rental-calculator">
        <h2>이용 기간 및 예상 금액</h2>
        <label htmlFor="rental-start-date">대여 시작일</label>
        <input
          id="rental-start-date"
          type="date"
          min={today}
          value={rentalPeriod.startDate}
          aria-invalid={!hasValidPeriod}
          aria-describedby="rental-period-help rental-period-error"
          onChange={(event) => handleStartDateChange(event.target.value)}
        />
        <label htmlFor="rental-end-date">대여 종료일</label>
        <input
          id="rental-end-date"
          type="date"
          min={rentalPeriod.startDate || today}
          max={maxEndDate}
          value={rentalPeriod.endDate}
          aria-invalid={!hasValidPeriod}
          aria-describedby="rental-period-help rental-period-error"
          onChange={(event) =>
            updateRentalPeriod({
              ...rentalPeriod,
              endDate: event.target.value,
            })
          }
        />
        <p className="rental-days-help" id="rental-period-help">
          시작일과 종료일을 포함하여 1~30일을 선택해 주세요.
        </p>
        <p
          className="rental-days-error"
          id="rental-period-error"
          role="alert"
          hidden={hasValidPeriod}
        >
          INVALID_RENTAL_PERIOD: 오늘 이후의 날짜로 1~30일을 선택해 주세요.
        </p>

        {expectedAmount !== null && rentalDays !== null && (
          <div className="estimated-amount" aria-live="polite">
            <span>예상 금액 ({rentalDays}일)</span>
            <strong>{formatPrice(expectedAmount)}</strong>
            <p>예상 요금은 참고 금액이며 실제 결제가 진행되지 않습니다.</p>
          </div>
        )}
      </div>

      {!isOwner && (
        <div className="item-detail-actions">
          <button
            className={`wishlist-add-button${isWishlisted ? ' is-added' : ''}`}
            type="button"
            disabled={!isWishlisted && !hasValidPeriod}
            onClick={() =>
              isWishlisted
                ? onRemoveFromWishlist()
                : hasValidPeriod && onAddToWishlist(rentalPeriod)
            }
          >
            {isWishlisted ? '희망 목록에서 제거' : '희망 목록 추가'}
          </button>
          {storageLimited && (
            <p className="storage-warning" role="status">
              저장소 제한으로 새로고침 시 유지되지 않습니다
            </p>
          )}
        </div>
      )}
    </section>
  )
}

export default ItemCoreInformation
