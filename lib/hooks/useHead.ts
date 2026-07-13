'use client'

import { useEffect, useRef } from 'react'

interface HeadOptions {
  title?: string
  description?: string
  keywords?: string[]
  ogTitle?: string
  ogDescription?: string
  ogImage?: string
  ogUrl?: string
  ogType?: 'website' | 'article' | 'profile'
  twitterCard?: 'summary' | 'summary_large_image'
  twitterSite?: string
  twitterCreator?: string
  canonical?: string
  robots?: string
  themeColor?: string
}

const defaultHead: HeadOptions = {
  title: 'My Princess Photo Album',
  description: 'A beautiful photo album for precious memories',
  keywords: ['photo', 'album', 'memories', 'gallery'],
  ogType: 'website',
  twitterCard: 'summary_large_image',
  themeColor: '#ffffff',
}

function setMetaTag(name: string, content: string, isProperty = false): void {
  const selector = isProperty ? `meta[property="${name}"]` : `meta[name="${name}"]`
  let element = document.querySelector(selector) as HTMLMetaElement | null
  
  if (!element) {
    element = document.createElement('meta')
    if (isProperty) {
      element.setAttribute('property', name)
    } else {
      element.setAttribute('name', name)
    }
    document.head.appendChild(element)
  }
  
  element.setAttribute('content', content)
}

function setLinkTag(rel: string, href: string): void {
  let element = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null
  
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', rel)
    document.head.appendChild(element)
  }
  
  element.setAttribute('href', href)
}

function removeMetaTag(name: string, isProperty = false): void {
  const selector = isProperty ? `meta[property="${name}"]` : `meta[name="${name}"]`
  const element = document.querySelector(selector)
  element?.remove()
}

export function useHead(options: HeadOptions = {}): void {
  const prevOptionsRef = useRef<HeadOptions>({})
  
  const mergedOptions: HeadOptions = {
    ...defaultHead,
    ...options,
  }
  
  useEffect(() => {
    const { title, description, keywords, ogTitle, ogDescription, ogImage, ogUrl, ogType, twitterCard, twitterSite, twitterCreator, canonical, robots, themeColor } = mergedOptions
    
    if (title && title !== prevOptionsRef.current.title) {
      document.title = title
    }
    
    if (description) {
      setMetaTag('description', description)
    }
    
    if (keywords && keywords.length > 0) {
      setMetaTag('keywords', keywords.join(', '))
    }
    
    if (ogTitle) {
      setMetaTag('og:title', ogTitle, true)
    } else if (title) {
      setMetaTag('og:title', title, true)
    }
    
    if (ogDescription) {
      setMetaTag('og:description', ogDescription, true)
    } else if (description) {
      setMetaTag('og:description', description, true)
    }
    
    if (ogImage) {
      setMetaTag('og:image', ogImage, true)
    }
    
    if (ogUrl) {
      setMetaTag('og:url', ogUrl, true)
    }
    
    if (ogType) {
      setMetaTag('og:type', ogType, true)
    }
    
    if (twitterCard) {
      setMetaTag('twitter:card', twitterCard)
    }
    
    if (twitterSite) {
      setMetaTag('twitter:site', twitterSite)
    }
    
    if (twitterCreator) {
      setMetaTag('twitter:creator', twitterCreator)
    }
    
    if (canonical) {
      setLinkTag('canonical', canonical)
    }
    
    if (robots) {
      setMetaTag('robots', robots)
    }
    
    if (themeColor) {
      setMetaTag('theme-color', themeColor)
    }
    
    prevOptionsRef.current = mergedOptions
    
    return () => {
      removeMetaTag('og:title', true)
      removeMetaTag('og:description', true)
      removeMetaTag('og:image', true)
      removeMetaTag('og:url', true)
      removeMetaTag('og:type', true)
      removeMetaTag('twitter:card')
      removeMetaTag('twitter:site')
      removeMetaTag('twitter:creator')
    }
  }, [mergedOptions])
}

export function generateMetaTags(options: HeadOptions): string {
  const mergedOptions = { ...defaultHead, ...options }
  const tags: string[] = []
  
  if (mergedOptions.title) {
    tags.push(`<title>${mergedOptions.title}</title>`)
  }
  
  if (mergedOptions.description) {
    tags.push(`<meta name="description" content="${mergedOptions.description}">`)
  }
  
  if (mergedOptions.keywords && mergedOptions.keywords.length > 0) {
    tags.push(`<meta name="keywords" content="${mergedOptions.keywords.join(', ')}">`)
  }
  
  const ogTitle = mergedOptions.ogTitle || mergedOptions.title
  if (ogTitle) {
    tags.push(`<meta property="og:title" content="${ogTitle}">`)
  }
  
  const ogDescription = mergedOptions.ogDescription || mergedOptions.description
  if (ogDescription) {
    tags.push(`<meta property="og:description" content="${ogDescription}">`)
  }
  
  if (mergedOptions.ogImage) {
    tags.push(`<meta property="og:image" content="${mergedOptions.ogImage}">`)
  }
  
  if (mergedOptions.ogUrl) {
    tags.push(`<meta property="og:url" content="${mergedOptions.ogUrl}">`)
  }
  
  if (mergedOptions.ogType) {
    tags.push(`<meta property="og:type" content="${mergedOptions.ogType}">`)
  }
  
  if (mergedOptions.twitterCard) {
    tags.push(`<meta name="twitter:card" content="${mergedOptions.twitterCard}">`)
  }
  
  if (mergedOptions.twitterSite) {
    tags.push(`<meta name="twitter:site" content="${mergedOptions.twitterSite}">`)
  }
  
  if (mergedOptions.twitterCreator) {
    tags.push(`<meta name="twitter:creator" content="${mergedOptions.twitterCreator}">`)
  }
  
  if (mergedOptions.canonical) {
    tags.push(`<link rel="canonical" href="${mergedOptions.canonical}">`)
  }
  
  if (mergedOptions.themeColor) {
    tags.push(`<meta name="theme-color" content="${mergedOptions.themeColor}">`)
  }
  
  return tags.join('\n')
}
