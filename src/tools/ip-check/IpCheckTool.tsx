import { FormEvent, useCallback, useState } from 'react';
import { requestJson } from '../../shared/services/apiClient';
import { copyTextToClipboard } from '../../shared/utils/clipboard';
import { Check, Copy, Eye, EyeOff, Globe, RefreshCw, Search, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';

interface IpFlags {
  proxy: boolean | null;
  vpn: boolean | null;
  tor: boolean | null;
  hosting: boolean | null;
  compromised: boolean | null;
  scraper: boolean | null;
  anonymous: boolean | null;
}

interface IpSource {
  name: string;
  status: 'ok' | 'error';
  message?: string;
  warning?: string | null;
  risk?: number | null;
  location?: {
    country?: string;
    region?: string;
    city?: string;
    timezone?: string;
  };
  network?: {
    asn?: string | null;
    org?: string | null;
    type?: string | null;
  };
}

interface IpCheckResult {
  ip: string;
  checkedAt: string;
  score: number | null;
  risk: number | null;
  level: 'low' | 'medium' | 'high' | 'unknown';
  flags: IpFlags;
  coverage: number;
  total: number;
  confidence: number | null;
  network: { asn?: string | null; org?: string | null; type?: string | null } | null;
  location: { country?: string; region?: string; city?: string; timezone?: string } | null;
  sources: IpSource[];
  methodology: string;
  cached?: boolean;
}

const FLAG_LABELS: Record<keyof IpFlags, string> = {
  proxy: '代理',
  vpn: 'VPN',
  tor: 'Tor',
  hosting: '机房 / 数据中心',
  compromised: '受控设备',
  scraper: '自动采集',
  anonymous: '匿名网络'
};

const LEVEL_META: Record<
  IpCheckResult['level'],
  { label: string; desc: string; color: string; bg: string }
> = {
  low: {
    label: '纯净度较高',
    desc: '未发现明显的代理、机房或高危风险记录。',
    color: 'text-emerald-700 dark:text-emerald-300',
    bg: 'bg-emerald-500/10 border-emerald-500/25'
  },
  medium: {
    label: '存在一定风险',
    desc: '数据源存在中等风险记录，可能为共享出口、机房或常见代理段。',
    color: 'text-amber-700 dark:text-amber-300',
    bg: 'bg-amber-500/10 border-amber-500/25'
  },
  high: {
    label: '风险较高',
    desc: '数据源标记了较高风险或匿名代理特征，部分站点可能触发风控。',
    color: 'text-rose-700 dark:text-rose-300',
    bg: 'bg-rose-500/10 border-rose-500/25'
  },
  unknown: {
    label: '暂无评分',
    desc: '风险数据源暂时不可用或查询额度已用完，请稍后重试。',
    color: 'text-[var(--text-secondary)]',
    bg: 'bg-slate-500/10 border-slate-500/20'
  }
};

async function detectCurrentPublicIp(): Promise<string> {
  const endpoints = [
    'https://api.ipify.org?format=json',
    'https://api64.ipify.org?format=json',
    'https://ipwho.is/'
  ];
  for (const url of endpoints) {
    try {
      const data = await requestJson<{ ip?: string }>(url, { signal: AbortSignal.timeout(5000) });
      if (data.ip && typeof data.ip === 'string') return data.ip;
    } catch {
      // try next
    }
  }
  throw new Error('无法自动获取当前公网 IP，请手动输入需要检测的 IP 地址');
}

export function IpCheckTool() {
  const [ipInput, setIpInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IpCheckResult | null>(null);
  const [hideIp, setHideIp] = useState(false);
  const [copied, setCopied] = useState(false);

  const runCheck = useCallback(async (targetIp?: string) => {
    setLoading(true);
    setError(null);
    try {
      let queryIp = (targetIp ?? '').trim();
      if (!queryIp) {
        queryIp = await detectCurrentPublicIp();
        setIpInput(queryIp);
      }
      const data = await requestJson<IpCheckResult>(`/api/check?ip=${encodeURIComponent(queryIp)}`);
      setResult(data);
    } catch (e) {
      setError((e as Error).message || '查询失败，请确认后端 API 已启动');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runCheck(ipInput);
  };

  const handleCopyIp = async () => {
    if (!result?.ip) return;
    try {
      const copiedSuccessfully = await copyTextToClipboard(result.ip);
      if (!copiedSuccessfully) return;
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const maskIp = (ip: string) => {
    if (!hideIp) return ip;
    if (ip.includes(':')) return 'xxxx:xxxx:••••:xxxx';
    const parts = ip.split('.');
    return parts.length === 4 ? `${parts[0]}.•••.•••.${parts[3]}` : '•••.•••.•••.•••';
  };

  const levelInfo = result ? LEVEL_META[result.level] : LEVEL_META.unknown;
  const locationText = result?.location
    ? [result.location.country, result.location.region, result.location.city]
        .filter(Boolean)
        .join(' · ') || '未知位置'
    : '未知位置';

  return (
    <div className="min-h-full py-8 px-4 text-[var(--text-primary)] sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Intro & Search */}
        <section className="glass-panel rounded-[1.75rem] p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                <Globe className="w-3.5 h-3.5" /> IP Purity Check
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-[-0.03em] sm:text-[28px]">IP 纯净度检测</h1>
            </div>
            <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={hideIp}
                onChange={(e) => setHideIp(e.target.checked)}
                className="rounded border-slate-300"
              />
              {hideIp ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              隐藏 IP
            </label>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 mt-4">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={ipInput}
                onChange={(e) => setIpInput(e.target.value)}
                placeholder="输入公网 IPv4 / IPv6，留空则检测当前 IP"
                maxLength={45}
                className="glass-input h-11 pl-10 pr-4 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="glass-button glass-button-primary h-11 px-5 text-sm"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? '检测中...' : '开始检测'}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setIpInput('');
                void runCheck('');
              }}
              className="glass-button h-11 px-4 text-sm"
            >
              检测我的 IP
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3.5 text-sm text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          )}
        </section>

        {/* Results */}
        {result && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Score Card */}
              <article className="glass-panel flex flex-col justify-between rounded-[1.65rem] p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">参考纯净度</h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${levelInfo.bg} ${levelInfo.color}`}
                  >
                    {levelInfo.label}
                  </span>
                </div>

                <div className="my-5 flex flex-col items-center gap-4 text-center min-[430px]:flex-row min-[430px]:gap-6 min-[430px]:text-left">
                  <div className="flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-full border border-teal-400/30 bg-teal-500/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_36px_-12px_rgba(20,184,166,0.55)]">
                    <span className="text-3xl font-bold tracking-tight">
                      {result.score !== null ? result.score : '—'}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">/ 100</span>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {levelInfo.desc}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      覆盖检测项：{result.coverage} / {result.total}
                      {result.cached ? ' · 命中缓存' : ''}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{result.methodology}</p>
              </article>

              {/* Identity Card */}
              <article className="glass-panel rounded-[1.65rem] p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">IP 身份信息</h2>
                  <span className="glass-chip px-2.5 py-1 text-[11px]">
                    {result.ip.includes(':') ? 'IPv6' : 'IPv4'}
                  </span>
                </div>

                <div className="flex items-center gap-2 mt-4">
                  <strong className="break-all font-mono text-xl tracking-tight sm:text-2xl">{maskIp(result.ip)}</strong>
                  <button
                    type="button"
                    onClick={handleCopyIp}
                    title="复制 IP"
                    className="rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-hover)]"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>

                <p className="text-sm text-[var(--accent)] font-medium mt-1">
                  {locationText}
                </p>

                <dl className="grid grid-cols-2 gap-3 mt-5 text-sm">
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">网络运营商</dt>
                    <dd className="font-medium mt-0.5 truncate" title={result.network?.org || '—'}>
                      {result.network?.org || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">网络编号 (ASN)</dt>
                    <dd className="font-medium font-mono mt-0.5">{result.network?.asn || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">网络类型</dt>
                    <dd className="font-medium mt-0.5">{result.network?.type || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">所在时区</dt>
                    <dd className="font-medium mt-0.5">{result.location?.timezone || '—'}</dd>
                  </div>
                </dl>
              </article>
            </div>

            {/* Risk Flags */}
            <section className="glass-panel rounded-[1.65rem] p-5 sm:p-6">
              <h2 className="text-base font-semibold mb-4">风险项明细</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {(Object.keys(FLAG_LABELS) as Array<keyof IpFlags>).map((key) => {
                  const val = result.flags[key];
                  return (
                    <div
                      key={key}
                      className={`p-3 rounded-xl border text-center ${
                        val === true
                          ? 'bg-rose-500/10 border-rose-500/25'
                          : val === false
                            ? 'bg-emerald-500/10 border-emerald-500/25'
                            : 'bg-slate-500/[0.07] border-slate-500/20'
                      }`}
                    >
                      <div className="flex justify-center mb-1.5">
                        {val === true ? (
                          <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                        ) : val === false ? (
                          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <ShieldQuestion className="w-5 h-5 text-[var(--text-muted)]" />
                        )}
                      </div>
                      <div className="text-xs font-medium">{FLAG_LABELS[key]}</div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        {val === true ? '已检出' : val === false ? '未检出' : '未知'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Data Sources */}
            <section className="glass-panel rounded-[1.65rem] p-5 sm:p-6">
              <h2 className="text-base font-semibold mb-3">数据来源</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {result.sources.map((src) => (
                  <div
                    key={src.name}
                    className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-4 transition-colors hover:bg-[var(--glass-hover)]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold">{src.name}</span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${
                          src.status === 'ok'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400'
                        }`}
                      >
                        {src.status === 'ok' ? '正常' : '不可用'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-[var(--text-secondary)]">
                      {src.status === 'ok'
                        ? src.warning || '已成功返回查询结果'
                        : src.message || '数据源暂不可用'}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export default IpCheckTool;
