import { useState, useCallback, useEffect } from "react"
import { HeroHeader } from "@/components/hero-header"
import { ConfigRow } from "@/components/config-row"
import { PAGE_CONFIG, CatalogData } from "@/lib/content-config"
import { ContentPageLayout } from "@/components/layouts/content-page-layout"
import { UserContentRows } from "@/components/user-content-rows"
import { useSettings } from "@/components/settings-provider"
import { RemoteSection, fetchRemoteAppConfig } from "@/lib/remote-config"
import { supabase } from "@/lib/supabase"

interface BrowseClientProps {
  catalog?: CatalogData
  region?: string
  initialBatchData?: Record<string, unknown[]>
}

export default function BrowseClient({
  catalog,
  region = 'GLOBAL',
  initialBatchData = {},
}: BrowseClientProps) {
  const { contentRegion } = useSettings()
  const currentRegion = contentRegion || region
  const activeConfig = currentRegion === 'IN' ? PAGE_CONFIG.INDIAN_BROWSE : PAGE_CONFIG.GLOBAL_BROWSE


  const [remoteLayout, setRemoteLayout] = useState<RemoteSection[] | null>(null)

  useEffect(() => {
    const loadLayout = () => {
      fetchRemoteAppConfig(true).then(cfg => {
        if (!cfg) return
        const layout = currentRegion === 'IN'
          ? (cfg.homepage_layout_indian || cfg.homepage_layout)
          : (cfg.homepage_layout_global || cfg.homepage_layout)
        if (layout && Array.isArray(layout)) {
          setRemoteLayout(layout)
        }
      })
    }

    loadLayout()

    // Real-time admin curation broadcast listener for sub-second homepage hot-swap
    const channel = supabase.channel('global-updates')
      .on('broadcast', { event: 'remote_config_updated' }, () => {
        loadLayout()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [currentRegion])
  const defaultRows = catalog?.rows && catalog.rows.length > 0
    ? catalog.rows.map(row => ({
        config: {
          id: row.id,
          title: row.title,
          endpoint: row.id === 'hero_trending' || row.id === 'global_trending' ? '/trending/all/day' : `/discover/${row.type === 'all' ? 'movie' : row.type}`,
          params: {},
          isLarge: row.isLarge,
          type: row.type
        },
        items: row.items,
        customItems: [] as any[],
        droppedIds: [] as string[]
      }))
    : activeConfig.map(config => ({
        config,
        items: initialBatchData[config.id],
        customItems: [] as any[],
        droppedIds: [] as string[]
      }))

  // Apply remote admin curation layout if available
  const mappedRows = remoteLayout && remoteLayout.length > 0
    ? remoteLayout
        .filter(sec => sec.visible !== false)
        .map(sec => {
          const match = defaultRows.find(r => r.config.id === sec.id || r.config.title.toLowerCase() === sec.title?.toLowerCase())
          if (match) {
            return {
              ...match,
              config: {
                ...match.config,
                title: sec.title || match.config.title
              },
              customItems: sec.customItems || [],
              droppedIds: sec.droppedIds || []
            }
          }
          // Fallback dynamically generated row for custom admin section
          return {
            config: {
              id: sec.id,
              title: sec.title || 'Curated Section',
              endpoint: '/trending/all/day',
              params: {},
              isLarge: false,
              type: 'all' as const
            },
            items: [],
            customItems: sec.customItems || [],
            droppedIds: sec.droppedIds || []
          }
        })
    : defaultRows

  const heroRow = mappedRows[0] || defaultRows[0]
  const contentRows = mappedRows.slice(1)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [featuredItem, setFeaturedItem] = useState<any>(heroRow?.items?.[0] || null)

  useEffect(() => {
    if (heroRow?.items?.[0]) {
      setFeaturedItem(heroRow.items[0])
    }
  }, [heroRow?.items])

  useEffect(() => {
    if (typeof document === 'undefined' || !region) return
    const existing = document.cookie.match(/(^| )hprime_region_override=([^;]+)/)
    if (!existing) {
      document.cookie = `hprime_region_override=${region}; path=/; max-age=31536000; SameSite=Lax`
    }
  }, [region])

  const handleHeroDataLoaded = useCallback((items: Record<string, unknown>[]) => {
    if (items.length > 0) {
      setFeaturedItem((prev: Record<string, unknown>) => {
        if (!prev || prev.id !== items[0].id) {
          return items[0]
        }
        return prev
      })
    }
  }, [])

  return (
    <ContentPageLayout
      backgroundImage={featuredItem?.backdropPath}
      hero={<HeroHeader media={featuredItem} type={featuredItem?.type || 'movie'} isLoading={!featuredItem} />}
    >
        <div className="space-y-6 md:space-y-8 lg:space-y-10 animate-in fade-in duration-200 ease-out">
          {heroRow && (
            <ConfigRow
              config={heroRow.config}
              initialItems={heroRow.items}
              customItems={heroRow.customItems}
              droppedIds={heroRow.droppedIds}
              onDataLoaded={handleHeroDataLoaded}
              isPriorityRow={true}
            />
          )}

          {contentRows.map((row) => (
            <ConfigRow
              key={row.config.id}
              config={row.config}
              initialItems={row.items}
              customItems={row.customItems}
              droppedIds={row.droppedIds}
            />
          ))}

          <UserContentRows />
        </div>
    </ContentPageLayout>
  )
}
