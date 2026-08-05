"use client"

import { useEffect, useState, useRef, memo } from "react"
import { SwiperRow } from "@/components/swiper-row"
import { ContentRowConfig } from "@/lib/content-config"
import { RowSkeleton } from "@/components/skeletons/row-skeleton"
import { api } from "@/lib/api"
import { getCachedRemoteConfig } from "@/lib/remote-config"

interface ConfigRowProps {
    config: ContentRowConfig
    onDataLoaded?: (items: Record<string, unknown>[]) => void
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    initialItems?: any[] // Pre-fetched items from server
    noPadding?: boolean
    isPriorityRow?: boolean
    customItems?: any[]
    droppedIds?: string[]
}

export const ConfigRow = memo(function ConfigRow({ config, onDataLoaded, initialItems, noPadding = false, isPriorityRow = false, customItems = [], droppedIds = [] }: ConfigRowProps) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [items, setItems] = useState<any[]>(Array.isArray(initialItems) ? initialItems : [])
    const [isLoading, setIsLoading] = useState(!Array.isArray(initialItems) || initialItems.length === 0)
    const hasLoadedInitial = useRef(false)
    // Store callback in a ref to avoid it triggering re-fetches
    const onDataLoadedRef = useRef(onDataLoaded)
    onDataLoadedRef.current = onDataLoaded

    useEffect(() => {
        const rowId = config.id || config.title;

        const processAndApplyCuration = (rawResults: any[]) => {
            let processed = [...rawResults]
            const remoteCfg = getCachedRemoteConfig()

            // 1. Filter out Banned Blacklisted Content
            if (remoteCfg?.global_content_blacklist && Array.isArray(remoteCfg.global_content_blacklist)) {
                const bannedSet = new Set(remoteCfg.global_content_blacklist.map(b => String(b.tmdb_id)))
                processed = processed.filter(item => !bannedSet.has(String(item.id)))
            }

            // 2. Filter out Dropped Items for this section
            if (Array.isArray(droppedIds) && droppedIds.length > 0) {
                const droppedSet = new Set(droppedIds.map(d => String(d)))
                processed = processed.filter(item => !droppedSet.has(String(item.id)))
            }

            // 3. Apply Trending Rank Overrides if this is a trending row
            const isTrendingRow = rowId === 'global_trending' || rowId === 'indian_trending' || rowId === 'hero_trending'
            if (isTrendingRow && remoteCfg?.trending_overrides?.list && Array.isArray(remoteCfg.trending_overrides.list)) {
                const ovList = remoteCfg.trending_overrides.list
                ovList.forEach(ov => {
                  if (ov.rank && ov.tmdb_id) {
                    const idx = ov.rank - 1
                    const pinnedItem = {
                      id: String(ov.tmdb_id),
                      title: ov.title,
                      name: ov.title,
                      type: ov.media_type,
                      media_type: ov.media_type,
                      posterPath: ov.poster_path ? (ov.poster_path.startsWith('http') ? ov.poster_path : `https://image.tmdb.org/t/p/w92${ov.poster_path}`) : undefined,
                      is_override: true
                    }
                    processed = processed.filter(i => String(i.id) !== String(ov.tmdb_id))
                    processed.splice(idx, 0, pinnedItem)
                  }
                })
            }

            // 4. Prepend Custom Pinned Admin Items
            if (Array.isArray(customItems) && customItems.length > 0) {
                const customFormatted = customItems.map(c => ({
                  id: String(c.id),
                  title: c.title,
                  name: c.title,
                  type: c.media_type || 'movie',
                  media_type: c.media_type || 'movie',
                  posterPath: c.poster_path ? (c.poster_path.startsWith('http') ? c.poster_path : `https://image.tmdb.org/t/p/w92${c.poster_path}`) : undefined,
                  releaseDate: c.release_year ? `${c.release_year}-01-01` : undefined,
                  is_custom: true
                }))
                const customIds = new Set(customFormatted.map(c => String(c.id)))
                processed = processed.filter(i => !customIds.has(String(i.id)))
                processed = [...customFormatted, ...processed]
            }

            return processed
        }

        const fetchData = async () => {
            console.log(`[ConfigRow] ${rowId}: Fetching data...`);
            try {
                setIsLoading(true)

                // Call backend content API
                const response = await api.get(config.endpoint, {
                    params: {
                        ...config.params
                    }
                })

                // Extract data from response - Handle various worker response structures
                const data = response.data;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                let results: any[] = [];

                if (Array.isArray(data)) {
                    results = data;
                } else if (data && Array.isArray(data.data)) {
                    results = data.data;
                } else if (data && data.results && Array.isArray(data.results)) {
                    results = data.results;
                } else if (data && data.data && Array.isArray(data.data.results)) {
                    results = data.data.results;
                }

                if (!Array.isArray(results)) {
                    console.warn(`[ConfigRow] ${rowId}: Worker returned non-array data`, results);
                    results = [];
                }

                const finalCuratedResults = processAndApplyCuration(results)
                console.log(`[ConfigRow] ${rowId}: Client fetch success (${finalCuratedResults.length} curated items)`);
                setItems(finalCuratedResults)

                if (onDataLoadedRef.current && finalCuratedResults.length > 0) {
                    onDataLoadedRef.current(finalCuratedResults)
                }
            } catch (error) {
                console.error(`[ConfigRow] ${rowId}: Client fetch error:`, error)
                const fallbackCurated = processAndApplyCuration([])
                setItems(fallbackCurated)
            } finally {
                setIsLoading(false)
            }
        }

        // Listen for manual pull-to-refresh event or admin update
        const handleRefresh = () => {
            fetchData()
        }
        window.addEventListener("hprime:refresh-data", handleRefresh)

        if (Array.isArray(initialItems) && initialItems.length > 0) {
            const curatedInitial = processAndApplyCuration(initialItems)
            setItems(curatedInitial)
            if (onDataLoadedRef.current && curatedInitial.length > 0 && !hasLoadedInitial.current) {
                hasLoadedInitial.current = true
                onDataLoadedRef.current(curatedInitial)
            }
            setIsLoading(false);
            return () => window.removeEventListener("hprime:refresh-data", handleRefresh)
        }

        fetchData()

        return () => window.removeEventListener("hprime:refresh-data", handleRefresh)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [config.endpoint, JSON.stringify(config.params), config.id, config.title, initialItems, JSON.stringify(customItems), JSON.stringify(droppedIds)])

    if (isLoading) {
        return <RowSkeleton noPadding={noPadding} />
    }

    if (items.length === 0) {
        return null
    }

    return (
        <div className="animate-in fade-in duration-500 ease-out">
            <SwiperRow
                title={config.title}
                items={items}
                type={config.type}
                noPadding={noPadding}
                isPriorityRow={isPriorityRow}
            />
        </div>
    )
})
