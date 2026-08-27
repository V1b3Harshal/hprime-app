import * as React from "react"
import { SearchBar } from "@/components/atoms/search-bar"
import { PillChip } from "@/components/atoms/pill-chip"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { Badge } from "@/components/atoms/badge"
import { Button } from "@/components/atoms/button"
import { MediaPosterCard } from "@/components/molecules/media-poster-card"
import { useMediaModal } from "@/components/media-modal-provider"
import { MovieMetadata } from "@/types/movie"
import { ArrowLeft, User, Calendar, MapPin, Loader2 } from "lucide-react"
import { haptics } from "@/lib/haptics"
import { getTmdbImage } from "@/lib/image-utils"
import type { MediaItemDetail } from "@/components/media-detail-modal"

const POPULAR_SEARCH_CHIPS = [
    "Oppenheimer",
    "Christopher Nolan",
    "Severance",
    "Stranger Things",
    "Cillian Murphy",
    "Interstellar",
    "Breaking Bad",
]

interface PersonSummary {
    id: number
    name: string
    profilePath?: string | null
    knownFor?: string
}

interface PersonDetail {
    id: number
    name: string
    biography?: string
    birthday?: string | null
    placeOfBirth?: string | null
    knownFor?: string
    profilePath?: string | null
    works: MovieMetadata[]
}

export function SearchScreen() {
    const modal = useMediaModal()

    const [query, setQuery] = React.useState("")
    const [trendingCategories, setTrendingCategories] = React.useState<{
        trending: string[]
        people: string[]
        hits: string[]
    }>({
        trending: ["Oppenheimer", "Severance", "Stranger Things", "Bleach", "Spider-Man"],
        people: ["Christopher Nolan", "Cillian Murphy", "Brad Pitt", "Tom Holland", "Denis Villeneuve"],
        hits: ["Interstellar", "Breaking Bad", "The Dark Knight", "Game of Thrones", "Fight Club", "The Matrix", "Inception", "Dune"]
    })
    const [peopleResults, setPeopleResults] = React.useState<PersonSummary[]>([])
    const [movieResults, setMovieResults] = React.useState<MovieMetadata[]>([])
    const [tvResults, setTvResults] = React.useState<MovieMetadata[]>([])
    const [isLoading, setIsLoading] = React.useState(false)

    // Fetch live 24-hour categorized trending searches from edge worker
    React.useEffect(() => {
        fetch("https://search.hprime.xyz/search/trending")
            .then(res => res.json())
            .then(json => {
                if (json.status === "success" && json.categories) {
                    setTrendingCategories(json.categories)
                } else if (Array.isArray(json.data) && json.data.length > 0) {
                    setTrendingCategories(prev => ({ ...prev, trending: json.data }))
                }
            })
            .catch(() => {})
    }, [])

    // Active Person Profile View State
    const [activePerson, setActivePerson] = React.useState<PersonDetail | null>(null)
    const [isLoadingPerson, setIsLoadingPerson] = React.useState(false)
    const [isBioExpanded, setIsBioExpanded] = React.useState(false)
    const searchTimerRef = React.useRef<NodeJS.Timeout | null>(null)

    // Execute TMDB Search via Smart Search Edge Worker
    const executeSearch = React.useCallback(async (searchQuery: string) => {
        if (!searchQuery.trim()) {
            setPeopleResults([])
            setMovieResults([])
            setTvResults([])
            setIsLoading(false)
            return
        }

        setIsLoading(true)

        try {
            const resp = await fetch("https://search.hprime.xyz/search/agent", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-HPrime-Internal-Signature": "HPRIME_INTERNAL_EDGE_AUTH_2026_v9x7"
                },
                body: JSON.stringify({
                    query: searchQuery.trim(),
                    mode: "library"
                })
            })

            if (!resp.ok) throw new Error("Search failed")
            const json = await resp.json()

            // 1. Extract Person Matches (Famous Entities)
            const people: PersonSummary[] = []
            if (json.people && json.people.length > 0) {
                for (const p of json.people) {
                    people.push({
                        id: p.id,
                        name: p.name,
                        profilePath: p.profilePath || p.profile_path,
                        knownFor: p.knownFor || p.known_for_department || "Acting"
                    })
                }
            } else if (json.type === "entity" && json.entity) {
                people.push({
                    id: json.entity.id,
                    name: json.entity.name,
                    profilePath: json.entity.profilePath,
                    knownFor: json.entity.knownFor || "Film"
                })
            }

            // 2. Extract Movie and TV Matches
            const rawMatches = (json.type === "entity" && json.items && json.items.length > 0)
                ? [...(json.matches || []), ...json.items]
                : (json.matches || json.items || [])

            // Deduplicate items
            const seenIds = new Set<number>()
            const movies: MovieMetadata[] = []
            const tvs: MovieMetadata[] = []

            for (const item of rawMatches) {
                if (seenIds.has(item.id)) continue
                seenIds.add(item.id)

                const isTv = item.mediaType === "tv" || item.media_type === "tv" || !!item.first_air_date
                const mappedItem: MovieMetadata = {
                    id: item.id,
                    title: item.title || item.name || "Untitled",
                    originalTitle: item.originalTitle || item.original_title || "",
                    overview: item.overview || "",
                    posterPath: item.posterPath || item.poster_path || null,
                    backdropPath: item.backdropPath || item.backdrop_path || null,
                    releaseDate: item.releaseDate || item.release_date || item.first_air_date || "",
                    voteAverage: item.voteAverage || item.vote_average || 0,
                    voteCount: item.voteCount || item.vote_count || 0,
                    popularity: item.popularity || 0,
                    type: isTv ? "tv" : "movie",
                    adult: false,
                    genres: []
                }

                if (isTv) {
                    tvs.push(mappedItem)
                } else {
                    movies.push(mappedItem)
                }
            }

            setPeopleResults(people)
            setMovieResults(movies)
            setTvResults(tvs)
        } catch {
            setPeopleResults([])
            setMovieResults([])
            setTvResults([])
        } finally {
            setIsLoading(false)
        }
    }, [])

    // Real-time debounced search
    React.useEffect(() => {
        if (activePerson) return
        if (query.trim().length < 2) {
            setPeopleResults([])
            setMovieResults([])
            setTvResults([])
            setIsLoading(false)
            return
        }

        if (searchTimerRef.current) {
            clearTimeout(searchTimerRef.current)
            searchTimerRef.current = null
        }

        searchTimerRef.current = setTimeout(() => {
            executeSearch(query)
        }, 220)

        return () => {
            if (searchTimerRef.current) {
                clearTimeout(searchTimerRef.current)
                searchTimerRef.current = null
            }
        }
    }, [query, activePerson, executeSearch])

    // Fetch Actor / Director Full Profile & Filmography
    const handleOpenPerson = async (personId: number) => {
        haptics.medium()
        setIsLoadingPerson(true)
        setActivePerson(null)
        setIsBioExpanded(false)

        try {
            const resp = await fetch(`https://search.hprime.xyz/person/${personId}`, {
                headers: {
                    "X-HPrime-Internal-Signature": "HPRIME_INTERNAL_EDGE_AUTH_2026_v9x7"
                }
            })
            if (!resp.ok) throw new Error("Failed to load person")
            const json = await resp.json()
            if (json.status === "success" && json.data) {
                setActivePerson(json.data)
            }
        } catch {
            setActivePerson(null)
        } finally {
            setIsLoadingPerson(false)
        }
    }

    const handleChipClick = (term: string) => {
        haptics.light()
        setQuery(term)
    }

    const totalResults = movieResults.length + tvResults.length + peopleResults.length

    return (
        <div className="w-full min-h-screen bg-[#09090b] text-white pt-2 pb-28 px-3.5 sm:px-6 md:px-8 max-w-7xl mx-auto flex flex-col gap-4 select-none animate-in fade-in duration-150">
            {/* 1. Dedicated Header when viewing an Actor / Person Profile */}
            {activePerson ? (
                <div className="flex items-center gap-3 border-b border-white/[0.06] pb-3 pt-1">
                    <Button
                        variant="glass"
                        size="icon-sm"
                        onClick={() => {
                            haptics.soft()
                            setActivePerson(null)
                        }}
                        aria-label="Back to search results"
                        className="rounded-full"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </Button>
                    <div className="flex flex-col">
                        <h1 className="text-white font-extrabold text-lg sm:text-xl tracking-tight leading-tight">
                            {activePerson.name}
                        </h1>
                        <span className="text-white/40 text-xs font-medium">
                            {activePerson.knownFor || "Actor / Director"} • {activePerson.works?.length || 0} Known Works
                        </span>
                    </div>
                </div>
            ) : (
                /* 2. Standard Search Input Bar */
                <div className="w-full pt-1">
                    <SearchBar
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onClear={() => {
                            setQuery("")
                            setPeopleResults([])
                            setMovieResults([])
                            setTvResults([])
                        }}
                        placeholder="Search movies, TV shows, actors, directors..."
                        size="lg"
                        autoFocus
                    />
                </div>
            )}

            {/* 3. PERSON PROFILE & KNOWN FOR VIEW */}
            {activePerson ? (
                <div className="flex flex-col gap-5 pt-1 animate-in fade-in duration-200">
                    {/* Person Hero Info Card */}
                    <SquircleCard variant="elevated" radius="xl" className="p-4 sm:p-5 border-white/[0.10] bg-[#141418] flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                        {/* Circular Avatar */}
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 border-red-500/40 shrink-0 shadow-2xl shadow-black/90 bg-black">
                            {activePerson.profilePath ? (
                                <img
                                    src={getTmdbImage(activePerson.profilePath, "w185") || ""}
                                    alt={activePerson.name}
                                    className="w-full h-full object-cover select-none pointer-events-none"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-white/10 text-white/50">
                                    <User className="w-8 h-8" />
                                </div>
                            )}
                        </div>

                        {/* Metadata & Bio */}
                        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-white font-extrabold text-xl sm:text-2xl tracking-tight">
                                    {activePerson.name}
                                </h2>
                                <Badge variant="primary" size="sm" className="text-[10px]">
                                    {activePerson.knownFor || "Cinema"}
                                </Badge>
                            </div>

                            {/* Birthday & Birthplace */}
                            <div className="flex flex-wrap items-center gap-3 text-xs text-white/50">
                                {activePerson.birthday && (
                                    <div className="flex items-center gap-1">
                                        <Calendar className="w-3 h-3 text-white/40" />
                                        <span>Born {activePerson.birthday}</span>
                                    </div>
                                )}
                                {activePerson.placeOfBirth && (
                                    <div className="flex items-center gap-1">
                                        <MapPin className="w-3 h-3 text-white/40" />
                                        <span className="truncate max-w-[200px]">{activePerson.placeOfBirth}</span>
                                    </div>
                                )}
                            </div>

                            {/* Biography */}
                            {activePerson.biography && (
                                <div className="pt-1">
                                    <p className={`text-white/70 text-xs sm:text-sm leading-relaxed ${
                                        !isBioExpanded ? "line-clamp-2" : ""
                                    }`}>
                                        {activePerson.biography}
                                    </p>
                                    {activePerson.biography.length > 140 && (
                                        <button
                                            type="button"
                                            onClick={() => setIsBioExpanded(!isBioExpanded)}
                                            className="text-red-400 font-bold text-xs mt-0.5 hover:text-red-300 uppercase tracking-wider cursor-pointer"
                                        >
                                            {isBioExpanded ? "Show Less" : "Read Bio"}
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </SquircleCard>

                    {/* Known For & Filmography Grid */}
                    <div className="flex flex-col gap-3 pt-2">
                        <div className="flex items-center justify-between">
                            <h2 className="text-white font-extrabold text-lg sm:text-xl tracking-tight">
                                Known For & Filmography
                            </h2>
                            <span className="text-white/40 text-xs font-semibold">
                                {activePerson.works?.length || 0} Titles
                            </span>
                        </div>

                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-3">
                            {activePerson.works?.map((item) => (
                                <MediaPosterCard
                                    key={`${item.type}-${item.id}`}
                                    data={item}
                                    onClick={() => {
                                        modal?.openModal(item.id, item.type as "movie" | "tv", item as unknown as MediaItemDetail)
                                    }}
                                />
                            ))}
                        </div>
                    </div>
                </div>
            ) : isLoadingPerson ? (
                /* Person Profile Loading Skeleton */
                <div className="w-full flex flex-col items-center justify-center py-20 gap-3">
                    <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
                    <span className="text-white/60 text-xs font-semibold">Loading Actor Profile & Filmography...</span>
                </div>
            ) : query.trim().length >= 2 ? (
                <div className="flex flex-col gap-6">
                    {/* A. People / Actors Section (If any matched) */}
                    {peopleResults.length > 0 && (
                        <div className="flex flex-col gap-2.5">
                            <h2 className="text-white font-extrabold text-base sm:text-lg tracking-tight">
                                People ({peopleResults.length})
                            </h2>
                            <div className="flex items-center gap-3 overflow-x-auto scrollbar-none pb-1">
                                {peopleResults.map((person) => (
                                    <div
                                        key={person.id}
                                        onClick={() => handleOpenPerson(person.id)}
                                        className="flex items-center gap-3 p-2.5 pr-4 rounded-[18px] bg-[#141418] border border-white/[0.08] hover:border-white/[0.18] cursor-pointer select-none shrink-0 transform-gpu active:scale-95 transition-all"
                                    >
                                        <div className="w-12 h-12 rounded-full overflow-hidden border border-white/20 bg-black shrink-0">
                                            {person.profilePath ? (
                                                <img
                                                    src={getTmdbImage(person.profilePath, "w185") || ""}
                                                    alt={person.name}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-white/40">
                                                    <User className="w-5 h-5" />
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-white font-bold text-xs sm:text-sm truncate max-w-[140px]">
                                                {person.name}
                                            </span>
                                            <span className="text-red-400 text-[11px] font-semibold">
                                                {person.knownFor || "Cinema"} • View Works →
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* B. Movies Section */}
                    {movieResults.length > 0 && (
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <h2 className="text-white font-extrabold text-base sm:text-lg tracking-tight">
                                    Movies ({movieResults.length})
                                </h2>
                            </div>
                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-3">
                                {movieResults.map((item) => (
                                    <MediaPosterCard
                                        key={`movie-${item.id}`}
                                        data={item}
                                        onClick={() => {
                                            modal?.openModal(item.id, "movie", item as unknown as MediaItemDetail)
                                        }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* C. TV Shows Section */}
                    {tvResults.length > 0 && (
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <h2 className="text-white font-extrabold text-base sm:text-lg tracking-tight">
                                    TV Series ({tvResults.length})
                                </h2>
                            </div>
                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-3">
                                {tvResults.map((item) => (
                                    <MediaPosterCard
                                        key={`tv-${item.id}`}
                                        data={item}
                                        onClick={() => {
                                            modal?.openModal(item.id, "tv", item as unknown as MediaItemDetail)
                                        }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Loading State */}
                    {isLoading && (
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-3">
                            {Array.from({ length: 12 }).map((_, i) => (
                                <div
                                    key={i}
                                    className="w-full aspect-[2/3] rounded-[18px] bg-white/[0.04] animate-pulse"
                                />
                            ))}
                        </div>
                    )}

                    {/* Empty State */}
                    {!isLoading && totalResults === 0 && (
                        <div className="w-full py-20 flex flex-col items-center justify-center text-center gap-2">
                            <span className="text-white/80 font-bold text-base">No results found for "{query}"</span>
                            <span className="text-white/40 text-xs">Check spelling or search by actor / director name</span>
                        </div>
                    )}
                </div>
            ) : (
                /* 5. IDLE STATE: 3 Rich Categorized Discovery Clusters */
                <div className="flex flex-col gap-6 pt-2">
                    {/* A. Trending Today */}
                    {trendingCategories.trending?.length > 0 && (
                        <div className="flex flex-col gap-2.5">
                            <span className="text-white/40 text-xs font-bold uppercase tracking-wider">
                                🔥 Trending Today
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {trendingCategories.trending.map((chip) => (
                                    <PillChip
                                        key={chip}
                                        size="sm"
                                        variant="glass"
                                        onClick={() => handleChipClick(chip)}
                                    >
                                        {chip}
                                    </PillChip>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* B. Popular Actors & Directors */}
                    {trendingCategories.people?.length > 0 && (
                        <div className="flex flex-col gap-2.5">
                            <span className="text-white/40 text-xs font-bold uppercase tracking-wider">
                                🌟 Trending Actors & Directors
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {trendingCategories.people.map((chip) => (
                                    <PillChip
                                        key={chip}
                                        size="sm"
                                        variant="glass"
                                        onClick={() => handleChipClick(chip)}
                                    >
                                        {chip}
                                    </PillChip>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* C. All-Time Binge Hits */}
                    {trendingCategories.hits?.length > 0 && (
                        <div className="flex flex-col gap-2.5">
                            <span className="text-white/40 text-xs font-bold uppercase tracking-wider">
                                ⚡ All-Time Binge Hits
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {trendingCategories.hits.map((chip) => (
                                    <PillChip
                                        key={chip}
                                        size="sm"
                                        variant="glass"
                                        onClick={() => handleChipClick(chip)}
                                    >
                                        {chip}
                                    </PillChip>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
