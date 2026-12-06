import { Outlet, useLocation } from 'react-router-dom';
import { findToolByPath } from '../../registry/tools';
import { ToolboxBar } from './ToolboxBar';

export function AppShell() {
  const { pathname } = useLocation();
  const currentTool = findToolByPath(pathname);
  const isHome = pathname === '/';
  const isFullHeight = currentTool?.layout === 'full-height';

  return (
    <div
      className={`relative isolate flex flex-col w-full ${
        isFullHeight ? 'h-screen h-dvh overflow-hidden' : 'min-h-screen'
      }`}
    >
      <div className="app-aurora" aria-hidden="true" />
      {!isHome && <ToolboxBar />}
      <main
        className={`relative z-10 ${
          isFullHeight
            ? 'flex-1 min-h-0 w-full overflow-hidden flex flex-col'
            : 'flex-1 w-full'
        }`}
      >
        <Outlet />
      </main>
    </div>
  );
}
