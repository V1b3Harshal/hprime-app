// ==============================================================================
//  TMDB MASTER CONFIGURATION (Single Source of Truth)
//  Efficiency: Use this file to loop through rows instead of hardcoding components.
// ==============================================================================

// 1. GLOBAL SAFETY & DEFAULTS
// ==============================================================================
const GLOBAL_PARAMS = {
    language: "en-US",
    include_adult: false,  // STRICT NO ADULT CONTENT
    include_video: true,
}

// 2. ID DICTIONARIES (Fast Lookup)
// ==============================================================================
export const PROVIDERS = {
    NETFLIX: "8",
    PRIME_US: "9",
    PRIME_IN: "119",
    HOTSTAR: "122",
    JIOCINEMA: "532",
    SONYLIV: "237",
    ZEE5: "232",
    APPLE: "350",
    DISNEY: "337",
    HBO_MAX: "384"
}

export const NETWORKS = {
    HBO: "49",
    NETFLIX: "213",
    APPLE_TV: "2552",
    AMAZON: "1024",
    SONYLIV: "2646", // SonyLIV Network
    ZEE5: "2590", // Zee5 Network
    DISNEY: "2739", // Disney+ Network
}

export const GENRES = {
    ACTION: "28",
    ADVENTURE: "12",
    COMEDY: "35",
    HORROR: "27",
    CRIME: "80",
    DRAMA: "18",
    ANIME: "16",
    FAMILY: "10751",
    REALITY: "10764",
    SCIFI: "10765",
    MYSTERY: "9648"
}

// 3. PAGE CONFIGURATIONS
// ==============================================================================

export interface ContentRowConfig {
    id: string
    title: string
    endpoint: string
    params: Record<string, unknown>
    isLarge?: boolean
    type?: 'movie' | 'tv' | 'all'
}

export const PAGE_CONFIG = {

    // --- A1. GLOBAL BROWSE PAGE (HOME) --------------------------------------------------
    GLOBAL_BROWSE: [
        {
            id: "global_trending",
            title: "Trending Now",
            endpoint: "/trending/all/day",
            params: { ...GLOBAL_PARAMS },
            isLarge: true,
            type: 'all'
        },
        {
            id: "global_netflix_movies",
            title: "Popular Netflix Movies",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_watch_providers: PROVIDERS.NETFLIX, watch_region: "US", sort_by: "popularity.desc", "vote_count.gte": 100 },
            type: 'movie'
        },
        {
            id: "global_netflix_series",
            title: "Hit Netflix Series",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_networks: NETWORKS.NETFLIX, sort_by: "popularity.desc", "vote_count.gte": 100 },
            type: 'tv'
        },
        {
            id: "global_apple_movies",
            title: "Apple TV+ Movies",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_watch_providers: PROVIDERS.APPLE, watch_region: "US", sort_by: "popularity.desc" },
            type: 'movie'
        },
        {
            id: "global_apple_series",
            title: "Apple TV+ Series",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_networks: NETWORKS.APPLE_TV, sort_by: "popularity.desc" },
            type: 'tv'
        },
        {
            id: "global_amazon_movies",
            title: "Amazon Prime Movies",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_watch_providers: PROVIDERS.PRIME_US, watch_region: "US", sort_by: "popularity.desc" },
            type: 'movie'
        },
        {
            id: "global_amazon_series",
            title: "Amazon Prime Series",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_networks: NETWORKS.AMAZON, sort_by: "popularity.desc" },
            type: 'tv'
        },
        {
            id: "global_hbo",
            title: "HBO & Max Popular",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_networks: NETWORKS.HBO, sort_by: "popularity.desc" },
            type: 'tv'
        },
        {
            id: "global_disney",
            title: "Disney+ Favourites",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_watch_providers: PROVIDERS.DISNEY, watch_region: "US", sort_by: "popularity.desc" },
            type: 'movie'
        },
        {
            id: "global_animated",
            title: "Animated Hits",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_genres: GENRES.ANIME, sort_by: "popularity.desc" },
            type: 'movie'
        }
    ] as ContentRowConfig[],

    // --- A2. INDIAN BROWSE PAGE (HOME) --------------------------------------------------
    INDIAN_BROWSE: [
        {
            id: "indian_trending",
            title: "Trending in India",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, region: "IN", with_origin_country: "IN", sort_by: "popularity.desc" },
            isLarge: true,
            type: 'movie'
        },
        {
            id: "indian_netflix_movies",
            title: "Popular on Netflix India",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_watch_providers: PROVIDERS.NETFLIX, watch_region: "IN", sort_by: "popularity.desc", "vote_count.gte": 100 },
            type: 'movie'
        },
        {
            id: "indian_netflix_series",
            title: "Trending Series on Netflix India",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_networks: NETWORKS.NETFLIX, with_origin_country: "IN", sort_by: "popularity.desc", "vote_count.gte": 50 },
            type: 'tv'
        },
        {
            id: "indian_apple_movies",
            title: "Apple TV+ Movies (India)",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_watch_providers: PROVIDERS.APPLE, watch_region: "IN", sort_by: "popularity.desc" },
            type: 'movie'
        },
        {
            id: "indian_apple_series",
            title: "Apple TV+ Series (India)",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_networks: NETWORKS.APPLE_TV, sort_by: "popularity.desc" },
            type: 'tv'
        },
        {
            id: "indian_amazon_movies",
            title: "Amazon Prime Movies",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_watch_providers: PROVIDERS.PRIME_IN, watch_region: "IN", sort_by: "popularity.desc" },
            type: 'movie'
        },
        {
            id: "indian_amazon_series",
            title: "Amazon Prime Series",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_networks: NETWORKS.AMAZON, with_origin_country: "IN", sort_by: "popularity.desc" },
            type: 'tv'
        },
        {
            id: "indian_hbo",
            title: "HBO & Max Hits",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_networks: NETWORKS.HBO, sort_by: "popularity.desc" },
            type: 'tv'
        },
        {
            id: "indian_disney",
            title: "Disney+ Hotstar Popular",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_watch_providers: PROVIDERS.HOTSTAR, watch_region: "IN", sort_by: "popularity.desc" },
            type: 'movie'
        },
        {
            id: "indian_animated",
            title: "Animated Hits",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_genres: GENRES.ANIME, sort_by: "popularity.desc" },
            type: 'movie'
        },
        {
            id: "indian_hindi_latest_1",
            title: "Latest Bollywood Releases",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_original_language: "hi", sort_by: "primary_release_date.desc", "primary_release_date.lte": new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0], "vote_count.gte": 5 },
            type: 'movie'
        },
        {
            id: "indian_hindi_latest_2",
            title: "New Hindi Web Series",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_original_language: "hi", sort_by: "first_air_date.desc", "first_air_date.lte": new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0], "vote_count.gte": 5 },
            type: 'tv'
        },
        {
            id: "indian_regional_popular",
            title: "South Indian Blockbusters",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_original_language: "ta|te|ml|kn", sort_by: "popularity.desc", "vote_count.gte": 100 },
            type: 'movie'
        },
        {
            id: "indian_regional_latest",
            title: "Latest Regional Hits",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_original_language: "ta|te|ml|kn", sort_by: "primary_release_date.desc", "primary_release_date.lte": new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0], "vote_count.gte": 5 },
            type: 'movie'
        }
    ] as ContentRowConfig[],

    // --- B. MOVIES PAGE ---------------------------------------------------------
    MOVIES: [
        {
            id: "theaters",
            title: "In Theaters Now",
            endpoint: "/movie/now_playing",
            params: { ...GLOBAL_PARAMS, region: "IN" },
            isLarge: true,
            type: 'movie'
        },
        {
            id: "action_blockbusters",
            title: "High Octane Action",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_genres: `${GENRES.ACTION},${GENRES.ADVENTURE}`, sort_by: "revenue.desc" },
            type: 'movie'
        },
        {
            id: "bollywood_hits",
            title: "Bollywood Blockbusters",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_original_language: "hi", sort_by: "popularity.desc" },
            type: 'movie'
        },
        {
            id: "south_indian_mass",
            title: "South Indian Mass Cinema",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_original_language: "ta", with_genres: GENRES.ACTION },
            type: 'movie'
        },
        {
            id: "zee5_regional",
            title: "Zee5 Regional Hits",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_watch_providers: PROVIDERS.ZEE5, watch_region: "IN", sort_by: "popularity.desc" },
            type: 'movie'
        },
        {
            id: "horror_nights",
            title: "Late Night Horror",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_genres: GENRES.HORROR, sort_by: "popularity.desc" },
            type: 'movie'
        },
        {
            id: "comedy_hits",
            title: "Comedy Hits",
            endpoint: "/discover/movie",
            params: { ...GLOBAL_PARAMS, with_genres: GENRES.COMEDY, sort_by: "popularity.desc" },
            type: 'movie'
        }
    ] as ContentRowConfig[],

    // --- C. TV PAGE -------------------------------------------------------------
    TV: [
        {
            id: "airing_today",
            title: "Fresh Episodes Today",
            endpoint: "/tv/airing_today",
            params: { ...GLOBAL_PARAMS },
            isLarge: true,
            type: 'tv'
        },
        {
            id: "hbo_max",
            title: "HBO & Max Exclusives",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_networks: NETWORKS.HBO, sort_by: "vote_average.desc" },
            type: 'tv'
        },
        {
            id: "indian_web_series",
            title: "Indian Originals (Web Series)",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_origin_country: "IN", with_genres: `${GENRES.CRIME},${GENRES.DRAMA}` },
            type: 'tv'
        },
        {
            id: "reality_tv",
            title: "Reality TV & Talk Shows",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_genres: GENRES.REALITY, sort_by: "popularity.desc" },
            type: 'tv'
        },
        {
            id: "apple_tv",
            title: "Apple TV+ Sci-Fi & Drama",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_networks: NETWORKS.APPLE_TV, sort_by: "popularity.desc" },
            type: 'tv'
        },
        {
            id: "sitcoms",
            title: "Binge-Worthy Sitcoms",
            endpoint: "/discover/tv",
            params: { ...GLOBAL_PARAMS, with_genres: GENRES.COMEDY, "vote_count.gte": 500 },
            type: 'tv'
        }
    ] as ContentRowConfig[]
}

export interface CatalogRow {
    id: string
    title: string
    type: 'movie' | 'tv' | 'all'
    isLarge: boolean
    items: Array<{
        id: number
        title: string
        name: string
        posterPath: string
        backdropPath: string
        voteAverage: number
        type: string
        overview: string
        releaseDate: string
        genres?: Array<{ id: number; name: string }>
    }>
}

export interface CatalogData {
    rows: CatalogRow[]
    builtAt: string
}
