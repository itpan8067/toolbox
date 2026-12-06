import { Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/Layout/AppShell';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ENABLED_TOOLS } from './registry/tools';
import { ToolLoadingFallback } from './shared/components/ToolLoadingFallback';
import { ToolErrorBoundary } from './shared/components/ToolErrorBoundary';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          {ENABLED_TOOLS.map((tool) => {
            const ToolComponent = tool.component;
            return (
              <Route
                key={tool.id}
                path={`${tool.path.replace(/^\//, '')}/*`}
                element={
                  <ToolErrorBoundary toolName={tool.name}>
                    <Suspense fallback={<ToolLoadingFallback />}>
                      <ToolComponent />
                    </Suspense>
                  </ToolErrorBoundary>
                }
              />
            );
          })}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
