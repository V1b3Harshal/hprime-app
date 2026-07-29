// Pool of 10 generic, believable movie streaming domains for stealth origin distribution
export const STEALTH_DOMAIN_POOL = [
    'hyperflix.cc',
    'bflix.net',
    'flixwave.to',
    'myflixer.is',
    'vidsrc.me',
    'moviebox.online',
    'streamhub.top',
    'cineflix.to',
    'watchfree.net',
    'playverse.io'
];

/**
 * Assigns or retrieves a persistent random stealth domain for the current device/installation.
 * Ensures traffic is distributed across 10 realistic movie site domains so no provider sees a single domain.
 */
export function getDeviceStealthDomain(): string {
    if (typeof window === 'undefined') return STEALTH_DOMAIN_POOL[0];
    
    let domain = localStorage.getItem('hprime_stealth_domain');
    if (!domain || !STEALTH_DOMAIN_POOL.includes(domain)) {
        // Pick a random domain from the pool of 10
        const randomIndex = Math.floor(Math.random() * STEALTH_DOMAIN_POOL.length);
        domain = STEALTH_DOMAIN_POOL[randomIndex];
        localStorage.setItem('hprime_stealth_domain', domain);
    }
    return domain;
}
