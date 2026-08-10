import type { ReactNode } from 'react'

interface StatsDisplayProps {
  count: number
  months: number
}

function renderAge(totalMonths: number): ReactNode {
  if (totalMonths <= 0) return '—'
  const years = Math.floor(totalMonths / 12)
  const rem = totalMonths % 12
  // 数字继承父级大字号(粗体),中文单位显式小字号(约父级字号一半),items-baseline 底部对齐
  const unit = 'text-[10px] sm:text-[11px] md:text-xs lg:text-sm xl:text-base font-medium'
  return (
    <span className="inline-flex items-baseline tabular-nums leading-none">
      {years >= 1 && (
        <>
          <span>{years}</span>
          <span className={unit + ' ml-0.5'}>岁</span>
        </>
      )}
      {rem >= 1 && (
        <>
          <span className={years >= 1 ? 'ml-1' : ''}>{rem}</span>
          <span className={unit + ' ml-0.5'}>个月</span>
        </>
      )}
    </span>
  )
}

export default function StatsDisplay({ count, months }: StatsDisplayProps) {
  const stats = [
    { value: count, label: '珍贵瞬间' },
    { value: renderAge(months), label: '可爱时光' },
    { value: '∞', label: '永恒回忆' },
  ]

  return (
    <div className="flex justify-center gap-3 sm:gap-4 md:gap-6 lg:gap-8 xl:gap-10 2xl:gap-12">
      {stats.map((stat, index) => (
        <div key={index} className="text-center text-white">
          <div className="text-lg sm:text-xl md:text-2xl lg:text-3xl xl:text-4xl font-bold mb-0.5 sm:mb-1">
            {stat.value}
          </div>
          <div className="text-[10px] sm:text-xs md:text-sm lg:text-base opacity-70">{stat.label}</div>
        </div>
      ))}
    </div>
  )
}