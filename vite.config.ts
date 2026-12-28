import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin, Connect } from 'vite'
import type { IncomingMessage, ServerResponse } from 'http'
import { handleGeminiChatNode } from './server/geminiChatHandler.ts'

/**
 * Vite dev-only plugin: delegates /api/gemini/chat to the shared server Gemini handler.
 * Reads GEMINI_API_KEY (or fallback VITE_GEMINI_API_KEY) from .env.local without bundling it.
 */
function geminiApiPlugin(): Plugin {
  return {
    name: 'gemini-api-proxy',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      const handler: Connect.NextHandleFunction = async (
        req: IncomingMessage,
        res: ServerResponse,
        next: Connect.NextFunction
      ) => {
        const pathname = req.url?.split('?')[0];
        if (pathname !== '/api/gemini/chat') {
          return next();
        }

        const apiKey =
          env.GEMINI_API_KEY ||
          process.env.GEMINI_API_KEY ||
          env.VITE_GEMINI_API_KEY ||
          process.env.VITE_GEMINI_API_KEY;
        const modelOverride = env.GEMINI_MODEL || process.env.GEMINI_MODEL;
        await handleGeminiChatNode(req, res, apiKey, modelOverride);
      };

      server.middlewares.use(handler);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    geminiApiPlugin(),
  ],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          const normId = id.replace(/\\/g, '/');
          if (!normId.includes('node_modules')) return undefined;
          if (
            normId.includes('/react/') ||
            normId.includes('/react-dom/') ||
            normId.includes('/react-router') ||
            normId.includes('/scheduler/') ||
            normId.includes('/zustand/') ||
            normId.includes('/@capacitor/')
          ) {
            return 'vendor-react';
          }
          if (normId.includes('/three/') && !normId.includes('@react-three')) return 'vendor-three-core';
          if (normId.includes('@react-three') || normId.includes('three-stdlib')) return 'vendor-three-react';
          if (normId.includes('firebase')) return 'vendor-firebase';
          if (normId.includes('dexie')) return 'vendor-dexie';
          if (normId.includes('lucide-react') || normId.includes('motion')) return 'vendor-ui';
          return undefined;
        },
      },
    },
  },
})
