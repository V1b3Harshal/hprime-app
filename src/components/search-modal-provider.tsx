"use client"

import React, {
    createContext, useContext, useState, useEffect,
    useRef, useCallback
} from "react"
import { Search, Loader2, Sparkles, X, History, Film, User, AlertCircle, ArrowRight } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { useMediaModal } from "@/components/media-modal-provider"
import { usePanel } from "@/components/panel-provider"
import { MediaCard } from "@/components/media-card"
import { Skeleton } from "@/components/ui/skeleton"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"
import { api } from "@/lib/api"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"
import { trackEvent } from "@/lib/analytics"
import { MovieMetadata } from "@/types/movie"

// --- TYPES ---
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

interface EntityData {
    id: number
    name: string
    profilePath?: string | null
    knownFor?: string
    biography?: string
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
        genres: item.genres || [],
        adult: item.adult || false
    }
}

const SearchModalContext = createContext<SearchModalContextType | undefined>(undefined)

export function useSearchModal() {
    const context = useContext(SearchModalContext)
    const { activePanel, openPanel, closePanel } = usePanel()

    if (!context) {
        return {
            isOpen: activePanel === 'search',
            openSearch: () => {
                haptics.medium()
                openPanel('search')
            },
            closeSearch: () => {
                haptics.light()
                closePanel()
            },
            triggerRef: { current: null }
        }
    }
    return context
}

const HISTORY_STORAGE_KEY = "hprime_search_history_v2"

export function SearchModalProvider({ children }: { children: React.ReactNode }) {
    const { activePanel, openPanel, closePanel: closeActivePanel } = usePanel()
    const isOpen = activePanel === 'search'

    const triggerRef = useRef<HTMLButtonElement | null>(null)

    const openSearch = useCallback(() => {
        haptics.medium()
        openPanel('search')
        trackEvent('Open Search Panel')
    }, [openPanel])

    const closeSearch = useCallback(() => {
        haptics.light()
        closeActivePanel()
    }, [closeActivePanel])

    // Keyboard shortcuts (Cmd+K / Escape)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault()
                if (isOpen) closeSearch()
                else openSearch()
            } else if (e.key === 'Escape' && isOpen) {
                closeSearch()
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [isOpen, openSearch, closeSearch])

    return (
        <SearchModalContext.Provider value={{ isOpen, openSearch, closeSearch, triggerRef }}>
            {children}
        </SearchModalContext.Provider>
    )
}

// ─── SearchContent: rendered directly inside UnifiedDrawerShell ─────────────────
export function SearchContent() {
    const { openSearch, closeSearch } = useSearchModal()
    const { activePanel, openPanel, closePanel } = usePanel()
    const { user } = useAuth()
    const mediaModal = useMediaModal()

    const [query, setQuery] = useState("")
    const [searchMode, setSearchMode] = useState<"library" | "agent">("library")
    const [isLoading, setIsLoading] = useState(false)
    const [hasSearched, setHasSearched] = useState(false)
    const [results, setResults] = useState<MovieMetadata[]>([])
    const [aiMessage, setAiMessage] = useState<string | null>(null)
    const [entity, setEntity] = useState<EntityData | null>(null)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [history, setHistory] = useState<string[]>([])
    const inputRef = useRef<HTMLInputElement | null>(null)

    // Automatically clear results and state when query becomes empty
    useEffect(() => {
        if (!query.trim()) {
            setHasSearched(false)
            setResults([])
            setAiMessage(null)
            setEntity(null)
            setErrorMsg(null)
        }
    }, [query])

    // Automatically reset all search state when search panel closes
    useEffect(() => {
        if (activePanel !== 'search') {
            setQuery("")
            setHasSearched(false)
            setResults([])
            setAiMessage(null)
            setEntity(null)
            setErrorMsg(null)
        }
    }, [activePanel])

    // Focus input when search panel opens
    useEffect(() => {
        if (activePanel === 'search') {
            const timer = setTimeout(() => {
                inputRef.current?.focus({ preventScroll: true })
            }, 200)
            return () => clearTimeout(timer)
        }
    }, [activePanel])

    // Load history on mount
    useEffect(() => {
        try {
            const saved = localStorage.getItem(HISTORY_STORAGE_KEY)
            if (saved) setHistory(JSON.parse(saved))
        } catch {}
        if (user) {
            api.get('/search/trending').then(res => {
                if (Array.isArray(res.data) && res.data.length > 0) {
                    const fetched = res.data.map((h: any) => typeof h === 'string' ? h : h.text).filter(Boolean)
                    if (fetched.length > 0) {
                        setHistory(prev => Array.from(new Set([...fetched, ...prev])).slice(0, 10))
                    }
                }
            }).catch(() => {})
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const saveToHistory = useCallback((term: string) => {
        const clean = term.trim()
        if (!clean || clean.length < 2) return
        setHistory(prev => {
            const next = [clean, ...prev.filter(item => item.toLowerCase() !== clean.toLowerCase())].slice(0, 10)
            try { localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next)) } catch {}
            return next
        })
    }, [])

    const clearHistory = useCallback(() => {
        haptics.light()
        setHistory([])
        try { localStorage.removeItem(HISTORY_STORAGE_KEY) } catch {}
    }, [])

    const executeSearch = useCallback(async (searchQuery?: string, overrideMode?: "library" | "agent") => {
        const term = (searchQuery !== undefined ? searchQuery : query).trim()
        if (!term) return
        const modeToUse = overrideMode || searchMode
        haptics.light()
        inputRef.current?.blur() // Dismiss software keyboard on search execution
        setIsLoading(true)
        setHasSearched(true)
        setErrorMsg(null)
        setAiMessage(null)
        setEntity(null)
        saveToHistory(term)
        trackEvent('Execute Search', { query: term, mode: modeToUse })
        try {
            const response = await api.post('/search/agent', { query: term, mode: modeToUse })
            const data = response.data
            if (data?.error_type === 'safety_block' || data?.error === 'Safety Violation') {
                setErrorMsg(data.message || 'Search query contains prohibited terms.')
                setResults([])
                return
            }
            if (data?.message) setAiMessage(data.message)
            if (data?.type === 'entity' && data?.entity) {
                setEntity({ id: data.entity.id, name: data.entity.name, profilePath: data.entity.profilePath || data.entity.profile_path, knownFor: data.entity.knownFor || data.entity.known_for, biography: data.entity.biography })
            }
            setResults((data?.matches || data?.items || []).map(mapToMedia))
        } catch {
            try {
                const fallback = await api.get('/search/multi', { params: { query: term } })
                setResults((fallback.data?.results || fallback.data || []).map(mapToMedia))
            } catch {
                setErrorMsg("Failed to fetch search results. Please check your network connection.")
                setResults([])
            }
        } finally {
            setIsLoading(false)
        }
    }, [query, searchMode, saveToHistory])

    const handleHistoryClick = (term: string) => { setQuery(term); executeSearch(term) }
    const handleFormSubmit = (e: React.FormEvent) => { e.preventDefault(); executeSearch() }
    const handleMediaClick = (item: MovieMetadata) => {
        haptics.light()
        inputRef.current?.blur()
        if (mediaModal) mediaModal.openModal(item.id, item.type as "movie" | "tv")
    }

    return (
        <div className="flex flex-col w-full h-full min-h-0 bg-zinc-950 text-white overflow-hidden font-sans">
            
            {/* Top Search Controls Bar */}
            <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-3 pb-2.5 flex flex-col gap-2 shrink-0 border-b border-white/5">
                {/* Drag / Dismiss Pill handle for mobile */}
                <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-1 cursor-pointer" onClick={closeSearch} />
                
                {/* Search Bar Container */}
                <form onSubmit={handleFormSubmit} className="relative w-full">
                    <div className="w-full rounded-2xl bg-[#121216]/95 border border-white/10 transition-colors p-1.5 shadow-2xl">
                        <div className="flex items-center w-full">
                            <div className="pl-3 pr-1 text-white/40 flex items-center justify-center pointer-events-none">
                                {isLoading ? (
                                    <Loader2 className="w-4 h-4 animate-spin text-white/70" />
                                ) : (
                                    <Search className="w-4 h-4 text-white/40" />
                                )}
                            </div>

                            <input
                                ref={inputRef}
                                type="text"
                                inputMode="search"
                                enterKeyHint="search"
                                autoComplete="off"
                                autoCorrect="off"
                                spellCheck={false}
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder={searchMode === "agent" ? "Describe a movie vibe, plot, or actor..." : "Search movies, TV series, actors..."}
                                className="w-full bg-transparent border-none text-white text-sm placeholder:text-white/30 focus:outline-none px-2 py-2 font-sans tracking-wide"
                            />

                            {/* Clear query 'X' button */}
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        haptics.light()
                                        setQuery("")
                                        setHasSearched(false)
                                        setResults([])
                                        setAiMessage(null)
                                        setEntity(null)
                                        setErrorMsg(null)
                                        inputRef.current?.focus()
                                    }}
                                    className="p-1.5 text-white/40 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer border-none bg-transparent mr-1"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}

                            {/* AI Mode Toggle Pill */}
                            <button
                                type="button"
                                onClick={() => {
                                    haptics.light()
                                    setSearchMode(prev => {
                                        const next = prev === "library" ? "agent" : "library"
                                        if (next === "library") {
                                            setAiMessage(null)
                                        }
                                        return next
                                    })
                                }}
                                title={searchMode === "agent" ? "AI Vibe Mode Active (Click to disable)" : "Enable AI Vibe Mode"}
                                className={cn(
                                    "p-1.5 rounded-lg transition-all cursor-pointer border flex items-center gap-1 text-xs font-semibold shrink-0 mr-1.5 active:scale-95",
                                    searchMode === "agent"
                                        ? "bg-amber-500/20 text-amber-400 border-amber-500/30 shadow-[0_0_12px_rgba(245,158,11,0.2)]"
                                        : "text-white/30 hover:text-white/70 bg-transparent border-transparent"
                                )}
                            >
                                <Sparkles className={cn("w-4 h-4", searchMode === "agent" ? "text-amber-400" : "")} />
                                <span className={cn("text-xs", searchMode === "agent" ? "text-amber-400" : "hidden sm:inline")}>
                                    {searchMode === "agent" ? "AI Vibe ON" : "AI"}
                                </span>
                            </button>

                            {/* Search Submit Button */}
                            <button
                                type="submit"
                                disabled={!query.trim() || isLoading}
                                className="shrink-0 rounded-xl bg-white text-black hover:bg-zinc-200 active:scale-95 transition-all cursor-pointer px-3.5 py-2 text-xs font-black uppercase tracking-wider border-none flex items-center gap-1.5 disabled:opacity-40"
                            >
                                <span>Search</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                </form>
            </div>

            {/* Content Scrollable Results — dismiss keyboard on scroll */}
            <div 
                onScroll={() => inputRef.current?.blur()}
                onTouchStart={() => inputRef.current?.blur()}
                className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-4 sm:px-6 overflow-y-auto overscroll-contain scrollbar-none pb-12"
            >
                
                {/* Error Alert */}
                {errorMsg && (
                    <AppleSquirclePanel
                        radius={14}
                        bgColor="rgba(69, 10, 10, 0.4)"
                        strokeWidth={0}
                        className="w-full my-3 p-4 border border-red-500/20 text-red-400 text-sm flex items-center gap-3"
                    >
                        <AlertCircle className="w-5 h-5 shrink-0" />
                        <span>{errorMsg}</span>
                    </AppleSquirclePanel>
                )}

                {/* Recent Searches */}
                {!hasSearched && history.length > 0 && (
                    <div className="mt-3 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-white/40 text-xs font-semibold uppercase tracking-wider">
                                <History className="w-3.5 h-3.5" />
                                <span>Recent Searches</span>
                            </div>
                            <button
                                type="button"
                                onClick={clearHistory}
                                className="text-xs text-white/30 hover:text-red-400 transition-colors cursor-pointer border-none bg-transparent"
                            >
                                Clear
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {history.map((term, idx) => (
                                <AppleSquirclePanel
                                    key={idx}
                                    radius={12}
                                    bgColor="rgba(255, 255, 255, 0.06)"
                                    strokeWidth={0}
                                    className="hover:bg-white/10 border border-white/5 active:scale-95 transition-all cursor-pointer"
                                >
                                    <button
                                        type="button"
                                        onClick={() => handleHistoryClick(term)}
                                        className="px-3.5 py-1.5 text-white/80 hover:text-white text-xs font-medium border-none bg-transparent cursor-pointer flex items-center gap-2"
                                    >
                                        <span>{term}</span>
                                    </button>
                                </AppleSquirclePanel>
                            ))}
                        </div>
                    </div>
                )}

                {/* AI Vibe Message Box */}
                {aiMessage && (
                    <AppleSquirclePanel
                        radius={16}
                        bgColor="rgba(18, 18, 22, 0.95)"
                        strokeWidth={0}
                        className="my-3 p-4 border border-white/5 flex items-start gap-3 shadow-xl"
                    >
                        <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 shrink-0 mt-0.5">
                            <Sparkles className="w-4 h-4" />
                        </div>
                        <div className="text-white/80 text-xs sm:text-sm leading-relaxed font-sans">
                            {aiMessage}
                        </div>
                    </AppleSquirclePanel>
                )}

                {/* Entity / Actor Spotlight */}
                {entity && (
                    <AppleSquirclePanel
                        radius={16}
                        bgColor="rgba(18, 18, 22, 0.95)"
                        strokeWidth={0}
                        className="my-3 p-4 border border-white/5 flex items-center gap-4 shadow-xl"
                    >
                        {entity.profilePath ? (
                            <img
                                src={`https://image.tmdb.org/t/p/w185${entity.profilePath}`}
                                alt={entity.name}
                                className="w-14 h-14 rounded-full object-cover shrink-0 border border-white/10"
                            />
                        ) : (
                            <div className="w-14 h-14 rounded-full bg-zinc-800 flex items-center justify-center shrink-0 text-white/40">
                                <User className="w-6 h-6" />
                            </div>
                        )}
                        <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-2">
                                <h3 className="text-white font-bold text-base">{entity.name}</h3>
                                <span className="px-2 py-0.5 rounded bg-white/10 text-white/70 text-[10px] font-semibold uppercase">Actor</span>
                            </div>
                            {entity.knownFor && (
                                <p className="text-white/50 text-xs">{entity.knownFor}</p>
                            )}
                        </div>
                    </AppleSquirclePanel>
                )}

                {/* Loading Skeletons using standard MediaCard */}
                {isLoading && (
                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                        {[...Array(12)].map((_, i) => (
                            <div key={i} className="aspect-[2/3] w-full">
                                <MediaCard isLoading={true} className="w-full h-full" />
                            </div>
                        ))}
                    </div>
                )}

                {/* Results Grid */}
                {!isLoading && hasSearched && results.length > 0 && (
                    <div className="mt-4 flex flex-col gap-3">
                        <div className="text-white/40 text-xs font-semibold uppercase tracking-wider">
                            Found {results.length} Results
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                            {results.map((item) => (
                                <div key={item.id} className="aspect-[2/3] w-full">
                                    <MediaCard
                                        data={item}
                                        className="w-full h-full"
                                        onClick={() => handleMediaClick(item)}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Empty Search Results */}
                {!isLoading && hasSearched && results.length === 0 && !errorMsg && (
                    <div className="mt-16 flex flex-col items-center justify-center text-center p-8">
                        <AppleSquirclePanel
                            radius={20}
                            bgColor="rgba(255, 255, 255, 0.04)"
                            strokeWidth={0}
                            className="w-14 h-14 flex items-center justify-center text-white/30 mb-3 border border-white/5"
                        >
                            <Film className="w-7 h-7" />
                        </AppleSquirclePanel>
                        <h3 className="text-white font-bold text-base mb-1">No Results Found</h3>
                        <p className="text-white/40 text-xs max-w-xs">
                            We couldn't find anything matching "{query}". Try checking for typos or tap the AI Sparkles icon.
                        </p>
                    </div>
                )}
            </div>
        </div>
    )
}
