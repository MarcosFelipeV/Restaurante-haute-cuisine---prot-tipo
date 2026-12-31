import React, { useState } from 'react';
import {
  ArrowRight,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import { registerOrEnterPrototype } from '../lib/auth';
import { HERO_IMAGE_URL } from '../lib/seedData';
import { AccountSession, UserRole } from '../types/menue';
import { PWAInstallButton } from './PWAInstallButton';
import { ProboHubSalesFooter, ProboHubTopBanner } from './ProboHubChrome';

interface AuthGateProps {
  onAuthenticated: (session: AccountSession) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  detectedTable: number;
}

export function AuthGate({
  onAuthenticated,
  darkMode,
  onToggleDarkMode,
  detectedTable,
}: AuthGateProps) {
  const [mode, setMode] = useState<'cadastro' | 'entrar'>('cadastro');
  const [role, setRole] = useState<UserRole>('cliente');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePinChange = (value: string) => {
    const digitsOnly = value.replace(/\D/g, '').slice(0, 4);
    setPin(digitsOnly);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await registerOrEnterPrototype({
        firstName,
        lastName,
        pin,
        role,
        mode,
      });
      if (result.error) {
        setError(result.error);
      } else if (result.session) {
        onAuthenticated(result.session);
      }
    } catch {
      setError('Não foi possível conectar ao banco de dados agora. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#0C0D0C] text-[#141413] dark:text-[#F4F3EE]">
      <ProboHubTopBanner />

      {/* Minimal 3-Zone Top Bar */}
      <header className="w-full border-b border-[#E6E4DD] dark:border-[#242724] bg-[#FAF9F6]/90 dark:bg-[#0C0D0C]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141413] dark:text-[#F4F3EE] whitespace-nowrap shrink-0">
            Menuê
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57554E] dark:text-[#A3A198]">
            <a
              href="#acesso"
              className="hover:text-[#0F4C3A] dark:hover:text-[#D4A85C] transition-colors whitespace-nowrap shrink-0"
            >
              Acesso Livre
            </a>
            <a
              href="#experiencia"
              className="hover:text-[#0F4C3A] dark:hover:text-[#D4A85C] transition-colors whitespace-nowrap shrink-0"
            >
              Experiência
            </a>
            <a
              href="https://probohubapp.com.br"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#0F4C3A] dark:hover:text-[#D4A85C] transition-colors whitespace-nowrap shrink-0"
            >
              Sob Encomenda
            </a>
          </nav>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label="Alternar modo claro e escuro"
            className="menue-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-white dark:bg-[#151715] text-xs font-medium text-[#141413] dark:text-[#F4F3EE] hover:border-[#0F4C3A] dark:hover:border-[#D4A85C] hover:text-[#0F4C3A] dark:hover:text-[#D4A85C] whitespace-nowrap shrink-0"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? 'Modo Claro' : 'Modo Escuro'}</span>
          </button>
        </div>
      </header>

      {/* Main Split Editorial Entry */}
      <main id="acesso" className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Editorial Media Showcase */}
          <div
            id="experiencia"
            className="lg:col-span-6 group relative rounded-2xl overflow-hidden border border-[#E6E4DD] dark:border-[#242724] min-h-[340px] lg:min-h-[580px] bg-[#151715]"
          >
            <img
              src={HERO_IMAGE_URL}
              alt="Mesa posta de alta gastronomia Menuê com prato autoral e taça de vinho"
              referrerPolicy="no-referrer"
              className="menue-media-zoom w-full h-full object-cover lg:h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 p-7 sm:p-10 text-[#F4F3EE]">
              <p className="text-xs font-medium text-[#D4A85C] tracking-wide">
                Mesa {String(detectedTable).padStart(2, '0')} · Cardápio Digital &amp; Gestão de Salão
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.08] mt-2 [text-wrap:balance]">
                A alta gastronomia na ponta dos dedos.
              </h1>
              <p className="mt-4 text-sm sm:text-base text-[#E2DFD5] max-w-lg leading-relaxed">
                Cardápio fotográfico por categorias, QR Code individual por mesa, sino inteligente de garçom, pedidos em 3 cliques e painel administrativo completo com análise de faturamento.
              </p>
              <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#D5D1C5]">
                <span>Acesso via navegador (iPhone, Android e PC)</span>
                <span aria-hidden="true">·</span>
                <span>Banco de dados em tempo real</span>
                <span aria-hidden="true">·</span>
                <span>Modo escuro nativo</span>
              </div>
            </div>
          </div>

          {/* Right Form: Exclusive First Name + Last Name + 4-Digit PIN */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] rounded-2xl p-7 sm:p-10">
              <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#EFECE4] dark:border-[#242724]">
                <div>
                  <h2 className="font-display text-3xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
                    Entrar no Menuê
                  </h2>
                  <p className="text-sm text-[#57554E] dark:text-[#A3A198] mt-1">
                    Teste livremente como Cliente ou Administrador em segundos.
                  </p>
                </div>
                <UtensilsCrossed className="w-7 h-7 text-[#0F4C3A] dark:text-[#D4A85C] shrink-0" />
              </div>

              {/* Mode Switcher */}
              <div className="mt-6 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F3F2EE] dark:bg-[#1D201D]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('cadastro');
                    setError(null);
                  }}
                  className={`menue-btn py-2.5 px-3 rounded-lg text-sm font-medium whitespace-nowrap ${
                    mode === 'cadastro'
                      ? 'bg-[#0F4C3A] text-white dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                      : 'text-[#57554E] dark:text-[#A3A198] hover:text-[#141413] dark:hover:text-white'
                  }`}
                >
                  Criar Acesso Livre
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('entrar');
                    setError(null);
                  }}
                  className={`menue-btn py-2.5 px-3 rounded-lg text-sm font-medium whitespace-nowrap ${
                    mode === 'entrar'
                      ? 'bg-[#0F4C3A] text-white dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                      : 'text-[#57554E] dark:text-[#A3A198] hover:text-[#141413] dark:hover:text-white'
                  }`}
                >
                  Já Tenho Senha
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                {mode === 'cadastro' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-2">
                      Escolha seu perfil de teste
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setRole('cliente')}
                        className={`menue-btn flex flex-col items-start p-4 rounded-xl border text-left ${
                          role === 'cliente'
                            ? 'border-[#0F4C3A] bg-[#0F4C3A]/5 dark:border-[#D4A85C] dark:bg-[#D4A85C]/10'
                            : 'border-[#E6E4DD] dark:border-[#2A2E2A] hover:border-[#B88A44]'
                        }`}
                      >
                        <User className="w-4 h-4 text-[#0F4C3A] dark:text-[#D4A85C]" />
                        <span className="mt-2 text-sm font-semibold text-[#141413] dark:text-[#F4F3EE]">
                          Cliente
                        </span>
                        <span className="text-xs text-[#57554E] dark:text-[#A3A198] mt-0.5">
                          Cardápio, pedidos e sino
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRole('administrador')}
                        className={`menue-btn flex flex-col items-start p-4 rounded-xl border text-left ${
                          role === 'administrador'
                            ? 'border-[#0F4C3A] bg-[#0F4C3A]/5 dark:border-[#D4A85C] dark:bg-[#D4A85C]/10'
                            : 'border-[#E6E4DD] dark:border-[#2A2E2A] hover:border-[#B88A44]'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4 text-[#0F4C3A] dark:text-[#D4A85C]" />
                        <span className="mt-2 text-sm font-semibold text-[#141413] dark:text-[#F4F3EE]">
                          Administrador
                        </span>
                        <span className="text-xs text-[#57554E] dark:text-[#A3A198] mt-0.5">
                          Painel, faturamento e PDF
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="menue-first-name"
                      className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5"
                    >
                      Primeiro nome
                    </label>
                    <input
                      id="menue-first-name"
                      type="text"
                      required
                      maxLength={40}
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ex.: Mariana"
                      className="w-full h-11 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-sm text-[#141413] dark:text-[#F4F3EE] placeholder:text-[#9A978C] focus:outline-none focus:border-[#0F4C3A] dark:focus:border-[#D4A85C] transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="menue-last-name"
                      className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5"
                    >
                      Último nome
                    </label>
                    <input
                      id="menue-last-name"
                      type="text"
                      required
                      maxLength={40}
                      autoComplete="family-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Ex.: Silva"
                      className="w-full h-11 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-sm text-[#141413] dark:text-[#F4F3EE] placeholder:text-[#9A978C] focus:outline-none focus:border-[#0F4C3A] dark:focus:border-[#D4A85C] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="menue-pin"
                    className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5"
                  >
                    Senha livre de 4 dígitos
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#8C897E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="menue-pin"
                      type="password"
                      inputMode="numeric"
                      pattern="\d{4}"
                      maxLength={4}
                      required
                      value={pin}
                      onChange={(e) => handlePinChange(e.target.value)}
                      placeholder="••••"
                      className="w-full h-12 pl-10 pr-4 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] font-mono tabular-nums tracking-[0.5em] text-lg text-[#141413] dark:text-[#F4F3EE] placeholder:tracking-[0.35em] placeholder:text-[#9A978C] focus:outline-none focus:border-[#0F4C3A] dark:focus:border-[#D4A85C] transition-colors"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-[#78756B] dark:text-[#8E8B80]">
                    Apenas primeiro nome, último nome e 4 números. Sem e-mail ou cadastro burocrático.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-[#FDF2F2] dark:bg-[#2A1515] border border-[#F5C2C2] dark:border-[#5C2626] text-xs text-[#9B1C1C] dark:text-[#FCA5A5]"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="menue-btn w-full h-12 px-6 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3B2D] active:bg-[#082A20] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] dark:active:bg-[#BD9043] text-white dark:text-[#0C0D0C] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <span>
                    {submitting
                      ? 'Validando acesso...'
                      : mode === 'cadastro'
                        ? role === 'administrador'
                          ? 'Acessar como Administrador'
                          : 'Entrar no Cardápio como Cliente'
                        : 'Entrar no Menuê'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-[#EFECE4] dark:border-[#242724] flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-xs text-[#78756B] dark:text-[#8E8B80]">
                  Conformidade LGPD · Senha protegida por SHA-256.
                </p>
                <PWAInstallButton compact />
              </div>
            </div>
          </div>
        </div>
      </main>

      <ProboHubSalesFooter />
    </div>
  );
}
