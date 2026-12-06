export type ThemeKey = 'redux' | 'default' | 'neutral' | 'forest' | 'dark';
export type LayoutEngine = 'elk' | 'dagre';
export type DirectionKey = 'TD' | 'LR' | 'RL' | 'BT';

export const DEFAULT_TITLE = 'UxPlay RAOP Session';

export const DEFAULT_CODE = `flowchart TD
  subgraph ConnA["raop_conn_t #1 (conn_id=1, cls=session_A)"]
    RTPA["raop_rtp_thread #1 (UDP 动态端口)"]
    MIRA["raop_rtp_mirror_thread #1 (TCP 动态端口)"]
    AUDA["raop_rtp_thread_udp #1 (UDP 动态端口)"]
  end
  subgraph ConnB["raop_conn_t #2 (conn_id=2, cls=session_B)"]
    RTPB["raop_rtp_thread #2 (UDP 动态端口)"]
    MIRB["raop_rtp_mirror_thread #2 (TCP 动态端口)"]
    AUDB["raop_rtp_thread_udp #2 (UDP 动态端口)"]
  end
  iPhoneA["iPhone A (192.168.3.15)"] --> mDNS["单一 mDNS 服务 (UxPlay-WinCLI : TCP 50072)"]
  iPhoneB["iPhone B (192.168.3.58)"] --> mDNS
  iPhoneA -- RTSP 控制连接 #1 --> HTTPD["单 httpd_thread (select 监听所有控制连接)"]
  iPhoneB -- RTSP 控制连接 #2 --> HTTPD
  HTTPD --> ConnA & ConnB
  MIRA -- "cls = session_A" --> SESS_A["App session_A<br>data/conn1_...h264 & .aac_eld"]
  AUDA -- "cls = session_A" --> SESS_A
  MIRB -- "cls = session_B" --> SESS_B["App session_B<br>data/conn2_...h264 & .aac_eld"]
  AUDB -- "cls = session_B" --> SESS_B`;

export const COLOR_PALETTE = [
  '#ffffff', '#f8fafc', '#fdf2ff', '#eefcf9', '#f0f9ff', '#fffbeb', '#fff1f2',
  '#18181b', '#2563eb', '#7c3aed', '#db2777', '#059669', '#d97706', '#dc2626'
];

export const THEME_OPTIONS: { key: ThemeKey; label: string; dot: string }[] = [
  { key: 'redux', label: 'Redux Color', dot: 'bg-fuchsia-400' },
  { key: 'default', label: 'Default', dot: 'bg-indigo-400' },
  { key: 'neutral', label: 'Neutral', dot: 'bg-slate-400' },
  { key: 'forest', label: 'Forest', dot: 'bg-emerald-500' },
  { key: 'dark', label: 'Dark', dot: 'bg-slate-800' }
];

export const DIRECTION_OPTIONS: { key: DirectionKey; label: string; arrow: string }[] = [
  { key: 'TD', label: '从上到下', arrow: '↓' },
  { key: 'LR', label: '从左到右', arrow: '→' },
  { key: 'RL', label: '从右到左', arrow: '←' },
  { key: 'BT', label: '从下到上', arrow: '↑' }
];

export const LAYOUT_OPTIONS: { key: LayoutEngine; label: string; desc: string }[] = [
  { key: 'elk', label: 'ELK', desc: '正交布线' },
  { key: 'dagre', label: 'Dagre', desc: '快速布局' }
];
