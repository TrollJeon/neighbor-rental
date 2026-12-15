import { useState } from 'react'

type ItemImageProps = {
  src: string
  alt: string
  className: string
}

function ItemImage({ src, alt, className }: ItemImageProps) {
  const [hasLoadError, setHasLoadError] = useState(false)

  return (
    <div className={className}>
      <img
        src={hasLoadError ? '/images/item-placeholder.svg' : src}
        alt={alt}
        onError={() => setHasLoadError(true)}
      />
    </div>
  )
}

export default ItemImage
