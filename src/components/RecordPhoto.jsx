import { useState } from 'react'

export function RecordPhoto({ src, alt, caption }) {
  const [failedSrc, setFailedSrc] = useState(null)

  return (
    <figure className="min-w-0">
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-[#dce5d7]">
        {src && src !== failedSrc ? (
          <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailedSrc(src)}
            className="h-full w-full object-contain"
          />
        ) : (
          <span className="text-xs text-[#52695c]">사진을 볼 수 없어요</span>
        )}
      </div>
      <figcaption className="mt-2 text-xs font-semibold text-[#52695c]">{caption}</figcaption>
    </figure>
  )
}

export function OriginalPhoto({ mission }) {
  let src = mission?.photo
  if (src && !/^https?:\/\//.test(src)) {
    src = '/data/' + src.replace(/^\/+/, '').replace(/^data\//, '')
  }
  const year = mission?.takenAt?.slice(0, 4)
  return (
    <RecordPhoto
      src={src}
      alt={`${mission?.landmark || mission?.title || '올림픽공원'} 원본 사진`}
      caption={year ? `공원 원본 · ${year}년 촬영` : '공원 원본 · 촬영 연도 미상'}
    />
  )
}

export function OriginalPhotoCredit() {
  return (
    <p className="text-xs leading-5 text-[#65786d]">
      원본 사진 제공 · 한국체육산업개발(주) 올림픽공원 생태공원 갤러리 (공공누리 제2유형)
    </p>
  )
}
