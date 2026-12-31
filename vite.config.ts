import fs from 'node:fs'
import { createRequire } from 'node:module'
import { defineConfig, loadEnv } from 'vite'

const pkgJson = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as {
  version?: string;
};
const resolvedAppVersion = pkgJson.version?.trim() || '1.0.0';
import react from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin, Connect } from 'vite'
import type { IncomingMessage, ServerResponse } from 'http'
import { handleGeminiChatNode } from './server/geminiChatHandler.ts'

const require = createRequire(import.meta.url);
const reactCompilerPluginPath = require.resolve('babel-plugin-react-compiler');

/**
 * React Compiler preset resolved via createRequire so it works identically
 * under both `vite build` (native ESM) and `tsx server.ts` (dev middleware).
 */
const reactCompilerLocalPreset = {
  preset: () => ({ plugins: [[reactCompilerPluginPath, {}] as [string, object]] }),
  rolldown: {
    filter: { code: /forwardRef|memo|\b(?:[A-Z]|use[A-Z0-9])/ },
    applyToEnvironmentHook: (env: { config: { consumer: string } }) => env.config.consumer === 'client',
    optimizeDeps: { include: ['react/compiler-runtime'] },
  },
};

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
export default defineConfig(({ command }) => {
  // React Compiler hanya dijalankan saat production build (atau jika dipaksa lewat env)
  // agar `npm run dev` & HMR tetap ringan di CPU/RAM lokal.
  const enableReactCompiler =
    !process.env.VITEST &&
    (command === 'build' || process.env.VITE_ENABLE_REACT_COMPILER_DEV === 'true');

  return {
    define: {
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(resolvedAppVersion),
    },
    plugins: [
      react(),
      ...(enableReactCompiler ? [babel({ presets: [reactCompilerLocalPreset] })] : []),
      tailwindcss(),
      geminiApiPlugin(),
    ],
    server: {
      watch: {
        ignored: ['**/android/**', '**/dist/**', '**/test-results/**', '**/docs/**'],
      },
    },
    build: {
      rolldownOptions: {
        output: {
          manualChunks(id) {
            const normId = id.replace(/\\/g, '/');
            if (normId.includes('node_modules')) {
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
              if (normId.includes('@supabase/')) return 'vendor-supabase';
              if (normId.includes('firebase')) return 'vendor-firebase';
              if (normId.includes('dexie')) return 'vendor-dexie';
              if (normId.includes('lucide-react') || normId.includes('motion')) return 'vendor-ui';
              return undefined;
            }
            if (
              normId.includes('/src/components/ui/JuroRpgIcons.tsx') ||
              normId.includes('/src/components/items/ItemIllustration.tsx')
            ) {
              return 'chunk-ui-art';
            }
            return undefined;
          },
        },
      },
    },
  };
})
