import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { formatPrice } from '../data/items'
import {
  loadRentalReviews,
  loadRentals,
  returnRental,
  type RentalRecord,
  type RentalReview,
} from '../data/rentals'
import { useAuth } from '../hooks/useAuth'
import ItemImage from './ItemImage'

function getRentalNotice(value: unknown): string | null {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('notice' in value) ||
    typeof value.notice !== 'string'
  ) {
    return null
  }

  return value.notice
}

function formatApprovedAt(value: string) {
  return new Date(value).toLocaleString('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function isReturnableStatus(status: string) {
  return status === 'APPROVED' || status === 'IN_USE'
}

function RentalCard({
  rental,
  renterId,
  review,
  isReturning,
  returnError,
  onReturn,
}: {
  rental: RentalRecord
  renterId: string
  review?: RentalReview
  isReturning: boolean
  returnError?: string
  onReturn: (rental: RentalRecord) => void
}) {
  const isReturned = rental.status === 'RETURNED'
  const isRenter = rental.renter_id === renterId

  return (
    <article className="rental-record-card">
      <Link
        className="rental-record-link"
        to={`/items/${encodeURIComponent(rental.item_id.toLowerCase())}`}
        state={{ returnTo: '/rentals' }}
      >
        <ItemImage
          className="rental-record-image"
          src={rental.image_url}
          alt={`${rental.item_name} 대표 이미지`}
        />
        <h2>{rental.item_name}</h2>
      </Link>
      <div className="rental-record-details">
        <span
          className={`rental-record-status${rental.status === 'APPROVED' || rental.status === 'IN_USE' ? ' is-approved' : ''}`}
        >
          {isReturned
            ? '반납 완료'
            : rental.status === 'APPROVED'
              ? '대여 수락'
              : rental.status === 'IN_USE'
                ? '대여 중'
                : rental.status}
        </span>
        <dl>
          <div>
            <dt>대여 기간</dt>
            <dd>
              <span className="rental-record-numeric">
                {rental.start_date} ~ {rental.end_date}
              </span>
              <span> ({rental.rental_days}일)</span>
            </dd>
          </div>
          <div>
            <dt>일일 요금</dt>
            <dd className="rental-record-price">
              {formatPrice(rental.daily_price)}
            </dd>
          </div>
          <div>
            <dt>총 예상 금액</dt>
            <dd className="rental-record-price">
              {formatPrice(rental.total_price)}
            </dd>
          </div>
          <div>
            <dt>자동 수락 일시</dt>
            <dd className="rental-record-numeric">
              {formatApprovedAt(rental.approved_at)}
            </dd>
          </div>
        </dl>
        {isRenter && isReturnableStatus(rental.status) && (
          <div className="rental-record-action">
            <button
              className="rental-primary-link"
              type="button"
              disabled={isReturning}
              onClick={() => onReturn(rental)}
            >
              {isReturning ? '반납 처리 중...' : '반납하기'}
            </button>
            {returnError && (
              <p className="rental-action-error" role="alert">
                {returnError}
              </p>
            )}
          </div>
        )}
        {isRenter && isReturned && (
          <div className="rental-record-action">
            {review ? (
              <span className="rental-review-complete" role="status">
                리뷰 작성 완료 · {review.rating}점
              </span>
            ) : (
              <Link
                className="rental-primary-link"
                to={`/rentals/${encodeURIComponent(rental.id)}/review`}
              >
                리뷰 작성
              </Link>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

function RentalsPage() {
  const { session, isLoading: authLoading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [rentalState, setRentalState] = useState<{
    renterId: string | null
    status: 'loading' | 'success' | 'error'
    rentals: RentalRecord[]
  }>({ renterId: null, status: 'loading', rentals: [] })
  const [reviews, setReviews] = useState<RentalReview[]>([])
  const [returningRentalIds, setReturningRentalIds] = useState<string[]>([])
  const [returnErrors, setReturnErrors] = useState<Record<string, string>>({})
  const [retryCount, setRetryCount] = useState(0)
  const notice = getRentalNotice(location.state)
  const renterId = session?.user.id

  useEffect(() => {
    if (authLoading || !renterId) return

    const controller = new AbortController()

    loadRentals(renterId, controller.signal)
      .then((loadedRentals) =>
        loadRentalReviews(
          loadedRentals
            .filter((rental) => rental.status === 'RETURNED')
            .map((rental) => rental.id),
          renterId,
        ).then((loadedReviews) => ({ loadedRentals, loadedReviews })),
      )
      .then(({ loadedRentals, loadedReviews }) => {
        if (controller.signal.aborted) return
        setReviews(loadedReviews)
        setRentalState({
          renterId,
          status: 'success',
          rentals: loadedRentals,
        })
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setRentalState({ renterId, status: 'error', rentals: [] })
      })

    return () => controller.abort()
  }, [authLoading, renterId, retryCount])

  const handleReturn = async (rental: RentalRecord) => {
    if (!renterId || returningRentalIds.includes(rental.id)) return
    setReturningRentalIds((current) => [...current, rental.id])
    setReturnErrors((current) => ({ ...current, [rental.id]: '' }))
    try {
      await returnRental(rental.id, renterId)
      setRentalState((current) => ({
        ...current,
        rentals: current.rentals.map((entry) =>
          entry.id === rental.id ? { ...entry, status: 'RETURNED' } : entry,
        ),
      }))
      navigate(`/rentals/${encodeURIComponent(rental.id)}/review`)
    } catch {
      setReturnErrors((current) => ({
        ...current,
        [rental.id]: '반납 처리에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      }))
    } finally {
      setReturningRentalIds((current) =>
        current.filter((id) => id !== rental.id),
      )
    }
  }

  const hasLoadedCurrentUser = rentalState.renterId === renterId
  const status = hasLoadedCurrentUser ? rentalState.status : 'loading'
  const rentals = hasLoadedCurrentUser ? rentalState.rentals : []

  return (
    <main className="rentals-page">
      <section className="rentals-content" aria-labelledby="rentals-heading">
        <div className="rentals-heading">
          <span className="section-eyebrow">내 대여 현황</span>
          <h1 id="rentals-heading">대여 목록</h1>
        </div>

        {notice && (
          <p className="rental-success-notice" role="status">
            {notice}
          </p>
        )}

        {authLoading || (session && status === 'loading') ? (
          <p className="rentals-state" role="status">
            대여 목록을 불러오는 중입니다.
          </p>
        ) : !session ? (
          <div className="rentals-empty">
            <p>로그인 후 대여 목록을 확인할 수 있습니다.</p>
            <Link
              className="rental-secondary-link"
              to="/login"
              state={{ from: '/rentals' }}
            >
              로그인하기
            </Link>
          </div>
        ) : status === 'error' ? (
          <div className="rentals-state rentals-state-error" role="alert">
            <p>대여 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
            <button
              className="rental-secondary-link"
              type="button"
              onClick={() => {
                setRentalState((current) => ({
                  ...current,
                  status: 'loading',
                }))
                setRetryCount((count) => count + 1)
              }}
            >
              다시 시도
            </button>
          </div>
        ) : rentals.length === 0 ? (
          <div className="rentals-empty">
            <p>대여 중인 물품이 없습니다.</p>
            <div className="rentals-empty-links">
              <Link className="rental-primary-link" to="/#items">
                물품 둘러보기
              </Link>
              <Link className="rental-secondary-link" to="/wishlist">
                희망 목록
              </Link>
            </div>
          </div>
        ) : (
          <div className="rentals-grid">
            {rentals.map((rental) => (
              <RentalCard
                key={rental.id}
                rental={rental}
                renterId={renterId!}
                review={reviews.find((review) => review.rental_id === rental.id)}
                isReturning={returningRentalIds.includes(rental.id)}
                returnError={returnErrors[rental.id]}
                onReturn={handleReturn}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

export default RentalsPage
