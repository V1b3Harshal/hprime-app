"use client"

import React, {
    createContext, useContext, useState, useEffect,
    useRef, useCallback
} from "react"
import { createPortal } from "react-dom"
import { Search, Loader2, Sparkles, X, History, Film, User, AlertCircle, ArrowRight, Command, Flame } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { useMediaModal } from "@/components/media-modal-provider"
import { MediaCard } from "@/components/media-card"
import { Skeleton } from "@/components/ui/skeleton"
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
    if (!context) {
        throw new Error("useSearchModal must be used within a SearchModalProvider")
    }
    return context
}

const HISTORY_STORAGE_KEY = "hprime_search_history_v2"

export function SearchModalProvider({ children }: { children: React.ReactNode }) {
    const [isOpen, setIsOpen] = useState(false)
    const [query, setQuery] = useState("")
    const [searchMode, setSearchMode] = useState<"library" | "agent">("library")
    
    const [isLoading, setIsLoading] = useState(false)
    const [hasSearched, setHasSearched] = useState(false)
    const [results, setResults] = useState<MovieMetadata[]>([])
    const [aiMessage, setAiMessage] = useState<string | null>(null)
    const [entity, setEntity] = useState<EntityData | null>(null)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    const [history, setHistory] = useState<string[]>([])
    
    const triggerRef = useRef<HTMLButtonElement | null>(null)
    const inputRef = useRef<HTMLInputElement | null>(null)
    const modalRef = useRef<HTMLDivElement | null>(null)

    const { user } = useAuth()
    const mediaModal = useMediaModal()

    // Load initial search history from localStorage & backend
    useEffect(() => {
        try {
            const saved = localStorage.getItem(HISTORY_STORAGE_KEY)
            if (saved) {
                setHistory(JSON.parse(saved))
            }
        } catch { /* ignore */ }

        if (user) {
            api.get('/search/trending').then(res => {
                if (Array.isArray(res.data) && res.data.length > 0) {
                    const fetchedQueries = res.data.map((h: any) => typeof h === 'string' ? h : h.text).filter(Boolean)
                    if (fetchedQueries.length > 0) {
                        setHistory(prev => Array.from(new Set([...fetchedQueries, ...prev])).slice(0, 10))
                    }
                }
            }).catch(() => {})
        }
    }, [user])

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

    const openSearch = useCallback(() => {
        haptics.medium()
        setIsOpen(true)
        trackEvent('Open Search Modal')
    }, [])

    const closeSearch = useCallback(() => {
        haptics.light()
        setIsOpen(false)
    }, [])

    // Focus input on open
    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => {
                inputRef.current?.focus()
            }, 100)
            return () => clearTimeout(timer)
        }
    }, [isOpen])

    // Keyboard shortcuts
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

    // Perform Search
    const executeSearch = useCallback(async (searchQuery?: string, overrideMode?: "library" | "agent") => {
        const term = (searchQuery !== undefined ? searchQuery : query).trim()
        if (!term) return

        const modeToUse = overrideMode || searchMode

        haptics.light()
        setIsLoading(true)
        setHasSearched(true)
        setErrorMsg(null)
        setAiMessage(null)
        setEntity(null)
        saveToHistory(term)

        trackEvent('Execute Search', { query: term, mode: modeToUse })

        try {
            const response = await api.post('/search/agent', {
                query: term,
                mode: modeToUse
            })

            const data = response.data

            if (data?.error_type === 'safety_block' || data?.error === 'Safety Violation') {
                setErrorMsg(data.message || 'Search query contains prohibited terms.')
                setResults([])
                return
            }

            if (data?.message) {
                setAiMessage(data.message)
            }

            if (data?.type === 'entity' && data?.entity) {
                setEntity({
                    id: data.entity.id,
                    name: data.entity.name,
                    profilePath: data.entity.profilePath || data.entity.profile_path,
                    knownFor: data.entity.knownFor || data.entity.known_for,
                    biography: data.entity.biography
                })
            }

            const rawItems = data?.matches || data?.items || []
            const mapped = rawItems.map(mapToMedia)
            setResults(mapped)
        } catch (err: any) {
            console.error("Search failed, trying direct multi-search fallback:", err)
            try {
                const fallback = await api.get('/search/multi', { params: { query: term } })
                const rawItems = fallback.data?.results || fallback.data || []
                setResults(rawItems.map(mapToMedia))
            } catch (fallbackErr) {
                console.error("Fallback search failed:", fallbackErr)
                setErrorMsg("Failed to fetch search results. Please check your network connection.")
                setResults([])
            }
        } finally {
            setIsLoading(false)
        }
    }, [query, searchMode, saveToHistory])

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        executeSearch()
    }

    const handleHistoryClick = (term: string) => {
        setQuery(term)
        executeSearch(term)
    }

    const handleMediaClick = (item: MovieMetadata) => {
        haptics.light()
        if (mediaModal) {
            mediaModal.openModal(item.id, item.type as "movie" | "tv")
        }
    }

    return (
        <SearchModalContext.Provider value={{ isOpen, openSearch, closeSearch, triggerRef }}>
            {children}
            {isOpen && createPortal(
                <div 
                    ref={modalRef}
                    className="fixed inset-0 z-[99999] flex flex-col bg-gradient-to-b from-zinc-950/95 via-black/98 to-black backdrop-blur-3xl overflow-hidden select-none animate-in fade-in duration-200"
                >
                    {/* Ambient Glow Orbs */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-64 bg-gradient-to-r from-red-600/10 via-amber-500/10 to-transparent blur-3xl pointer-events-none rounded-full" />

                    {/* Header Controls */}
                    <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-3 flex flex-col gap-4">
                        
                        {/* Top bar: Minimalist Close Button */}
                        <div className="flex items-center justify-between">
                            <button
                                type="button"
                                onClick={closeSearch}
                                className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-all text-xs font-medium border-none cursor-pointer active:scale-95 backdrop-blur-md"
                            >
                                <X className="w-3.5 h-3.5" />
                                <span>Close</span>
                            </button>

                            <div className="hidden sm:flex items-center gap-1.5 text-white/30 text-xs font-medium">
                                <Command className="w-3 h-3" />
                                <span>K to open</span>
                                <span className="mx-1">•</span>
                                <kbd className="px-1.5 py-0.5 rounded bg-zinc-800/80 text-white/60 text-[10px] font-mono">ESC</kbd>
                                <span>to exit</span>
                            </div>
                        </div>

                        {/* Impeccable Search Input Bar */}
                        <form onSubmit={handleFormSubmit} className="relative w-full">
                            <div className="relative flex items-center w-full bg-zinc-900/90 hover:bg-zinc-900 border border-white/5 focus-within:border-red-500/40 rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.8)] focus-within:shadow-[0_0_30px_rgba(220,38,38,0.2)] transition-all duration-300 p-1.5">
                                <div className="pl-3.5 pr-1 text-white/40 flex items-center justify-center pointer-events-none">
                                    {isLoading ? (
                                        <Loader2 className="w-5 h-5 animate-spin text-red-500" />
                                    ) : (
                                        <Search className="w-5 h-5 text-white/50" />
                                    )}
                                </div>

                                <input
                                    ref={inputRef}
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder={searchMode === "agent" ? "Describe a movie vibe or storyline..." : "Search movies, TV series, actors..."}
                                    className="w-full bg-transparent border-none text-white text-sm sm:text-base placeholder:text-white/30 focus:outline-none px-2.5 py-2.5 font-sans tracking-wide"
                                />

                                {/* AI Toggle Icon inside input */}
                                <button
                                    type="button"
                                    onClick={() => {
                                        haptics.light()
                                        const nextMode = searchMode === "library" ? "agent" : "library"
                                        setSearchMode(nextMode)
                                        if (query.trim()) executeSearch(query, nextMode)
                                    }}
                                    title={searchMode === "agent" ? "AI Vibe Mode Active" : "Switch to AI Vibe Mode"}
                                    className={cn(
                                        "p-2 rounded-xl transition-all cursor-pointer border-none flex items-center gap-1.5 text-xs font-semibold shrink-0 mr-1 active:scale-95",
                                        searchMode === "agent"
                                            ? "bg-red-500/20 text-red-400 border border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.2)]"
                                            : "text-white/30 hover:text-white/70 bg-transparent"
                                    )}
                                >
                                    <Sparkles className={cn("w-4 h-4", searchMode === "agent" ? "text-amber-400 animate-pulse" : "")} />
                                    {searchMode === "agent" && <span className="hidden sm:inline text-xs">AI Vibe</span>}
                                </button>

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
                                            inputRef.current?.focus()
                                        }}
                                        className="p-1.5 text-white/40 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer border-none bg-transparent mr-1"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                )}

                                <button
                                    type="submit"
                                    disabled={!query.trim() || isLoading}
                                    className="px-4.5 py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:hover:bg-red-600 text-white text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer border-none flex items-center gap-1.5 shrink-0 shadow-lg shadow-red-600/30 active:scale-95"
                                >
                                    <span>Search</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Content Scrollable Area */}
                    <div className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 overflow-y-auto scrollbar-none pb-16">
                        
                        {/* Error Alert */}
                        {errorMsg && (
                            <div className="w-full my-4 p-4 rounded-2xl bg-red-950/40 border border-red-500/20 text-red-400 text-sm flex items-center gap-3 backdrop-blur-xl shadow-xl">
                                <AlertCircle className="w-5 h-5 shrink-0" />
                                <span>{errorMsg}</span>
                            </div>
                        )}

                        {/* Recent Search Chips */}
                        {!hasSearched && history.length > 0 && (
                            <div className="mt-4 flex flex-col gap-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 text-white/40 text-xs font-semibold uppercase tracking-wider">
                                        <History className="w-3.5 h-3.5 text-white/40" />
                                        <span>Recent Searches</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={clearHistory}
                                        className="text-xs text-white/30 hover:text-red-400 transition-colors cursor-pointer border-none bg-transparent"
                                    >
                                        Clear History
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {history.map((term, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => handleHistoryClick(term)}
                                            className="px-3.5 py-1.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-white/5 text-white/80 hover:text-white text-xs font-medium transition-all cursor-pointer flex items-center gap-2 active:scale-95 shadow-sm"
                                        >
                                            <span>{term}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* AI Vibe Response Banner */}
                        {aiMessage && (
                            <div className="my-4 p-4.5 rounded-2xl bg-zinc-900/80 border border-white/5 shadow-2xl backdrop-blur-xl flex items-start gap-3.5">
                                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 shrink-0 mt-0.5 border border-amber-500/20">
                                    <Sparkles className="w-4 h-4" />
                                </div>
                                <div className="text-white/80 text-xs sm:text-sm leading-relaxed font-sans">
                                    {aiMessage}
                                </div>
                            </div>
                        )}

                        {/* Entity / Actor Spotlight Card */}
                        {entity && (
                            <div className="my-4 p-4 sm:p-5 rounded-2xl bg-zinc-900/80 border border-white/5 shadow-2xl backdrop-blur-xl flex items-center gap-4.5">
                                {entity.profilePath ? (
                                    <img
                                        src={`https://image.tmdb.org/t/p/w185${entity.profilePath}`}
                                        alt={entity.name}
                                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0 shadow-lg border border-white/10"
                                    />
                                ) : (
                                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-zinc-800 border border-white/10 flex items-center justify-center shrink-0 text-white/40">
                                        <User className="w-8 h-8" />
                                    </div>
                                )}
                                <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-white font-bold text-base sm:text-lg">{entity.name}</h3>
                                        <span className="px-2 py-0.5 rounded-md bg-white/10 text-white/70 text-[10px] font-semibold tracking-wide uppercase">Actor</span>
                                    </div>
                                    {entity.knownFor && (
                                        <p className="text-white/50 text-xs sm:text-sm">{entity.knownFor}</p>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Loading Skeleton Grid */}
                        {isLoading && (
                            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                                {[...Array(12)].map((_, i) => (
                                    <div key={i} className="aspect-[2/3] w-full rounded-[14px] sm:rounded-[18px] overflow-hidden bg-zinc-900/60 border border-white/5 animate-pulse">
                                        <Skeleton className="w-full h-full bg-zinc-900" />
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Results Grid */}
                        {!isLoading && hasSearched && results.length > 0 && (
                            <div className="mt-4 flex flex-col gap-3">
                                <div className="flex items-center justify-between text-white/40 text-xs font-semibold uppercase tracking-wider">
                                    <span>Found {results.length} Results</span>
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
                            <div className="mt-20 flex flex-col items-center justify-center text-center p-8">
                                <div className="w-16 h-16 rounded-full bg-zinc-900/80 border border-white/5 flex items-center justify-center text-white/30 mb-4 shadow-xl">
                                    <Film className="w-8 h-8" />
                                </div>
                                <h3 className="text-white font-bold text-lg mb-1">No Results Found</h3>
                                <p className="text-white/40 text-sm max-w-sm">
                                    We couldn't find anything matching "{query}". Try checking for typos or tap the Sparkles AI icon for descriptive queries.
                                </p>
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </SearchModalContext.Provider>
    )
}
