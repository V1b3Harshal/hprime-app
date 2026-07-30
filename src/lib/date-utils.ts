/**
 * Date utility functions for media release dates and episode availability
 */

/**
 * Format a date string to full readable date format (e.g. "14 Mar 2026")
 * @param dateString - ISO date string (YYYY-MM-DD)
 * @returns Formatted date like "14 Mar 2026" or "TBA"
 */
export function formatReleaseDate(dateString: string | null | undefined): string {
    if (!dateString) return "TBA"

    try {
        const date = new Date(dateString)
        if (isNaN(date.getTime())) return dateString
        return date.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        })
    } catch {
        return "TBA"
    }
}

/**
 * Format a date string to a short format (e.g. "14 Mar 2026")
 * @param dateString - ISO date string (YYYY-MM-DD)
 * @returns Formatted date like "14 Mar 2026" or "TBA"
 */
export function formatShortDate(dateString: string | null | undefined): string {
    if (!dateString) return "TBA"

    try {
        const date = new Date(dateString)
        if (isNaN(date.getTime())) return dateString
        return date.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        })
    } catch {
        return "TBA"
    }
}

/**
 * Check if a media item or episode is available to watch
 * Enforces the 2-Day Delay / Buffer Rule:
 * Content is only available 2 days after its official release/air date.
 * @param dateString - ISO date string (YYYY-MM-DD)
 * @param bufferDays - Buffer delay in days (default: 2)
 * @returns true if released >= 2 days ago, false otherwise
 */
export function isReleased(dateString: string | null | undefined, bufferDays: number = 2): boolean {
    if (!dateString) return false

    try {
        const targetDate = new Date(dateString)
        if (isNaN(targetDate.getTime())) return false

        const cutoffDate = new Date()
        cutoffDate.setDate(cutoffDate.getDate() - bufferDays)
        cutoffDate.setHours(23, 59, 59, 999)
        targetDate.setHours(0, 0, 0, 0)
        
        return targetDate.getTime() <= cutoffDate.getTime()
    } catch {
        return false
    }
}

/**
 * Get formatted availability date for delayed release (release date + 2 days)
 * @param dateString - ISO date string (YYYY-MM-DD)
 * @param bufferDays - Buffer delay in days (default: 2)
 */
export function getAvailabilityDate(dateString: string | null | undefined, bufferDays: number = 2): string {
    if (!dateString) return "TBA"

    try {
        const date = new Date(dateString)
        if (isNaN(date.getTime())) return dateString
        date.setDate(date.getDate() + bufferDays)
        return date.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        })
    } catch {
        return "TBA"
    }
}

/**
 * Get 2-days-ago ISO date string for TMDB discovery queries (YYYY-MM-DD)
 */
export function getTwoDaysAgoIsoDate(): string {
    const twoDaysAgo = new Date()
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
    return twoDaysAgo.toISOString().split('T')[0]
}

/**
 * Get the last episode air date from season details
 * @param seasons - Array of season objects
 * @returns Last episode air date or null
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getLastEpisodeDate(seasons: any[] | null | undefined): string | null {
    if (!seasons || seasons.length === 0) return null

    const lastSeason = seasons[seasons.length - 1]
    if (!lastSeason?.episodes || lastSeason.episodes.length === 0) return null

    const lastEpisode = lastSeason.episodes[lastSeason.episodes.length - 1]
    return lastEpisode?.airDate || null
}
