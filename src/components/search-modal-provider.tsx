"use client"

import React, {
    createContext, useContext, useState, useEffect,
    useRef, useMemo, useCallback
} from "react"
import { createPortal } from "react-dom"

import { Search, Loader2, Sparkles, Film, X, History, ChevronLeft } from "lucide-react"
import { sileo } from "@/lib/custom-toast"

import { useAuth } from "@/components/auth-provider"
import { useMediaModal } from "@/components/media-modal-provider"
import { usePanel } from "@/components/panel-provider"
import { BackButton } from "@/components/ui/back-button"
import { MediaCard } from "@/components/media-card"
import { LatestSearches } from "./search/latest-searches"
import { AiResponseCard } from "./search/ai-response-card"
import { EntityProfileCard } from "./search/entity-profile-card"
import { SearchEmptyState } from "./search/search-empty-state"
import { AutocompleteDropdown } from "./search/autocomplete-dropdown"
import { SearchSkeleton } from "./search/search-skeleton"
import { SectionHeader } from "./search/section-header"
import { api } from "@/lib/api"
import { cn } from "@/lib/utils"
import { traceAction } from "@/components/activity-tracker"
import { MovieMetadata } from "@/types/movie"
import { trackEvent } from "@/lib/analytics"

// --- TYPES ---
interface SearchResponse {
    matches: MovieMetadata[]
    items?: MovieMetadata[]
    entity?: {
        id: number
        name: string
        profilePath: string | null
        knownFor: string
        biography: string
    }
    message?: string
    error_type?: 'safety_violation' | string
    metadata?: {
        intent: 'vibe' | 'entity' | 'scout'
        refined_query?: string
        hydration_errors?: string[]
        source?: string
        model?: string
        used_google?: boolean
        used_exa?: boolean
        answer?: string
    }
}

interface SearchModalContextType {
    isOpen: boolean
    openSearch: () => void
    closeSearch: () => void
    triggerRef: React.RefObject<HTMLButtonElement | null>
}

interface RawMediaItem {
    id: number
    title?: string
    name?: string
    original_title?: string
    original_name?: string
    overview?: string
    posterPath?: string | null
    poster_path?: string | null
    profile_path?: string | null
    backdropPath?: string | null
    backdrop_path?: string | null
    media_type?: string
    type?: string
    mediaType?: string
    release_date?: string
    first_air_date?: string
    releaseDate?: string
    vote_average?: number
    voteAverage?: number
    vote_count?: number
    popularity?: number
    genres?: Array<{ id: number; name: string }>
    adult?: boolean
}

const mapToMedia = (itemRaw: unknown): MovieMetadata => {
    const item = itemRaw as RawMediaItem
    return {
        id: item.id,
        title: item.title || item.name || "Untitled",
        originalTitle: item.original_title || item.original_name || "Untitled",
        overview: item.overview || "",
        posterPath: item.posterPath || item.poster_path || item.profile_path || null,
        backdropPath: item.backdropPath || item.backdrop_path || null,
        type: (item.media_type === 'tv' || item.type === 'tv' || item.mediaType === 'tv') ? 'tv' : 'movie',
        releaseDate: item.release_date || item.first_air_date || item.releaseDate || "",
        voteAverage: item.vote_average || item.voteAverage || 0,
        voteCount: item.vote_count || 0,
        popularity: item.popularity || 0,
        genres: (item.genres || []) as Array<{ id: number; name: string }>,
        adult: item.adult ?? false
    }
}

const SAFETY_BLOCKLIST = [
    'porn', 'sex', 'nsfw', 'xxx', 'hentai', 'gore', 'suicide', 'kill myself',
    'hack', 'exploit', 'threat', 'bomb', 'terrorist', 'drug', 'cocaine', 'heroin',
    'nude', 'naked', 'erotic'
]

function useDebounce<T>(value: T, delay: number): T {
    const [debouncedValue, setDebouncedValue] = useState<T>(value)
    useEffect(() => {
        const timer = setTimeout(() => setDebouncedValue(value), delay)
        return () => clearTimeout(timer)
    }, [value, delay])
    return debouncedValue
}

// ─── Context ──────────────────────────────────────────────────────────────────

const SearchModalContext = createContext<SearchModalContextType | undefined>(undefined)

export function SearchModalProvider({ children }: { children: React.ReactNode }) {
    const { activePanel, openPanel, closePanel } = usePanel()
    const isOpen = activePanel === 'search'
    const triggerRef = useRef<HTMLButtonElement>(null)

    const openSearch = useCallback(() => {
        if (isOpen) {
            closePanel()
        } else {
            openPanel('search')
        }
    }, [isOpen, openPanel, closePanel])

    const closeSearch = useCallback(() => {
        if (isOpen) closePanel()
    }, [isOpen, closePanel])

    return (
        <SearchModalContext.Provider value={{ isOpen, openSearch, closeSearch, triggerRef }}>
            {children}
            <SearchPanel isOpen={isOpen} onClose={closeSearch} />
        </SearchModalContext.Provider>
    )
}

export function useSearchModal() {
    const context = useContext(SearchModalContext)
    if (context === undefined) {
        throw new Error("useSearchModal must be used within a SearchModalProvider")
    }
    return context
}

// ─── Portal Panel ─────────────────────────────────────────────────────────────

function SearchPanel({
    isOpen,
    onClose,
}: {
    isOpen: boolean
    onClose: () => void
}) {
    const containerRef = useRef<HTMLDivElement>(null)
    const modalRef = useRef<HTMLDivElement>(null)
    const backdropOverlayRef = useRef<HTMLDivElement>(null)
    const [isMobile, setIsMobile] = useState(false)

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768)
        checkMobile()
        window.addEventListener('resize', checkMobile)
        return () => window.removeEventListener('resize', checkMobile)
    }, [])

    // Escape key
    useEffect(() => {
        const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
        if (isOpen) window.addEventListener("keydown", handler)
        return () => window.removeEventListener("keydown", handler)
    }, [isOpen, onClose])



    if (typeof document === 'undefined') return null

    const target = document.getElementById('hprime-drawer-content')
    if (!target) return null

    return createPortal(
        <div className={isOpen ? "contents" : "hidden"}>
            {/* Back Button */}
            <BackButton onClick={onClose} label="Close" />

            <SearchPanelInner onClose={onClose} isMobile={isMobile} />
        </div>,
        target
    )
}

// ─── Inner Content ────────────────────────────────────────────────────────────

function SearchPanelInner({ onClose, isMobile }: { onClose: () => void; isMobile: boolean }) {
    const { user } = useAuth()
    const mediaModal = useMediaModal()

    const [query, setQuery] = useState("")
    const [results, setResults] = useState<SearchResponse | null>(null)
    const [isSearching, setIsSearching] = useState(false)
    const [suggestions, setSuggestions] = useState<MovieMetadata[]>([])
    const [showSuggestions, setShowSuggestions] = useState(false)
    const [isFocused, setIsFocused] = useState(false)
    const [trendingChips, setTrendingChips] = useState<{ text: string; type: 'title' | 'query' }[]>([])
    const [activeTab, setActiveTab] = useState<'search' | 'chat'>('search')
    const [searchHistory, setSearchHistory] = useState<string[]>([])

    useEffect(() => {
        try {
            const historyJson = localStorage.getItem('hprime_search_history')
            if (historyJson) {
                const history = JSON.parse(historyJson)
                if (Array.isArray(history)) setSearchHistory(history)
            }
        } catch {
            // silent fail
        }
    }, [])

    const clearHistory = () => {
        try {
            localStorage.removeItem('hprime_search_history')
            setSearchHistory([])
        } catch {
            // silent fail
        }
    }

    const containerRef = useRef<HTMLDivElement>(null)
    const inputRef = useRef<HTMLInputElement>(null)
    const queryRef = useRef(query)

    useEffect(() => { queryRef.current = query }, [query])

    const debouncedQuery = useDebounce(query, 500)

    // Placeholders
    const chatPlaceholders = useMemo(() => [
        "Ask AI… e.g. 'mind-bending sci-fi'",
        "Suggest a 90s comedy",
        "Movies similar to The Matrix",
        "Good family movie for tonight?",
    ], [])

    const standardPlaceholders = useMemo(() => [
        "Search 'Inception'…",
        "Find 'Christopher Nolan'",
        "Search movies, people…",
        "Find 'Top Gun: Maverick'",
    ], [])

    const activePlaceholders = activeTab === 'chat' ? chatPlaceholders : standardPlaceholders
    const [currentPlaceholder, setCurrentPlaceholder] = useState(0)

    useEffect(() => { setCurrentPlaceholder(0) }, [activeTab])

    // Animated placeholder cycling
    useEffect(() => {
        if (isFocused) return
        const id = setInterval(() => {
            setCurrentPlaceholder(p => (p + 1) % activePlaceholders.length)
        }, 3000)
        return () => clearInterval(id)
    }, [activePlaceholders.length, isFocused])

    // Auto-focus — desktop only; on mobile the keyboard causes a resize that
    // would re-trigger the GSAP animation (the "double appear" bug).
    useEffect(() => {
        if (isMobile) return
        const t = setTimeout(() => inputRef.current?.focus(), 120)
        return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // Fetch trending chips
    const fetchTrending = useCallback(async () => {
        try {
            const baseUrl = process.env.NEXT_PUBLIC_SEARCH_WORKER_URL || 'https://search.hprime.xyz'
            const headers: Record<string, string> = { Accept: 'application/json' }
            if (user?.email) headers['X-User-Email'] = user.email
            const controller = new AbortController()
            const tid = setTimeout(() => controller.abort(), 5000)
            const res = await fetch(`${baseUrl}/search/trending?t=${Date.now()}`, { headers, signal: controller.signal })
            clearTimeout(tid)
            if (res.ok) {
                const data = await res.json()
                if (Array.isArray(data)) setTrendingChips(data)
            }
        } catch { /* silent */ }
    }, [user?.email])

    useEffect(() => {
        if (!results && !isSearching) fetchTrending()
    }, [results, isSearching, fetchTrending])

    // Autocomplete suggestions
    useEffect(() => {
        const fetch = async () => {
            if (debouncedQuery.length < 2 || activeTab === 'chat') {
                setSuggestions([])
                return
            }
            try {
                const res = await api.get('/search/multi', { params: { query: debouncedQuery } })
                setSuggestions((res.data?.results || []).slice(0, 5).map((i: unknown) => mapToMedia(i)))
            } catch { /* silent */ }
        }
        fetch()
    }, [debouncedQuery, activeTab])

    const performSearch = async (term: string, modeOverride?: 'library' | 'agent') => {
        if (!term.trim()) return
        const lower = term.toLowerCase()
        if (SAFETY_BLOCKLIST.some(t => lower.includes(t))) {
            sileo.error({ title: "Safety Protocol Active", description: "Prohibited content detected.", duration: 5000 })
            return
        }

        // Save to search history
        try {
            const historyJson = localStorage.getItem('hprime_search_history')
            let history: string[] = historyJson ? JSON.parse(historyJson) : []
            if (!Array.isArray(history)) history = []
            history = [term, ...history.filter(x => x !== term)].slice(0, 10)
            localStorage.setItem('hprime_search_history', JSON.stringify(history))
            setSearchHistory(history)
        } catch {
            // silent fail
        }

        setIsSearching(true)
        setShowSuggestions(false)
        setResults(null)

        const effectiveMode = modeOverride || (activeTab === 'search' ? 'library' : 'agent')
        traceAction('Search Performed', { query: term, mode: effectiveMode })
        
        trackEvent('Performed Search', { query: term, mode: effectiveMode })

        try {
            const res = await api.post("/search/agent", { query: term, mode: effectiveMode }, {
                headers: user?.email ? { "X-User-Email": user.email } : {}
            })
            if (res.data) {
                if (res.data.error_type === 'safety_violation') {
                    sileo.error({ title: "Network Refusal", description: res.data.message || "Safety protocol triggered.", duration: 5000 })
                    setResults(null)
                    return
                }
                setResults({
                    matches: ((res.data.matches || []) as unknown[]).map(mapToMedia),
                    items: ((res.data.items || []) as unknown[]).map(mapToMedia),
                    message: res.data.message as string,
                    metadata: res.data.metadata as SearchResponse['metadata'],
                    error_type: res.data.error_type as SearchResponse['error_type'],
                })
            }
        } catch {
            try {
                const fallback = await api.get('/search/multi', { params: { query: term } })
                const rows = fallback.data?.results || []
                if (rows.length > 0) {
                    setResults({
                        matches: (rows as unknown[]).map(mapToMedia),
                        items: [],
                        message: "AI offline — showing standard results.",
                        metadata: { intent: 'scout' },
                    })
                    sileo.info({ title: "Standard Search", description: "AI temporarily unavailable.", duration: 3000 })
                } else {
                    setResults({ matches: [], items: [] })
                }
            } catch {
                sileo.error({ title: "Search Failed", description: "Check your connection." })
            }
        } finally {
            setIsSearching(false)
        }
    }

    const handleSearch = (e: React.FormEvent) => { e.preventDefault(); performSearch(query) }

    const handleChipClick = (chip: { text: string; type: 'title' | 'query' }) => {
        setQuery(chip.text)
        const mode = chip.type === 'title' ? 'library' : 'agent'
        setActiveTab(mode === 'library' ? 'search' : 'chat')
        performSearch(chip.text, mode)
    }

    const handleMediaClick = (item: MovieMetadata) => {
        onClose()
        const mediaType = item.type === 'tv' ? 'tv' : 'movie'
        mediaModal.openModal(item.id, mediaType, {
            id: item.id,
            title: item.title,
            overview: item.overview || "",
            posterPath: item.posterPath || null,
            backdropPath: item.backdropPath || null,
            voteAverage: item.voteAverage || 0,
            releaseDate: item.releaseDate || "",
            genres: item.genres || []
        })
    }

    return (
        <>
            {/* Header Area & Tabs inside Card */}
            <div className="max-w-6xl mx-auto w-full px-4 sm:px-8 md:px-[5vw] pt-6 pb-2 shrink-0">
                <div className="relative flex items-center justify-center gap-8 border-b border-white/5 pb-1">
                    <button
                        type="button"
                        onClick={() => { setActiveTab('search'); inputRef.current?.focus() }}
                        className={cn(
                            "text-xs sm:text-[13px] font-extrabold uppercase tracking-widest transition-all pb-2.5 cursor-pointer outline-none relative z-10",
                            activeTab === 'search' ? "text-zinc-200" : "text-white/35 hover:text-white/60"
                        )}
                    >
                        Search Catalog
                    </button>
                    <button
                        type="button"
                        onClick={() => { setActiveTab('chat'); inputRef.current?.focus() }}
                        className={cn(
                            "text-xs sm:text-[13px] font-extrabold uppercase tracking-widest transition-all pb-2.5 cursor-pointer outline-none flex items-center gap-1.5 relative z-10",
                            activeTab === 'chat' ? "text-zinc-200" : "text-white/35 hover:text-white/60"
                        )}
                    >
                        <Sparkles className="w-3.5 h-3.5 opacity-60" />
                        AI Agent
                    </button>
                    <div
                        className={cn(
                            "absolute bottom-0 h-0.5 bg-red-650 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                            activeTab === 'search'
                                ? "w-[124px] translate-x-[-68px]"
                                : "w-[88px] translate-x-[68px]"
                        )}
                    />
                </div>
            </div>

            {/* ── Search Input ── */}
            <div className="relative shrink-0 flex bg-transparent max-w-6xl mx-auto w-full px-4 sm:px-8 md:px-[5vw] py-4" ref={containerRef}>
                <div className="w-full max-w-2xl relative">
                    <form
                        onSubmit={handleSearch}
                        className="relative"
                    >
                        <div className="relative flex items-center bg-zinc-900 border border-white/5 focus-within:border-white/20 transition-all rounded-xl px-4 py-3">
                            <div className="text-white/30 pointer-events-none mr-3 shrink-0">
                                <Search className="w-4 h-4" />
                            </div>
                            <input
                                ref={inputRef}
                                id="search-query-input"
                                name="searchQuery"
                                type="text"
                                maxLength={80}
                                placeholder={activeTab === 'chat' ? "Ask the AI anything..." : "Search movies, TV shows, genres..."}
                                className={cn(
                                    "w-full bg-transparent focus:outline-none text-white font-medium text-sm placeholder:text-white/20",
                                    results && "cursor-pointer text-white/50 hover:text-white transition-colors"
                                )}
                                value={query}
                                readOnly={!!results}
                                onClick={() => {
                                    if (results) {
                                        setResults(null)
                                        setTimeout(() => {
                                            inputRef.current?.focus()
                                        }, 20)
                                    }
                                }}
                                onChange={e => { setQuery(e.target.value); setShowSuggestions(true) }}
                                onFocus={() => { setShowSuggestions(true); setIsFocused(true) }}
                                onBlur={() => setIsFocused(false)}
                            />

                            {/* Controls */}
                            <div className="flex items-center gap-2 shrink-0 ml-2">
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => { setQuery(""); setResults(null) }}
                                        className="p-1 rounded-xl hover:bg-white/10 text-white/30 hover:text-white transition-colors"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}

                                <div className="w-px h-4 bg-white/10 mx-0.5" />

                                <button
                                    type="submit"
                                    className="h-8 px-4 bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-1 transition-all duration-200 active:scale-95 cursor-pointer"
                                >
                                    {isSearching ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        "Search"
                                    )}
                                </button>
                            </div>
                        </div>
                    </form>

                    {/* Autocomplete */}
                    <AutocompleteDropdown
                        activeTab={activeTab}
                        showSuggestions={showSuggestions}
                        suggestions={suggestions}
                        onSelectSuggestion={(t, mode) => {
                            setQuery(t)
                            performSearch(t, mode)
                            setShowSuggestions(false)
                        }}
                    />
                </div>
            </div>

            {/* ── Scrollable Results ── */}
            <div className="flex-1 overflow-y-auto scrollbar-none px-4 sm:px-8 md:px-[5vw] py-6 space-y-6 max-w-6xl mx-auto w-full">

                {/* Loading */}
                {isSearching && (
                    <div className="py-3">
                        <SearchSkeleton />
                    </div>
                )}

                {/* Search History */}
                {!results && !isSearching && searchHistory.length > 0 && (
                    <div className="pt-3 w-full">
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                                <History className="w-4 h-4 text-white/60" />
                                <h3 className="text-white font-extrabold text-sm sm:text-base uppercase tracking-wider drop-shadow-sm">Recent Searches</h3>
                            </div>
                            <button
                                onClick={clearHistory}
                                className="text-[10px] text-white/30 hover:text-white transition-colors uppercase tracking-wider font-bold cursor-pointer bg-transparent border-0 outline-none"
                            >
                                Clear All
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-2.5 justify-start">
                            {searchHistory.slice(0, 6).map((term, i) => (
                                <button
                                    key={`hist-${i}`}
                                    onClick={() => {
                                        setQuery(term)
                                        performSearch(term)
                                    }}
                                    className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-xs text-white/60 hover:text-white transition-all duration-200 active:scale-95 flex items-center gap-1.5 cursor-pointer"
                                >
                                    <span>{term}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Trending chips / empty state */}
                {!results && !isSearching && trendingChips.length > 0 && (
                    <div className="pt-1">
                        <LatestSearches trendingChips={trendingChips} onChipClick={handleChipClick} />
                    </div>
                )}

                {/* Results */}
                {results && !isSearching && (
                    <div className="space-y-4 pt-1">

                        {/* AI message */}
                        {activeTab === 'chat' && results.message && (
                            <AiResponseCard message={results.message} metadata={results.metadata} />
                        )}

                        {/* Person */}
                        {results.entity && (
                            <EntityProfileCard entity={results.entity} />
                        )}

                        {/* Catalog matches */}
                        {results.matches.length > 0 && (
                            <div className="space-y-2">
                                <SectionHeader
                                    title={activeTab === 'chat' ? "Curated Matches" : "Catalog Matches"}
                                    icon={activeTab === 'chat' ? Sparkles : Film}
                                    colorClass={activeTab === 'chat' ? "text-red-400" : "text-white/50"}
                                />
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                                    {results.matches.slice(0, 12).map(item => (
                                        <MediaCard
                                            key={item.id}
                                            data={item}
                                            onClick={() => handleMediaClick(item)}
                                            showTypeBadge
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* AI extra items */}
                        {activeTab === 'chat' && results.items && results.items.length > 0 && (
                            <div className="space-y-2">
                                <SectionHeader title="Explore Also" icon={Sparkles} colorClass="text-red-400/70" />
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                                    {results.items.slice(0, 6).map(item => (
                                        <MediaCard
                                            key={item.id}
                                            data={item}
                                            onClick={() => handleMediaClick(item)}
                                            showTypeBadge
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Empty */}
                        {results.matches.length === 0 && (!results.items || results.items.length === 0) && (
                            <SearchEmptyState
                                query={query}
                                activeTab={activeTab}
                                onAskCurator={() => { setActiveTab('chat'); performSearch(query, 'agent') }}
                            />
                        )}
                    </div>
                )}
            </div>
        </>
    )
}
