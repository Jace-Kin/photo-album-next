export default function GalleryLoading() {
  return (
    <div className="min-h-screen bg-background">
      <div className="h-16 bg-card border-b animate-pulse" />
      
      <div className="pt-20 px-4">
        <div className="w-full h-24 bg-card rounded-xl animate-pulse mb-6" />
        
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="aspect-square bg-card rounded-lg animate-pulse"
              style={{
                animationDelay: `${i * 50}ms`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
