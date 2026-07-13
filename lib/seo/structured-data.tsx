type WithContext<T> = T & {
  '@context': 'https://schema.org'
}

interface Organization {
  '@type': 'Organization'
  name: string
  url?: string
  logo?: string
}

interface WebSite {
  '@type': 'WebSite'
  name: string
  url: string
  description?: string
  author?: Organization
}

interface ImageObject {
  '@type': 'ImageObject'
  name: string
  description?: string
  contentUrl: string
  datePublished?: string
  author?: string
}

interface PhotoAlbum {
  '@type': 'CollectionPage'
  name: string
  description?: string
  url: string
  mainEntity?: {
    '@type': 'ItemList'
    numberOfItems: number
    itemListElement: Array<{
      '@type': 'ListItem'
      position: number
      item: ImageObject
    }>
  }
}

export function generateWebsiteSchema(
  name: string,
  url: string,
  description?: string
): WithContext<WebSite> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name,
    url,
    description,
  }
}

export function generateOrganizationSchema(
  name: string,
  url?: string,
  logo?: string
): WithContext<Organization> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url,
    logo,
  }
}

export function generatePhotoAlbumSchema(
  name: string,
  url: string,
  photos: Array<{
    name: string
    description?: string
    url: string
    date?: string
  }>,
  description?: string
): WithContext<PhotoAlbum> {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: photos.length,
      itemListElement: photos.map((photo, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': 'ImageObject',
          name: photo.name,
          description: photo.description,
          contentUrl: photo.url,
          datePublished: photo.date,
        },
      })),
    },
  }
}

export function generateBreadcrumbSchema(
  items: Array<{
    name: string
    url: string
  }>
): WithContext<{
  '@type': 'BreadcrumbList'
  itemListElement: Array<{
    '@type': 'ListItem'
    position: number
    name: string
    item: string
  }>
}> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

interface JsonLdProps {
  data: Record<string, unknown> | Record<string, unknown>[]
}

export function JsonLd({ data }: JsonLdProps) {
  const jsonLdData = Array.isArray(data) ? data : [data]
  
  return (
    <>
      {jsonLdData.map((item, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(item) }}
        />
      ))}
    </>
  )
}
