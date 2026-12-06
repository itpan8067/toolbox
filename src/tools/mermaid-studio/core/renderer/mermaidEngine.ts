import { mermaidRenderManager, type MermaidConfig } from '../../../../shared/mermaid/mermaidRenderManager';
import type { LayoutEngine, ThemeKey } from '../constants';

export interface RenderOptions {
  code: string;
  theme: ThemeKey;
  darkMode: boolean;
  layout: LayoutEngine;
}

export interface RenderResult {
  svg: string;
  skipped?: boolean;
}

const MAX_RENDER_CACHE_ENTRIES = 8;
const MAX_RENDER_CACHE_CHARS = 4_000_000;

class MermaidEngine {
  private latestToken = 0;
  private renderCache = new Map<string, string>();
  private renderCacheChars = 0;

  private getCached(key: string): string | undefined {
    const svg = this.renderCache.get(key);
    if (svg === undefined) return undefined;
    // Refresh insertion order to implement a small LRU cache.
    this.renderCache.delete(key);
    this.renderCache.set(key, svg);
    return svg;
  }

  private setCached(key: string, svg: string): void {
    const previous = this.renderCache.get(key);
    if (previous !== undefined) this.renderCacheChars -= previous.length;
    this.renderCache.delete(key);
    this.renderCache.set(key, svg);
    this.renderCacheChars += svg.length;

    while (
      this.renderCache.size > MAX_RENDER_CACHE_ENTRIES ||
      this.renderCacheChars > MAX_RENDER_CACHE_CHARS
    ) {
      const oldestKey = this.renderCache.keys().next().value as string | undefined;
      if (oldestKey === undefined) break;
      const oldestSvg = this.renderCache.get(oldestKey);
      if (oldestSvg !== undefined) this.renderCacheChars -= oldestSvg.length;
      this.renderCache.delete(oldestKey);
    }
  }

  private clearRenderCache(): void {
    this.renderCache.clear();
    this.renderCacheChars = 0;
  }

  private buildConfig(theme: ThemeKey, darkMode: boolean, layout: LayoutEngine): MermaidConfig {
    const effectiveTheme = darkMode && theme === 'redux' ? 'dark' : theme;
    const isRedux = effectiveTheme === 'redux';
    // MermaidConfig.theme is a string-literal union; keep the value narrow.
    const mermaidTheme: MermaidConfig['theme'] =
      effectiveTheme === 'redux' ? 'base' : effectiveTheme;

    return {
      theme: mermaidTheme,
      look: 'classic',
      layout,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      elk: {
        mergeEdges: false,
        nodePlacementStrategy: 'BRANDES_KOEPF',
        nodePlacementAlignment: 'BALANCED',
        considerModelOrder: 'NODES_AND_EDGES',
        straightenEdges: true
      } as any,
      fontFamily: 'Inter, "PingFang SC", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif',
      flowchart: {
        htmlLabels: true,
        curve: 'linear',
        nodeSpacing: 50,
        rankSpacing: 60,
        wrappingWidth: 145,
        padding: 16,
        useMaxWidth: false
      },
      sequence: { useMaxWidth: false },
      gantt: { useMaxWidth: false },
      themeVariables: isRedux
        ? {
            primaryColor: '#ffffff',
            primaryTextColor: '#1e293b',
            primaryBorderColor: '#24292f',
            lineColor: '#18181b',
            secondaryColor: '#fdf2ff',
            tertiaryColor: '#eefcf9',
            fontSize: '13px',
            fontFamily: 'Inter, "PingFang SC", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif'
          }
        : undefined
    };
  }

  public invalidateCache() {
    this.clearRenderCache();
    this.latestToken++;
    mermaidRenderManager.invalidateConfig();
  }

  /** Mark an in-flight render as stale without clearing reusable render results. */
  public cancelPendingRender(): void {
    this.latestToken++;
  }

  public async render(opts: RenderOptions, force = false): Promise<RenderResult | null> {
    const trimmed = opts.code.trim();
    if (!trimmed) {
      return { svg: '' };
    }

    const config = this.buildConfig(opts.theme, opts.darkMode, opts.layout);
    const renderKey = `${JSON.stringify(config)}\u0000${trimmed}`;
    const token = ++this.latestToken;
    if (!force) {
      const cachedSvg = this.getCached(renderKey);
      if (cachedSvg !== undefined) return { svg: cachedSvg };
    }

    try {
      const svg = await mermaidRenderManager.render(
        trimmed,
        config,
        {
          idPrefix: 'mermaid-studio',
          shouldRender: () => token === this.latestToken
        }
      );

      // Discard stale async render if a newer one started.
      if (token !== this.latestToken || svg === null) return null;

      this.setCached(renderKey, svg);
      return { svg };
    } catch (err) {
      if (token !== this.latestToken) return null;
      throw err;
    }
  }
}

export const mermaidEngine = new MermaidEngine();
