"use client"

import { useEffect, useState, useRef, memo } from "react"
import { SwiperRow } from "@/components/swiper-row"
import { ContentRowConfig } from "@/lib/content-config"
import { RowSkeleton } from "@/components/skeletons/row-skeleton"
import { api } from "@/lib/api"

interface ConfigRowProps {
    config: ContentRowConfig
    onDataLoaded?: (items: Record<string, unknown>[]) => void
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    initialItems?: any[] // Pre-fetched items from server
    noPadding?: boolean
    isPriorityRow?: boolean
}

export const ConfigRow = memo(function ConfigRow({ config, onDataLoaded, initialItems, noPadding = false, isPriorityRow = false }: ConfigRowProps) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [items, setItems] = useState<any[]>(Array.isArray(initialItems) ? initialItems : [])
    const [isLoading, setIsLoading] = useState(!Array.isArray(initialItems) || initialItems.length === 0)
    const hasLoadedInitial = useRef(false)
    // Store callback in a ref to avoid it triggering re-fetches
    const onDataLoadedRef = useRef(onDataLoaded)
    onDataLoadedRef.current = onDataLoaded

    useEffect(() => {
        const rowId = config.id || config.title;

        const fetchData = async () => {
            console.log(`[ConfigRow] ${rowId}: Fetching data...`);
            try {
                setIsLoading(true)

                // Call backend content API (intercepted by lib/api.ts to route to Worker)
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

                // Filter out banned content globally
                import('@/lib/remote-config').then(({ getCachedRemoteConfig }) => {
                    const remoteCfg = getCachedRemoteConfig()
                    if (remoteCfg?.global_content_blacklist && Array.isArray(remoteCfg.global_content_blacklist)) {
                        const bannedIds = new Set(remoteCfg.global_content_blacklist.map(b => String(b.tmdb_id)))
                        results = results.filter(item => !bannedIds.has(String(item.id)))
                    }
                    console.log(`[ConfigRow] ${rowId}: Client fetch success (${results.length} items)`);
                    setItems(results)

                    if (onDataLoadedRef.current && results.length > 0) {
                        onDataLoadedRef.current(results)
                    }
                }).catch(() => {
                    setItems(results)
                })
            } catch (error) {
                console.error(`[ConfigRow] ${rowId}: Client fetch error:`, error)
                setItems([])
            } finally {
                setIsLoading(false)
            }
        }

        // Listen for manual pull-to-refresh event
        const handleRefresh = () => {
            fetchData()
        }
        window.addEventListener("hprime:refresh-data", handleRefresh)

        // If we have initial items (even an empty array), we trust SSR and don't re-fetch on mount
        if (Array.isArray(initialItems) && initialItems.length > 0) {
            console.log(`[ConfigRow] ${rowId}: Using SSR data (${initialItems.length} items)`);

            // Only fire callback once per mount
            if (onDataLoadedRef.current && initialItems.length > 0 && !hasLoadedInitial.current) {
                hasLoadedInitial.current = true
                onDataLoadedRef.current(initialItems)
            }

            // If we have initial items, we are definitely done loading
            setIsLoading(false);
            return () => window.removeEventListener("hprime:refresh-data", handleRefresh)
        }

        fetchData()

        return () => window.removeEventListener("hprime:refresh-data", handleRefresh)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [config.endpoint, JSON.stringify(config.params), config.id, config.title, initialItems])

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
