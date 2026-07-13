interface StatsDisplayProps {
  count: number
  months: number
}

export default function StatsDisplay({ count, months }: StatsDisplayProps) {
  const stats = [
    { value: count, label: '珍贵瞬间' },
    { value: months, label: '成长月份' },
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
