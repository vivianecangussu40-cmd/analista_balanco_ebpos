import React from 'react';

export type WorkspaceView = 'upload' | 'report' | 'ai-config';

interface TopBarProps {
  currentView: WorkspaceView;
  hasReport: boolean;
  onNavigate: (view: WorkspaceView) => void;
  onLoadSample: () => void;
  onResetReport: () => void;
  isLoading: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentView,
  hasReport,
  onNavigate,
  onLoadSample,
  onResetReport,
  isLoading,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate(hasReport ? 'report' : 'upload')}
          className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900 rounded"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          FinSight Contábil AI
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              currentView === 'upload'
                ? 'text-[#0F172A] border-[#0F172A]'
                : 'text-slate-500 border-transparent hover:text-[#0F172A]'
            }`}
          >
            Importar Balanço
          </button>

          <button
            type="button"
            onClick={() => hasReport && onNavigate('report')}
            disabled={!hasReport}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              !hasReport
                ? 'text-slate-300 border-transparent cursor-not-allowed'
                : currentView === 'report'
                ? 'text-[#0F172A] border-[#0F172A] cursor-pointer'
                : 'text-slate-500 border-transparent hover:text-[#0F172A] cursor-pointer'
            }`}
          >
            Diagnóstico
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ai-config')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              currentView === 'ai-config'
                ? 'text-[#0F172A] border-[#0F172A]'
                : 'text-slate-500 border-transparent hover:text-[#0F172A]'
            }`}
          >
            Fallback OpenRouter
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          {hasReport ? (
            <button
              type="button"
              onClick={onResetReport}
              disabled={isLoading}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Novo Balanço
            </button>
          ) : (
            <button
              type="button"
              onClick={onLoadSample}
              disabled={isLoading}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Carregar Exemplo
            </button>
          )}
        </div>
      </div>

      {/* Compact Mobile Navigation Row */}
      <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-5 overflow-x-auto text-xs font-medium">
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className={`whitespace-nowrap shrink-0 py-1 ${
            currentView === 'upload' ? 'text-[#0F172A] font-semibold' : 'text-slate-500'
          }`}
        >
          Importar Balanço
        </button>
        <button
          type="button"
          onClick={() => hasReport && onNavigate('report')}
          disabled={!hasReport}
          className={`whitespace-nowrap shrink-0 py-1 ${
            !hasReport
              ? 'text-slate-300'
              : currentView === 'report'
              ? 'text-[#0F172A] font-semibold'
              : 'text-slate-500'
          }`}
        >
          Diagnóstico
        </button>
        <button
          type="button"
          onClick={() => onNavigate('ai-config')}
          className={`whitespace-nowrap shrink-0 py-1 ${
            currentView === 'ai-config' ? 'text-[#0F172A] font-semibold' : 'text-slate-500'
          }`}
        >
          Fallback OpenRouter
        </button>
      </div>
    </header>
  );
};
