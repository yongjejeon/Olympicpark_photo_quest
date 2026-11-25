import { useState } from 'react'

// 사진 카드 (Figma '게임 수첩 / …'). 카드 폭 157 기준 사진 145 × (100 | 108 | 94)
const SIZES = {
  album: { aspect: 'aspect-[145/100]', title: 'text-[20px]' },    // 장소 앨범: "제1경" + 장소 이름
  compare: { aspect: 'aspect-[145/108]', title: 'text-[16px]' },  // 원본 / 내가 찍은 사진 나란히
  record: { aspect: 'aspect-[145/94]', title: 'text-[16px]' },    // 시민기록
  gallery: { aspect: 'min-h-0 flex-1', title: 'whitespace-nowrap text-[13px] leading-4' },
}

/**
 * @param {{ src?: string, alt: string, title?: string, caption?: string, size?: keyof typeof SIZES, contain?: boolean, placeholder?: string, className?: string }} props
 *   caption: 이름 위 작은 글씨 (예: 제1경). 카드 폭은 감싸는 쪽(그리드)이 정한다.
 */
export default function PhotoCard({ src, alt, title, caption, size = 'album', contain = false, placeholder = '사진을 볼 수 없어요', className = '' }) {
  const s = SIZES[size] ?? SIZES.album
  const gallery = size === 'gallery'
  const [failedSrc, setFailedSrc] = useState(null)
  const frame = `w-full rounded-[13px] bg-mint ${s.aspect}`
  return (
    <figure className={`rounded-game border-2 border-line bg-white shadow-card ${gallery ? 'flex h-full flex-col p-1' : 'p-1.5'} ${className}`}>
      {src && src !== failedSrc ? (
        <img src={src} alt={alt} loading="lazy" onError={() => setFailedSrc(src)} className={`${frame} ${contain ? 'object-contain' : 'object-cover'}`} />
      ) : (
        <span className={`${frame} flex items-center justify-center px-1 text-center text-xs text-moss`}>{src ? '사진을 볼 수 없어요' : placeholder}</span>
      )}
      {(caption || title) && (
        <figcaption className={gallery ? 'px-1 pt-1' : 'px-1 pb-1 pt-1.5 leading-tight'}>
          {caption && <span className="block font-body text-[10px] font-bold tracking-[-0.02em] text-forest">{caption}</span>}
          {title && <span className={`block font-jua text-ink ${s.title}`}>{title}</span>}
        </figcaption>
      )}
    </figure>
  )
}
