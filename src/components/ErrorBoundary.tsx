import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu uma instabilidade temporária.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Menuê ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] dark:bg-[#0C0D0C] px-6 py-12">
          <div className="max-w-md w-full bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#2A2E2A] rounded-xl p-8 text-center">
            <h1 className="font-display text-3xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
              Menuê
            </h1>
            <p className="mt-3 text-sm text-[#57554E] dark:text-[#A3A198] leading-relaxed">
              Não foi possível concluir a sincronização neste instante. Verifique sua conexão e recarregue para continuar normalmente.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="menue-btn mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] active:bg-[#082C22] text-white text-sm font-medium whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              Recarregar Menuê
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
