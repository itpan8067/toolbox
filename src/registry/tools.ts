import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import {
  Braces,
  FileText,
  ShieldCheck,
  Workflow,
  type LucideIcon
} from 'lucide-react';

export type ToolLayout = 'content' | 'full-height';
export type ToolPage = LazyExoticComponent<ComponentType>;

export interface ToolDefinition {
  id: string;
  name: string;
  path: string;
  icon: LucideIcon;
  desc: string;
  category: string;
  keywords: readonly string[];
  layout: ToolLayout;
  enabled: boolean;
  component: ToolPage;
  iconGradient: string;
  glowColor: string;
}

/**
 * The only place where a tool is registered.
 * Navigation, the home page, app routes and shell layout all consume this list.
 */
export const TOOL_REGISTRY: readonly ToolDefinition[] = [
  {
    id: 'editor',
    name: 'Markdown 编辑器',
    path: '/editor',
    icon: FileText,
    desc: '实时预览 · 代码高亮 · 数学公式 · Mermaid 图表',
    category: '文档与文本',
    keywords: ['markdown', 'md', '文档', '编辑器'],
    layout: 'full-height',
    enabled: true,
    component: lazy(() => import('../tools/markdown-editor')),
    iconGradient: 'from-teal-400/90 to-emerald-600/90',
    glowColor: 'rgba(45, 212, 191, 0.28)'
  },
  {
    id: 'ip',
    name: 'IP 纯净度检测',
    path: '/ip',
    icon: ShieldCheck,
    desc: '纯净度评分 · 代理/VPN 风险 · 网络归属',
    category: '网络工具',
    keywords: ['ip', 'ipv4', 'ipv6', 'proxy', 'vpn', '网络'],
    layout: 'content',
    enabled: true,
    component: lazy(() => import('../tools/ip-check')),
    iconGradient: 'from-sky-400/90 to-blue-600/90',
    glowColor: 'rgba(56, 189, 248, 0.28)'
  },
  {
    id: 'json',
    name: 'JSON 编辑器',
    path: '/json',
    icon: Braces,
    desc: '格式化 · 压缩 · 校验 · 树视图 · 编辑',
    category: '开发工具',
    keywords: ['json', '格式化', '校验', '开发'],
    layout: 'full-height',
    enabled: true,
    component: lazy(() => import('../tools/json-editor')),
    iconGradient: 'from-violet-400/90 to-indigo-600/90',
    glowColor: 'rgba(167, 139, 250, 0.28)'
  },
  {
    id: 'mermaid',
    name: 'Mermaid',
    path: '/mermaid',
    icon: Workflow,
    desc: '可视化流程图编辑器 · 节点/连线样式调整 · SVG/PNG 导出',
    category: '图表工具',
    keywords: ['mermaid', '流程图', '时序图', '图表'],
    layout: 'full-height',
    enabled: true,
    component: lazy(() => import('../tools/mermaid-studio')),
    iconGradient: 'from-fuchsia-400/90 to-purple-600/90',
    glowColor: 'rgba(232, 121, 249, 0.26)'
  }
] as const;

function validateToolRegistry(tools: readonly ToolDefinition[]): void {
  const ids = new Set<string>();
  const paths = new Set<string>();

  for (const tool of tools) {
    if (!tool.id.trim()) throw new Error('Tool registry: tool id cannot be empty');
    if (!tool.path.startsWith('/') || tool.path === '/') {
      throw new Error(`Tool registry: invalid path for \"${tool.id}\": ${tool.path}`);
    }
    if (ids.has(tool.id)) throw new Error(`Tool registry: duplicate id \"${tool.id}\"`);
    if (paths.has(tool.path)) throw new Error(`Tool registry: duplicate path \"${tool.path}\"`);
    ids.add(tool.id);
    paths.add(tool.path);
  }
}

validateToolRegistry(TOOL_REGISTRY);

/** Backward-compatible alias for code that used the previous registry name. */
export const TOOLS = TOOL_REGISTRY;
export const ENABLED_TOOLS = TOOL_REGISTRY.filter((tool) => tool.enabled);

/** Match only a full route segment; `/ip-extra` must not match `/ip`. */
export function findToolByPath(pathname: string): ToolDefinition | undefined {
  return ENABLED_TOOLS
    .filter((tool) => pathname === tool.path || pathname.startsWith(`${tool.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
}
