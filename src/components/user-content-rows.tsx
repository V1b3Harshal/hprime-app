import React from 'react'
import { useUserContent, UserMediaItem } from '@/components/user-content-provider'
import { useAuth } from "@/components/auth-provider"
import { SwiperRow } from "@/components/swiper-row"
import { MovieMetadata } from "@/types/movie"
import { RowSkeleton } from '@/components/skeletons/row-skeleton'
import { ConfigRow } from '@/components/config-row'

/**
 * UserContentRows — Shows "Continue Watching" and "My List" rows
 * when logged in, or falls back to "Popular Picks & Trending" for guests.
 */
export function UserContentRows() {
  const { user } = useAuth()
  const { myList, continueWatching, loadingMyList, loadingCW, refetch } = useUserContent()

  React.useEffect(() => {
    if (!user) return
    let lastRefetch = 0

    const handleFocus = () => {
      const now = Date.now()
      if (now - lastRefetch < 5000) return
      lastRefetch = now
      refetch()
    }
    window.addEventListener("focus", handleFocus)
    return () => window.removeEventListener("focus", handleFocus)
  }, [user?.id, refetch])

  const hasCW = user && (loadingCW || continueWatching.length > 0)
  const hasMyList = user && (loadingMyList || myList.length > 0)

  // Guest or no user content: return null to avoid rendering duplicate trending rows at the bottom
  if (!user || (!hasCW && !hasMyList)) {
    return null
  }

  return (
    <div className="flex flex-col gap-1 md:gap-1.5">
      {/* Continue Watching */}
      {loadingCW ? (
        <RowSkeleton />
      ) : (
        continueWatching.length > 0 && (
          <SwiperRow
            title="Continue Watching"
            items={continueWatching.map(toSwiperItem)}
            type="all"
            limit={20}
          />
        )
      )}

      {/* My List */}
      {loadingMyList ? (
        <RowSkeleton />
      ) : (
        myList.length > 0 && (
          <SwiperRow
            title="My List"
            items={myList.map(toSwiperItem)}
            type="all"
          />
        )
      )}
    </div>
  )
}

function toSwiperItem(item: UserMediaItem): MovieMetadata {
  return {
    id: parseInt(item.id, 10) || 0,
    title: item.title || 'Untitled',
    originalTitle: '',
    overview: '',
    posterPath: item.posterPath || null,
    backdropPath: item.backdropPath || null,
    type: item.type === 'tv' ? 'tv' : 'movie',
    releaseDate: '',
    voteAverage: 0,
    voteCount: 0,
    popularity: 0,
    genres: [],
    adult: false,
    completion_percentage: item.completion_percentage
  }
}
