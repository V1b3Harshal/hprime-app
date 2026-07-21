$env:PROJECT = "hprime"

$vars = @{
    "VITE_API_URL"                        = "https://api.hprime.xyz"
    "VITE_SUPABASE_URL"                   = "https://avjztlppbdvwtohcskmz.supabase.co"
    "VITE_SUPABASE_ANON_KEY"              = "sb_publishable_6UpWL3BR85BL2hu32LYZmA_-BAKpbnS"
    "VITE_GOOGLE_CLIENT_ID"               = "838924024199-oimmen488tn2k97a5o9eh13olsj2ivc6.apps.googleusercontent.com"
    "VITE_FIREBASE_API_KEY"               = "AIzaSyAXBI5RRAySTiYihgBJFwTsMRjQvaTFhUU"
    "VITE_FIREBASE_AUTH_DOMAIN"           = "hprime-1c1fe.firebaseapp.com"
    "VITE_FIREBASE_PROJECT_ID"            = "hprime-1c1fe"
    "VITE_FIREBASE_STORAGE_BUCKET"        = "hprime-1c1fe.firebasestorage.app"
    "VITE_FIREBASE_MESSAGING_SENDER_ID"   = "993525599936"
    "VITE_FIREBASE_APP_ID"                = "1:993525599936:web:9990dfa03b5d80c640a725"
    "VITE_FIREBASE_MEASUREMENT_ID"        = "G-VGWBP3745B"
    "VITE_FIREBASE_VAPID_KEY"             = "BGZytLTLqb699OLqndHHP4o2NcaIuW7QyvyhYrlRvFCSAlt7xgzuB2irxwTQ8VBFNzGKYs78W4S-BHU8i5uyd1E"
    "VITE_CONTENT_WORKER_URL"             = "https://content-proxy.v1b3-content.workers.dev"
    "VITE_SEARCH_WORKER_URL"              = "https://smart-search.anne2356.workers.dev"
    "VITE_POSTHOG_KEY"                    = "phc_xp58RJGxXnqrC63MwaFsiXGWYfTHTriG4WEzmodqfC5r"
    "VITE_POSTHOG_HOST"                   = "https://us.i.posthog.com"
    "VITE_PEACH_PROXY_URL"                = "https://peach-proxy.v1b3-content.workers.dev"
    "VITE_CF_TURNSTILE_SITE_KEY"          = "0x4AAAAAADYZkn5H-3MchXFD"
    "VITE_LANDING_URL"                    = "https://hprime.xyz"
    "VITE_ADMIN_URL"                      = "https://admin.hprime.xyz"
}

foreach ($key in $vars.Keys) {
    $val = $vars[$key]
    Write-Host "Setting $key ..."
    $val | npx wrangler pages secret put $key --project-name=$env:PROJECT
}

Write-Host "`n✅ All environment variables set on Cloudflare Pages project: $env:PROJECT"
