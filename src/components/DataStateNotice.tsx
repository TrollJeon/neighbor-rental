import type { LoadStatus } from '../types/item'

type DataStateNoticeProps = {
  status: LoadStatus
  onRetry: () => void
}

function DataStateNotice({ status, onRetry }: DataStateNoticeProps) {
  if (status === 'success') return null

  if (status === 'loading') {
    return (
      <p className="data-state-message" role="status">
        물품 정보를 불러오는 중입니다.
      </p>
    )
  }

  return (
    <div className="data-state-message data-state-error" role="alert">
      <p>물품 데이터를 불러오지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.</p>
      <button className="search-reset-button" type="button" onClick={onRetry}>
        다시 시도
      </button>
    </div>
  )
}

export default DataStateNotice
