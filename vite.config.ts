import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

const envVars = {
  NEXT_PUBLIC_API_URL: 'http://localhost:3000',
  NEXT_PUBLIC_SUPABASE_URL: 'https://avjztlppbdvwtohcskmz.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_6UpWL3BR85BL2hu32LYZmA_-BAKpbnS',
  NEXT_PUBLIC_GOOGLE_CLIENT_ID: '838924024199-oimmen488tn2k97a5o9eh13olsj2ivc6.apps.googleusercontent.com',
  NEXT_PUBLIC_FIREBASE_API_KEY: 'AIzaSyAXBI5RRAySTiYihgBJFwTsMRjQvaTFhUU',
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'hprime-1c1fe.firebaseapp.com',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'hprime-1c1fe',
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: 'hprime-1c1fe.firebasestorage.app',
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '993525599936',
  NEXT_PUBLIC_FIREBASE_APP_ID: '1:993525599936:web:9990dfa03b5d80c640a725',
  NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: 'G-VGWBP3745B',
  NEXT_PUBLIC_FIREBASE_VAPID_KEY: 'BGZytLTLqb699OLqndHHP4o2NcaIuW7QyvyhYrlRvFCSAlt7xgzuB2irxwTQ8VBFNzGKYs78W4S-BHU8i5uyd1E',
  NEXT_PUBLIC_CONTENT_WORKER_URL: 'https://content-proxy.v1b3-content.workers.dev',
  NEXT_PUBLIC_SEARCH_WORKER_URL: 'https://smart-search.anne2356.workers.dev',
  NEXT_PUBLIC_POSTHOG_KEY: 'phc_xp58RJGxXnqrC63MwaFsiXGWYfTHTriG4WEzmodqfC5r',
  NEXT_PUBLIC_POSTHOG_HOST: 'https://us.i.posthog.com',
  NEXT_PUBLIC_PEACH_PROXY_URL: 'https://peach-proxy.v1b3-content.workers.dev',
  NEXT_PUBLIC_CF_TURNSTILE_SITE_KEY: '0x4AAAAAADYZkn5H-3MchXFD',
  NEXT_PUBLIC_LANDING_URL: 'http://localhost:4501',
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  define: {
    'process.env': JSON.stringify(envVars),
  },
})
