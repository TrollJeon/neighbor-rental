import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Star } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { ItemRecord } from '../types/item'
import {
  loadRentalReview,
  loadReviewRental,
  type RentalReview,
  type ReviewRental,
} from '../data/rentals'
import { useAuth } from '../hooks/useAuth'

type ReviewPageState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'unavailable' }
  | { status: 'already-reviewed'; review: RentalReview }
  | { status: 'ready'; rental: ReviewRental }

function getErrorMessage(error: unknown) {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message
  }
  return ''
}

function getSubmissionError(error: unknown) {
  const message = getErrorMessage(error)
  if (
    message.includes('이미 리뷰를 작성했습니다') ||
    message.includes('반납 완료된 본인 거래만 평가할 수 있습니다')
  ) {
    return message
  }
  if (
    message.includes('author_id') ||
    message.includes('target_id') ||
    message.includes('lab_reviews_check')
  ) {
    return '본인이 등록한 물품 거래에는 리뷰를 작성할 수 없습니다.'
  }
  return '리뷰 등록에 실패했습니다. 잠시 후 다시 시도해 주세요.'
}

function RentalReviewPage({ items }: { items: ItemRecord[] }) {
  const { rentalId } = useParams()
  const navigate = useNavigate()
  const { session, isLoading: authLoading } = useAuth()
  const userId = session?.user.id
  const [loadedPage, setLoadedPage] = useState<{
    key: string
    state: ReviewPageState
  } | null>(null)
  const [rating, setRating] = useState(0)
  const [body, setBody] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const pageKey = `${rentalId ?? ''}:${userId ?? ''}`
  const pageState =
    loadedPage?.key === pageKey
      ? loadedPage.state
      : ({ status: 'loading' } as const)

  useEffect(() => {
    if (authLoading || !userId || !rentalId) return

    let active = true

    loadReviewRental(rentalId)
      .then(async (rental) => {
        if (
          !rental ||
          (rental.renter_id !== userId && rental.owner_id !== userId) ||
          rental.status !== 'RETURNED'
        ) {
          return { status: 'unavailable' } as const
        }

        const review = await loadRentalReview(rentalId, userId)
        return review
          ? ({ status: 'already-reviewed', review } as const)
          : ({ status: 'ready', rental } as const)
      })
      .then((nextState) => {
        if (active) setLoadedPage({ key: `${rentalId}:${userId}`, state: nextState })
      })
      .catch(() => {
        if (active) {
          setLoadedPage({
            key: `${rentalId}:${userId}`,
            state: { status: 'error' },
          })
        }
      })

    return () => {
      active = false
    }
  }, [authLoading, rentalId, userId])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)

    const trimmedBody = body.trim()
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setErrorMessage('별점을 1점부터 5점까지 선택해 주세요.')
      return
    }
    if (trimmedBody.length < 1 || trimmedBody.length > 300) {
      setErrorMessage('후기는 공백 제외 1자 이상 300자 이하로 입력해 주세요.')
      return
    }
    if (!rentalId || !userId) return

    setIsSubmitting(true)
    try {
      const { supabaseClient } = await import('../lib/supabseClient')
      const { error } = await supabaseClient.rpc('lab_review_add', {
        p_id: rentalId,
        p_rating: rating,
        p_body: trimmedBody,
      })
      if (error) throw error

      navigate('/rentals', {
        replace: true,
        state: { notice: '리뷰를 등록했습니다.' },
      })
    } catch (error) {
      setErrorMessage(getSubmissionError(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  const title =
    pageState.status === 'ready'
      ? pageState.rental.item_name ??
        items.find(
          (item) =>
            item.item_id.toLowerCase() ===
            pageState.rental.item_id.toLowerCase(),
        )?.item_name
      : undefined

  const goBack = (
    <Link className="rental-secondary-link" to="/rentals">
      대여 목록으로 돌아가기
    </Link>
  )

  if (authLoading) {
    return (
      <main className="rental-review-page">
        <p className="rentals-state" role="status">
          로그인 상태를 확인하고 있습니다.
        </p>
      </main>
    )
  }

  if (!session) {
    return (
      <main className="rental-review-page">
        <section className="rental-review-card">
          <h1>리뷰 작성</h1>
          <p>로그인 후 거래 리뷰를 작성할 수 있습니다.</p>
          <Link
            className="rental-primary-link"
            to="/login"
            state={{ from: `/rentals/${rentalId}/review` }}
          >
            로그인하기
          </Link>
        </section>
      </main>
    )
  }

  if (pageState.status === 'loading') {
    return (
      <main className="rental-review-page">
        <p className="rentals-state" role="status">
          거래 정보를 불러오는 중입니다.
        </p>
      </main>
    )
  }

  if (pageState.status === 'error') {
    return (
      <main className="rental-review-page">
        <section className="rental-review-card" role="alert">
          <h1>거래 정보를 불러오지 못했습니다.</h1>
          <p>잠시 후 다시 시도해 주세요.</p>
          {goBack}
        </section>
      </main>
    )
  }

  if (pageState.status === 'unavailable') {
    return (
      <main className="rental-review-page">
        <section className="rental-review-card">
          <h1>리뷰를 작성할 수 없습니다.</h1>
          <p>반납 완료된 본인 거래만 리뷰를 작성할 수 있습니다.</p>
          {goBack}
        </section>
      </main>
    )
  }

  if (pageState.status === 'already-reviewed') {
    return (
      <main className="rental-review-page">
        <section className="rental-review-card">
          <h1>리뷰 작성 완료</h1>
          <p className="rental-review-rating-summary">
            {'★'.repeat(pageState.review.rating)}{' '}
            <span>{pageState.review.rating} / 5점</span>
          </p>
          <p className="rental-review-existing-body">
            {pageState.review.body}
          </p>
          {goBack}
        </section>
      </main>
    )
  }

  return (
    <main className="rental-review-page">
      <section className="rental-review-card" aria-labelledby="review-heading">
        <span className="section-eyebrow">거래 후기</span>
        <h1 id="review-heading">리뷰 및 별점 작성</h1>
        <p className="rental-review-item">
          {title ?? `물품 ${pageState.rental.item_id}`}
        </p>
        {errorMessage && (
          <p className="rental-review-error" role="alert">
            {errorMessage}
          </p>
        )}
        <form className="rental-review-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="rental-review-rating">
            <legend>별점 선택 (필수)</legend>
            <div
              className="rental-review-stars"
              role="radiogroup"
              aria-label="별점 선택"
              onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
                  return
                }
                event.preventDefault()
                const next =
                  event.key === 'ArrowRight'
                    ? Math.min(5, (rating || 0) + 1)
                    : Math.max(1, (rating || 2) - 1)
                setRating(next)
                document
                  .getElementById(`review-rating-${next}`)
                  ?.focus()
              }}
            >
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  id={`review-rating-${score}`}
                  className="rental-review-star"
                  type="button"
                  role="radio"
                  aria-label={`${score}점`}
                  aria-checked={rating === score}
                  onClick={() => setRating(score)}
                >
                  <Star
                    aria-hidden="true"
                    fill={rating >= score ? 'currentColor' : 'none'}
                  />
                </button>
              ))}
            </div>
            <p className="rental-review-rating-value" aria-live="polite">
              {rating || 0} / 5점
            </p>
          </fieldset>
          <div className="rental-review-body-field">
            <label htmlFor="rental-review-body">후기 (필수)</label>
            <textarea
              id="rental-review-body"
              value={body}
              rows={5}
              aria-describedby="rental-review-count"
              onChange={(event) => setBody(event.target.value)}
            />
            <p
              className="rental-review-count"
              id="rental-review-count"
              aria-live="polite"
            >
              {body.length} / 300자
            </p>
          </div>
          <button
            className="rental-primary-link"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? '리뷰 등록 중...' : '리뷰 등록'}
          </button>
        </form>
        {goBack}
      </section>
    </main>
  )
}

export default RentalReviewPage
