import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const frontendRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

/** Starts a Vite SSR server so tests can import the TypeScript source modules. */
export async function startModuleServer() {
  const server = await createServer({
    root: frontendRoot,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
  });

  return {
    server,
    async load(relativePath) {
      const clean = relativePath.replace(/^\/?src\//, '').replace(/^\//, '');
      return server.ssrLoadModule(`/src/${clean}`);
    },
    async close() {
      await server.close();
    },
  };
}

export function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial).map(([key, value]) => [key, String(value)]));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    get length() {
      return map.size;
    },
  };
}

/** Installs the minimal browser globals used by the API and auth modules. */
export function installBrowserGlobals() {
  const localStorage = createMemoryStorage();
  const sessionStorage = createMemoryStorage();
  const location = { pathname: '/', search: '', hash: '' };
  const listeners = new Map();

  const windowStub = {
    localStorage,
    sessionStorage,
    location,
    history: {
      pushState(_state, _title, url) {
        const [pathname, search = ''] = String(url).split('?');
        location.pathname = pathname;
        location.search = search ? `?${search}` : '';
      },
      replaceState(_state, _title, url) {
        this.pushState(_state, _title, url);
      },
    },
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent(event) {
      listeners.get(event.type)?.forEach((listener) => listener(event));
      return true;
    },
  };

  globalThis.window = windowStub;
  globalThis.localStorage = localStorage;
  globalThis.sessionStorage = sessionStorage;

  return {
    localStorage,
    sessionStorage,
    location,
    window: windowStub,
    cleanup() {
      delete globalThis.window;
      delete globalThis.localStorage;
      delete globalThis.sessionStorage;
    },
  };
}

export function jsonResponse(body, status = 200, headers = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

export function noContentResponse() {
  return new Response(null, { status: 204 });
}

/** Replaces global fetch. Returns the list of calls made. */
export function mockFetch(handler) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const call = { url: String(url), init, method: init.method ?? 'GET', headers: init.headers ?? {} };
    calls.push(call);
    const result = await handler(call);
    if (result instanceof Response) return result;
    return jsonResponse(result?.body ?? result, result?.status ?? 200);
  };
  return {
    calls,
    restore() {
      globalThis.fetch = original;
    },
  };
}
