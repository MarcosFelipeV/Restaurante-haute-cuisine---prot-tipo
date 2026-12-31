import { ArrowUpRight } from 'lucide-react';

export function ProboHubTopBanner() {
  return (
    <div className="w-full bg-[#141413] dark:bg-[#070807] text-[#F4F3EE] border-b border-[#2A2E2A] px-4 py-2 text-center">
      <div className="max-w-7xl mx-auto flex flex-col items-center justify-center leading-tight">
        <p className="text-xs sm:text-[13px] font-semibold tracking-wide text-[#F4F3EE]">
          ProboHub - Protótipo teste
        </p>
        <p className="text-[11px] sm:text-xs text-[#C7C4B8] mt-0.5">
          Versão sob medida em{' '}
          <a
            href="https://probohubapp.com.br"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#D4A85C] hover:text-[#E5BE76] underline underline-offset-2 font-medium transition-colors"
          >
            https://probohubapp.com.br
          </a>
        </p>
      </div>
    </div>
  );
}

export function ProboHubSalesFooter() {
  return (
    <footer className="w-full bg-[#141413] dark:bg-[#080908] text-[#F4F3EE] border-t border-[#2A2E2A] mt-20">
      <div className="max-w-5xl mx-auto px-6 py-14 sm:py-16">
        <div className="space-y-4">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F3EE] [text-wrap:balance]">
            ProboHub - Aplicativos específicos sob encomenda
          </h2>

          <p className="text-sm sm:text-base text-[#E2DFD5] leading-relaxed">
            Quer um aplicativo como este, personalizado com o nome da sua marca ou seu próprio nome? Encomende sua versão exclusiva com todas as funcionalidades sob medida para o seu negócio através do site{' '}
            <a
              href="https://probohubapp.com.br"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#D4A85C] hover:text-[#E7C27D] underline underline-offset-4 font-medium transition-colors"
            >
              https://probohubapp.com.br
            </a>
          </p>

          <p className="text-sm text-[#B7B4A8] leading-relaxed">
            Seja qual for o seu ramo (profissional liberal, negócio de bairro, clínica, escritório, empresa de pequeno e médio porte … ), desenvolvemos aplicativos específicos para sua necessidade, automatizando seu atendimento, eliminando a necessidade de aplicativos de terceiros (adeus atendimento por Whats App) e aumentando de forma exponencial seus lucros. Colocamos você na palma da mão do seu cliente
          </p>

          <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#2A2E2A]">
            <a
              href="https://probohubapp.com.br"
              target="_blank"
              rel="noopener noreferrer"
              className="menue-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4A85C] hover:bg-[#E2BA72] active:bg-[#BE9144] text-[#141413] text-sm font-semibold whitespace-nowrap shrink-0"
            >
              Encomendar meu aplicativo exclusivo
              <ArrowUpRight className="w-4 h-4" />
            </a>
            <p className="text-xs text-[#8C897E]">
              Menuê · Protótipo aberto de demonstração · ProboHub
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
