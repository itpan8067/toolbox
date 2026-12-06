import DOMPurify from 'dompurify';
type MermaidApi = typeof import('mermaid').default;
export type MermaidConfig = NonNullable<Parameters<MermaidApi['initialize']>[0]>;

let svgPurifier: typeof DOMPurify | null = null;

type RenderRequestOptions = {
  idPrefix?: string;
  /** Return false to discard a render that became stale while waiting in the queue. */
  shouldRender?: () => boolean;
};

/**
 * Mermaid exposes a shared singleton configuration. All render calls in the app
 * must pass through this manager so initialize() and render() cannot race across
 * tools or overwrite one another's settings.
 */
class MermaidRenderManager {
  private queue: Promise<void> = Promise.resolve();
  private configKey = '';
  private renderCounter = 0;
  private mermaidPromise: Promise<MermaidApi> | null = null;

  /** Load Mermaid only when a Mermaid-backed tool actually renders a diagram. */
  private loadMermaid(): Promise<MermaidApi> {
    if (!this.mermaidPromise) {
      this.mermaidPromise = import('mermaid')
        .then((module) => module.default)
        .catch((error) => {
          this.mermaidPromise = null;
          throw error;
        });
    }
    return this.mermaidPromise;
  }

  public invalidateConfig(): void {
    this.configKey = '';
  }

  public render(
    code: string,
    config: MermaidConfig,
    options: RenderRequestOptions = {}
  ): Promise<string | null> {
    const trimmed = code.trim();
    if (!trimmed) return Promise.resolve('');

    const task = this.queue.then(async () => {
      if (options.shouldRender && !options.shouldRender()) return null;
      const mermaid = await this.loadMermaid();
      if (options.shouldRender && !options.shouldRender()) return null;

      const nextConfig = {
        ...config,
        startOnLoad: false,
        securityLevel: 'strict'
      } as MermaidConfig;
      const nextConfigKey = JSON.stringify(nextConfig);
      if (nextConfigKey !== this.configKey) {
        mermaid.initialize(nextConfig);
        this.configKey = nextConfigKey;
      }

      const prefix = (options.idPrefix || 'toolbox-mermaid').replace(/[^a-zA-Z0-9_-]/g, '-');
      const id = `${prefix}-${++this.renderCounter}`;

      try {
        const { svg } = await mermaid.render(id, trimmed);
        if (options.shouldRender && !options.shouldRender()) return null;
        return sanitizeMermaidSvg(svg);
      } catch (error) {
        if (typeof document !== 'undefined') {
          document.getElementById(`d${id}`)?.remove();
          document.getElementById(id)?.remove();
        }
        throw error;
      }
    });

    // Keep the queue alive after a failed render while returning the original
    // rejection to the caller.
    this.queue = task.then(() => undefined, () => undefined);
    return task;
  }
}

/**
 * Mermaid is already configured in strict mode, but its generated SVG is still
 * treated as untrusted markup before being placed into the document.
 * DOMPurify keeps normal SVG and foreignObject labels while removing scripts,
 * event-handler attributes and unsafe URL protocols.
 */
export function sanitizeMermaidSvg(svg: string): string {
  // Use an isolated DOMPurify instance because HTML_INTEGRATION_POINTS is
  // sticky in some DOMPurify versions and must not change Markdown HTML policy.
  if (!svgPurifier && typeof window !== 'undefined') {
    svgPurifier = DOMPurify(window);
  }
  const purifier = svgPurifier || DOMPurify;

  return purifier.sanitize(svg, {
    USE_PROFILES: { html: true, svg: true, svgFilters: true },
    ADD_TAGS: ['foreignObject'],
    HTML_INTEGRATION_POINTS: { foreignobject: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'audio', 'video'],
    RETURN_TRUSTED_TYPE: false
  }) as string;
}

export const mermaidRenderManager = new MermaidRenderManager();
