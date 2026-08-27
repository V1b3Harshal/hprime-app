import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import JavaScriptObfuscator from 'javascript-obfuscator'

/**
 * Clean & Safe AST Obfuscator for HPRIME Resolver & Crypto Engines.
 * Obfuscates sensitive services, token minting, and direct resolvers at build time
 * without triggering self-defending runtime freezes.
 */
function hprimeSecurityObfuscator() {
  return {
    name: 'hprime-security-obfuscator',
    enforce: 'post' as const,
    transform(code: string, id: string) {
      if (
        id.includes('src/lib/services/mapple-resolver') ||
        id.includes('src/lib/engine/direct-resolvers') ||
        id.includes('src/lib/obfuscation.ts')
      ) {
        try {
          const obfuscationResult = JavaScriptObfuscator.obfuscate(code, {
            compact: true,
            controlFlowFlattening: false,
            deadCodeInjection: false,
            stringArray: true,
            stringArrayEncoding: ['base64'],
            stringArrayThreshold: 0.75,
            transformObjectKeys: true,
            selfDefending: false,
          })
          return {
            code: obfuscationResult.getObfuscatedCode(),
            map: null,
          }
        } catch {
          return null
        }
      }
      return null
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), hprimeSecurityObfuscator()],
  oxc: {
    drop: ['console', 'debugger'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    target: 'esnext',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'vendor-react'
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons'
          }
        },
      },
    },
  },
})
