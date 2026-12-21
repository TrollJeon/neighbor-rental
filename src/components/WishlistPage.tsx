import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type {
  ItemRecord,
  LoadStatus,
  RentalPeriod,
} from '../types/item'
import { useAuth } from '../hooks/useAuth'
import { createApprovedRental } from '../data/rentals'
import { getAuthErrorMessage } from '../utils/authErrors'
import { getRentalDays } from '../utils/rentalDays'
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
  const navigate = useNavigate()
  const { session, isLoading: authLoading } = useAuth()
  const [processingItemId, setProcessingItemId] = useState<string | null>(null)
  const processingItemRef = useRef<string | null>(null)
  const [loginRequiredItemId, setLoginRequiredItemId] = useState<string | null>(
    null,
  )
  const [requestError, setRequestError] = useState<{
    itemId: string
    message: string
  } | null>(null)
  const savedItems = items.filter(
    (item) =>
      wishlistIds.includes(item.itemid) &&
      (!session ||
        item.owner_id?.toLowerCase() !== session.user.id.toLowerCase()),
  )

  const requestRental = async (
    item: ItemRecord,
    rentalPeriod: RentalPeriod,
  ) => {
    if (processingItemRef.current !== null) return

    setLoginRequiredItemId(null)
    setRequestError(null)
    if (!session) {
      setLoginRequiredItemId(item.itemid)
      return
    }

    if (!item.owner_id) {
      setRequestError({
        itemId: item.itemid,
        message:
          '체험용 샘플 물품은 대여 신청할 수 없습니다. 실제 등록된 물품을 선택해 주세요.',
      })
      return
    }

    if (item.owner_id?.toLowerCase() === session.user.id.toLowerCase()) {
      setRequestError({
        itemId: item.itemid,
        message: '본인이 등록한 물품은 대여 신청할 수 없습니다.',
      })
      return
    }

    if (item.is_rented) {
      setRequestError({
        itemId: item.itemid,
        message: '현재 다른 사용자가 대여 중인 물품입니다.',
      })
      return
    }

    if (
      getRentalDays(rentalPeriod.startDate, rentalPeriod.endDate) === null
    ) {
      setRequestError({
        itemId: item.itemid,
        message:
          '대여 기간이 올바르지 않습니다. 1~30일 범위로 다시 설정해 주세요.',
      })
      return
    }

    processingItemRef.current = item.itemid
    setProcessingItemId(item.itemid)
    try {
      await createApprovedRental({
        item,
        renterId: session.user.id,
        rentalPeriod,
      })
      onRemoveFromWishlist(item.itemid)
      processingItemRef.current = null
      setProcessingItemId(null)
      navigate('/rentals', {
        state: { notice: '대여 신청이 자동 수락되었습니다.' },
      })
    } catch (error) {
      setRequestError({
        itemId: item.itemid,
        message:
          error instanceof Error &&
          error.message === '현재 다른 사용자가 대여 중인 물품입니다.'
            ? error.message
            : `대여 신청에 실패했습니다. ${getAuthErrorMessage(error)}`,
      })
    } finally {
      if (processingItemRef.current === item.itemid) {
        processingItemRef.current = null
        setProcessingItemId(null)
      }
    }
  }

  return (
    <main className="wishlist-page">
      <section className="wishlist-content" aria-labelledby="wishlist-heading">
        <div className="wishlist-heading">
          <span className="section-eyebrow">관심 있는 물품</span>
          <h1 id="wishlist-heading">희망 목록</h1>
          <p>저장한 물품 {savedItems.length}개</p>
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
                isRented={Boolean(item.is_rented)}
                rentalPeriod={rentalPeriods[item.itemid]}
                authLoading={authLoading}
                isProcessing={processingItemId === item.itemid}
                loginRequired={loginRequiredItemId === item.itemid}
                errorMessage={
                  requestError?.itemId === item.itemid
                    ? requestError.message
                    : null
                }
                onRequestRental={(rentalPeriod) =>
                  void requestRental(item, rentalPeriod)
                }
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
