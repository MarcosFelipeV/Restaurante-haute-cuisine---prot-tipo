import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically suppress once running in standalone app mode
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`menue-btn inline-flex items-center gap-1.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-white dark:bg-[#191C19] text-[#141413] dark:text-[#F4F3EE] hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:hover:border-[#D4A85C] dark:hover:text-[#D4A85C] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
        }`}
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5" />
        ) : (
          <Smartphone className="w-3.5 h-3.5" />
        )}
        <span>{isInstallable ? 'Instalar App' : 'Tela Inicial'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#2A2E2A] p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0F4C3A] dark:text-[#D4A85C]">
                  Acesso Rápido no Celular
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-0.5">
                  Adicionar Menuê à Tela Inicial
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 text-[#78756B] hover:text-[#141413] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-sm text-[#57554E] dark:text-[#C7C4B8] leading-relaxed">
                <p className="flex items-start gap-2">
                  <Share className="w-4 h-4 mt-0.5 text-[#0F4C3A] dark:text-[#D4A85C] shrink-0" />
                  <span>
                    1. No Safari do iPhone/iPad, toque no ícone <strong>Compartilhar</strong> na barra inferior.
                  </span>
                </p>
                <p>
                  2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
                </p>
                <p>
                  3. Confirme em <strong>Adicionar</strong> — o ícone do Menuê abrirá em tela cheia como um app nativo.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 text-sm text-[#57554E] dark:text-[#C7C4B8] leading-relaxed">
                <p>
                  <strong>No Android (Chrome):</strong> toque no menu <strong>⋮</strong> do navegador e selecione{' '}
                  <strong>Adicionar à tela inicial</strong> ou <strong>Instalar aplicativo</strong>.
                </p>
                <p>
                  <strong>No iPhone (Safari):</strong> toque em <strong>Compartilhar</strong> e escolha{' '}
                  <strong>Adicionar à Tela de Início</strong>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="menue-btn w-full py-2.5 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3B2D] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-sm font-semibold cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
