'use client'

import { useState } from 'react'
import { Wifi, Globe, X } from 'lucide-react'

interface ShareModalProps {
  onClose: () => void
}

export default function ShareModal({ onClose }: ShareModalProps) {
  const [activeTab, setActiveTab] = useState<'lan' | 'public'>('lan')
  const [shareUrl, setShareUrl] = useState('')
  const [expiry, setExpiry] = useState(7)

  const generateUrl = () => {
    let baseUrl = window.location.origin
    let url = baseUrl + '/gallery'
    if (activeTab === 'public') {
      url += '?readonly=true'
    }
    setShareUrl(url)
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      alert('Link copied')
    } catch {
      prompt('Copy link:', shareUrl)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-3 sm:p-4 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 z-10">
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-gray-100">Share Album</h3>
          <button
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 touch-manipulation"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-3 sm:p-4 space-y-3 sm:space-y-4">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('lan')}
              className={'flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ' + (activeTab === 'lan' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300')}
            >
              <Wifi size={16} className="inline mr-1" />
              LAN
            </button>
            <button
              onClick={() => setActiveTab('public')}
              className={'flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ' + (activeTab === 'public' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300')}
            >
              <Globe size={16} className="inline mr-1" />
              Public
            </button>
          </div>
          <div>
            <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Expiry (days)
            </label>
            <select
              value={expiry}
              onChange={(e) => setExpiry(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm touch-manipulation"
            >
              <option value={1}>1 day</option>
              <option value={3}>3 days</option>
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
              <option value={0}>Never</option>
            </select>
          </div>
          <div>
            <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Share Link</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={shareUrl}
                readOnly
                onClick={generateUrl}
                className="flex-1 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-xs sm:text-sm"
              />
              <button
                onClick={handleCopy}
                className="px-3 sm:px-4 py-2 rounded-lg font-medium transition-colors bg-primary text-white hover:bg-primary/90 text-xs sm:text-sm touch-manipulation"
              >
                Copy
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
