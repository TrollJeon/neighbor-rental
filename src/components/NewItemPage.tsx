import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  categoryLabels,
  itemCategories,
  itemConditions,
  type CategoryId,
} from '../types/item'
import { useAuth } from '../hooks/useAuth'

const storageBucket = 'rental-images'
const maxImageSize = 5 * 1024 * 1024

type FormField =
  | 'image'
  | 'item_name'
  | 'category_id'
  | 'condition'
  | 'daily_price'
  | 'description'

type FieldErrors = Partial<Record<FormField, string>>

function getImageExtension(file: File) {
  const nameExtension = file.name.slice(file.name.lastIndexOf('.') + 1)
  if (/^[a-z0-9]{1,10}$/i.test(nameExtension) && file.name.includes('.')) {
    return nameExtension.toLowerCase()
  }

  const mimeExtension = file.type.split('/')[1]?.split('+')[0]
  return mimeExtension && /^[a-z0-9]{1,10}$/i.test(mimeExtension)
    ? mimeExtension.toLowerCase()
    : 'img'
}

function NewItemPage({ onItemCreated }: { onItemCreated: () => void }) {
  const { session, isLoading } = useAuth()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const isSubmittingRef = useRef(false)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [itemName, setItemName] = useState('')
  const [categoryId, setCategoryId] = useState<CategoryId | ''>('')
  const [condition, setCondition] = useState('')
  const [dailyPrice, setDailyPrice] = useState('')
  const [description, setDescription] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const numericDailyPrice = Number(dailyPrice)
  const isDailyPriceValid =
    /^[0-9]+$/.test(dailyPrice) &&
    Number.isSafeInteger(numericDailyPrice) &&
    numericDailyPrice >= 1 &&
    numericDailyPrice <= 2147483647

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    },
    [previewUrl],
  )

  const validateForm = (): FieldErrors => {
    const errors: FieldErrors = {}
    if (!imageFile) errors.image = '물품 이미지를 선택해 주세요.'
    if (!itemName.trim()) errors.item_name = '물품명을 입력해 주세요.'
    if (!categoryId) errors.category_id = '카테고리를 선택해 주세요.'
    if (!itemConditions.some((value) => value === condition)) {
      errors.condition = '물품 상태를 선택해 주세요.'
    }
    if (!/^[0-9]+$/.test(dailyPrice) || Number(dailyPrice) < 1) {
      errors.daily_price = '1원 이상의 정수를 입력해 주세요.'
    } else if (Number(dailyPrice) > 2147483647) {
      errors.daily_price = '일일 요금은 2,147,483,647원 이하여야 합니다.'
    }
    if (!description.trim()) {
      errors.description = '상세 설명을 입력해 주세요.'
    }
    return errors
  }

  const handleImageChange = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setImageFile(null)
      setPreviewUrl(null)
      setFieldErrors((current) => ({
        ...current,
        image: '이미지 파일만 선택할 수 있습니다.',
      }))
      return
    }
    if (file.size > maxImageSize) {
      setImageFile(null)
      setPreviewUrl(null)
      setFieldErrors((current) => ({
        ...current,
        image: '이미지는 5MB 이하의 파일만 선택할 수 있습니다.',
      }))
      return
    }

    setImageFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setFieldErrors((current) => ({ ...current, image: undefined }))
    setSubmitError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmittingRef.current) return
    setSubmitError(null)

    const errors = validateForm()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return
    if (!session?.user.id || !imageFile || !categoryId) {
      setSubmitError('로그인 상태를 확인한 뒤 다시 시도해 주세요.')
      return
    }

    isSubmittingRef.current = true
    setIsSubmitting(true)
    let uploadedPath: string | null = null
    let cleanupUpload: (() => Promise<boolean>) | null = null

    try {
      const { supabaseClient } = await import('../lib/supabseClient')
      const extension = getImageExtension(imageFile)
      const path = `${session.user.id}/${Date.now()}-${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabaseClient.storage
        .from(storageBucket)
        .upload(path, imageFile, {
          cacheControl: '3600',
          contentType: imageFile.type,
          upsert: false,
        })

      if (uploadError) {
        console.error('물품 이미지 업로드 실패:', uploadError)
        setSubmitError(
          '이미지를 업로드하지 못했습니다. 파일과 저장소 권한을 확인해 주세요.',
        )
        return
      }

      uploadedPath = path
      cleanupUpload = async () => {
        try {
          const { error } = await supabaseClient.storage
            .from(storageBucket)
            .remove([path])
          if (error) {
            console.error('업로드된 물품 이미지 정리 실패:', error)
            return false
          }
          return true
        } catch (error) {
          console.error('업로드된 물품 이미지 정리 실패:', error)
          return false
        }
      }

      const { data } = supabaseClient.storage
        .from(storageBucket)
        .getPublicUrl(path)
      const randomSuffix = crypto
        .randomUUID()
        .replace(/-/g, '')
        .slice(0, 8)
        .toUpperCase()
      const { error: insertError } = await supabaseClient
        .from('rental_items')
        .insert({
          item_id: `ITEM-${Date.now()}-${randomSuffix}`,
          item_name: itemName.trim(),
          category_id: categoryId,
          description: description.trim(),
          condition,
          daily_price: Number(dailyPrice),
          image_url: data.publicUrl,
          user_id: session.user.id,
        })

      if (insertError) {
        console.error('rental_items 물품 저장 실패:', insertError)
        const removed = await cleanupUpload()
        uploadedPath = null
        cleanupUpload = null
        setSubmitError(
          removed
            ? '물품 정보를 저장하지 못했습니다. 입력값과 권한을 확인해 주세요.'
            : '물품 정보를 저장하지 못했고 업로드 이미지 정리에도 실패했습니다. 관리자에게 문의해 주세요.',
        )
        return
      }

      uploadedPath = null
      cleanupUpload = null
      onItemCreated()
      navigate('/#items', {
        state: { registrationSuccess: `${itemName.trim()} 물품 등록이 완료되었습니다.` },
      })
    } catch (error) {
      console.error('물품 등록 실패:', error)
      if (cleanupUpload && uploadedPath) {
        const removed = await cleanupUpload()
        if (!removed) {
          setSubmitError(
            '물품 등록 중 오류가 발생했고 업로드 이미지 정리에도 실패했습니다. 관리자에게 문의해 주세요.',
          )
          return
        }
      }
      setSubmitError(
        '물품을 등록하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      )
    } finally {
      isSubmittingRef.current = false
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <main className="new-item-page">
        <p className="auth-loading" role="status">
          로그인 상태를 확인하고 있습니다.
        </p>
      </main>
    )
  }

  if (!session) {
    return (
      <main className="new-item-page">
        <section className="new-item-login" aria-labelledby="new-item-heading">
          <h1 id="new-item-heading">물품 등록</h1>
          <p>로그인 후 물품을 등록할 수 있습니다.</p>
          <Link
            className="hero-button"
            to="/login"
            state={{ from: '/items/new' }}
          >
            로그인하기
          </Link>
        </section>
      </main>
    )
  }

  const errorDescription = (field: FormField) =>
    fieldErrors[field] ? `new-item-${field}-error` : undefined

  return (
    <main className="new-item-page">
      <section className="new-item-content" aria-labelledby="new-item-heading">
        <div className="new-item-topbar">
          <Link className="item-detail-back-link" to="/#items">
            ← 물품 목록으로 돌아가기
          </Link>
          <p className="mvp-notice">
            체험용 MVP입니다. 실제 예약·결제·거래는 지원하지 않습니다.
          </p>
        </div>
        <header className="new-item-heading">
          <span className="section-eyebrow">새로운 물품 공유하기</span>
          <h1 id="new-item-heading">물품 등록</h1>
          <p>필수 정보를 입력하면 이웃이 물품을 확인할 수 있습니다.</p>
        </header>

        {submitError && (
          <p className="auth-message auth-message-error" role="alert">
            {submitError}
          </p>
        )}

        <form className="new-item-form" onSubmit={handleSubmit} noValidate>
          <div className="new-item-field">
            <label htmlFor="new-item-image">물품 이미지 <span>필수</span></label>
            <input
              ref={fileInputRef}
              className="visually-hidden"
              id="new-item-image"
              name="image"
              type="file"
              accept="image/*"
              aria-invalid={Boolean(fieldErrors.image)}
              aria-describedby={errorDescription('image') ?? 'new-item-image-help'}
              onChange={(event) => {
                handleImageChange(event.target.files?.[0])
                event.currentTarget.value = ''
              }}
            />
            {previewUrl ? (
              <div className="new-item-image-preview">
                <img src={previewUrl} alt="선택한 물품 미리보기" />
                <div>
                  <button
                    className="new-item-secondary-button"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    이미지 변경
                  </button>
                  <button
                    className="new-item-text-button"
                    type="button"
                    onClick={() => {
                      setImageFile(null)
                      setPreviewUrl(null)
                      setFieldErrors((current) => ({
                        ...current,
                        image: undefined,
                      }))
                    }}
                  >
                    이미지 제거
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="new-item-upload-area"
                type="button"
                aria-describedby={errorDescription('image') ?? 'new-item-image-help'}
                onClick={() => fileInputRef.current?.click()}
              >
                이미지 선택하기
                <span>image/* 형식, 최대 5MB</span>
              </button>
            )}
            <p className="new-item-field-help" id="new-item-image-help">
              물품을 잘 보여주는 사진을 선택해 주세요. (최대 5MB)
            </p>
            {fieldErrors.image && (
              <p className="auth-field-error" id="new-item-image-error">
                {fieldErrors.image}
              </p>
            )}
          </div>

          <div className="new-item-field">
            <label htmlFor="new-item-name">물품명 <span>필수</span></label>
            <input
              id="new-item-name"
              name="item_name"
              type="text"
              autoComplete="off"
              value={itemName}
              aria-invalid={Boolean(fieldErrors.item_name)}
              aria-describedby={errorDescription('item_name')}
              onChange={(event) => {
                setItemName(event.target.value)
                setFieldErrors((current) => ({
                  ...current,
                  item_name: undefined,
                }))
              }}
            />
            {fieldErrors.item_name && (
              <p className="auth-field-error" id="new-item-item_name-error">
                {fieldErrors.item_name}
              </p>
            )}
          </div>

          <div className="new-item-form-row">
            <div className="new-item-field">
              <label htmlFor="new-item-category">카테고리 <span>필수</span></label>
              <select
                id="new-item-category"
                name="category_id"
                value={categoryId}
                aria-invalid={Boolean(fieldErrors.category_id)}
                aria-describedby={errorDescription('category_id')}
                onChange={(event) => {
                  const selectedCategory = itemCategories.find(
                    (category) => category.id === event.target.value,
                  )
                  setCategoryId(
                    selectedCategory && selectedCategory.id !== 'ALL'
                      ? selectedCategory.id
                      : '',
                  )
                  setFieldErrors((current) => ({
                    ...current,
                    category_id: undefined,
                  }))
                }}
              >
                <option value="">카테고리를 선택해 주세요</option>
                {Object.entries(categoryLabels).map(([id, label]) => (
                  <option value={id} key={id}>
                    {label}
                  </option>
                ))}
              </select>
              {fieldErrors.category_id && (
                <p className="auth-field-error" id="new-item-category_id-error">
                  {fieldErrors.category_id}
                </p>
              )}
            </div>

            <div className="new-item-field">
              <label htmlFor="new-item-condition">물품 상태 <span>필수</span></label>
              <select
                id="new-item-condition"
                name="condition"
                value={condition}
                aria-invalid={Boolean(fieldErrors.condition)}
                aria-describedby={errorDescription('condition')}
                onChange={(event) => {
                  setCondition(event.target.value)
                  setFieldErrors((current) => ({
                    ...current,
                    condition: undefined,
                  }))
                }}
              >
                <option value="">상태를 선택해 주세요</option>
                {itemConditions.map((value) => (
                  <option value={value} key={value}>
                    {value}
                  </option>
                ))}
              </select>
              {fieldErrors.condition && (
                <p className="auth-field-error" id="new-item-condition-error">
                  {fieldErrors.condition}
                </p>
              )}
            </div>
          </div>

          <div className="new-item-field">
            <label htmlFor="new-item-price">일일 요금 <span>필수</span></label>
            <div className="new-item-price-control">
              <input
                id="new-item-price"
                name="daily_price"
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={dailyPrice}
                aria-invalid={Boolean(fieldErrors.daily_price)}
                aria-describedby={errorDescription('daily_price') ?? 'new-item-price-help'}
                onChange={(event) => {
                  setDailyPrice(event.target.value)
                  setFieldErrors((current) => ({
                    ...current,
                    daily_price: undefined,
                  }))
                }}
              />
              <span>원 / 일</span>
            </div>
            <p className="new-item-field-help" id="new-item-price-help">
              {isDailyPriceValid
                ? `${numericDailyPrice.toLocaleString('ko-KR')}원 / 일`
                : '1원 이상의 정수를 입력해 주세요.'}
            </p>
            {fieldErrors.daily_price && (
              <p className="auth-field-error" id="new-item-daily_price-error">
                {fieldErrors.daily_price}
              </p>
            )}
          </div>

          <div className="new-item-field">
            <label htmlFor="new-item-description">상세 설명 <span>필수</span></label>
            <textarea
              id="new-item-description"
              name="description"
              rows={5}
              value={description}
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={errorDescription('description')}
              onChange={(event) => {
                setDescription(event.target.value)
                setFieldErrors((current) => ({
                  ...current,
                  description: undefined,
                }))
              }}
            />
            {fieldErrors.description && (
              <p className="auth-field-error" id="new-item-description-error">
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="new-item-actions">
            <button
              className="auth-submit-button new-item-submit-button"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? '등록 중...' : '등록하기'}
            </button>
            <Link className="new-item-cancel-button" to="/#items">
              취소
            </Link>
          </div>
        </form>
      </section>
    </main>
  )
}

export default NewItemPage
