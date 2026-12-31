import { jsPDF } from 'jspdf';
import { RestaurantSettings } from '../types/menue';

export function buildMenueManualDoc(settings: RestaurantSettings): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  let y = 20;

  const addHeaderBand = (title: string, subtitle: string) => {
    doc.setFillColor(15, 76, 58); // Deep Emerald #0F4C3A
    doc.rect(0, 0, pageWidth, 42, 'F');
    doc.setTextColor(212, 168, 92); // Champagne Gold
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('PROBOHUB · MANUAL OFICIAL DO ADMINISTRADOR', margin, 14);
    doc.setTextColor(255, 255, 255);
    doc.setFont('times', 'bold');
    doc.setFontSize(24);
    doc.text(title, margin, 26);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(230, 236, 233);
    doc.text(subtitle, margin, 34);
    y = 54;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > 274) {
      doc.addPage();
      y = 22;
    }
  };

  const addSectionTitle = (num: string, title: string) => {
    ensureSpace(16);
    doc.setDrawColor(212, 168, 92);
    doc.setLineWidth(0.5);
    doc.line(margin, y, margin + 18, y);
    y += 6;
    doc.setTextColor(20, 20, 19);
    doc.setFont('times', 'bold');
    doc.setFontSize(15);
    doc.text(`${num}. ${title}`, margin, y);
    y += 7;
  };

  const addParagraph = (text: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(60, 58, 52);
    const lines = doc.splitTextToSize(text, contentWidth);
    ensureSpace(lines.length * 5.2 + 4);
    doc.text(lines, margin, y);
    y += lines.length * 5.2 + 3;
  };

  const addBullet = (lead: string, detail: string) => {
    const full = `${lead}: ${detail}`;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.8);
    doc.setTextColor(45, 44, 40);
    const lines = doc.splitTextToSize(full, contentWidth - 6);
    ensureSpace(lines.length * 5 + 3);
    doc.setFillColor(15, 76, 58);
    doc.circle(margin + 1.5, y - 1.3, 0.9, 'F');
    doc.text(lines, margin + 5, y);
    y += lines.length * 5 + 2.5;
  };

  // Cover & Intro
  addHeaderBand(
    'Menuê — Guia Completo de Operação',
    `${settings.restaurantName} · Cardápio Digital, Mesas QR Code e Gestão Financeira`
  );

  addParagraph(
    'Bem-vindo ao manual oficial do Menuê. Esta plataforma foi projetada sob a filosofia da Regra dos 3 Cliques: tanto o cliente na mesa quanto o gestor no salão concluem qualquer ação principal em até três toques, com persistência em nuvem e funcionamento resiliente mesmo em oscilações de rede.'
  );

  addSectionTitle('01', 'Acesso Rápido e Perfis de Uso');
  addBullet(
    'Login Simplificado',
    'O acesso ocorre exclusivamente por Primeiro Nome, Último Nome e senha livre de 4 dígitos (protegida por hash criptográfico SHA-256), dispensando e-mails ou aplicativos de terceiros.'
  );
  addBullet(
    'Perfil Cliente',
    'Visualiza o cardápio fotográfico por categorias, seleciona ou escaneia o QR Code da mesa, envia pedidos com observações rápidas ou por voz, aciona o Sino do Garçom e acompanha a conta digital com pagamento via Pix ou Cartão.'
  );
  addBullet(
    'Perfil Administrador',
    'Acesso exclusivo ao Painel Administrativo: fila de pedidos da cozinha em tempo real, central de alertas do sino de garçom, gestão completa do cardápio, gerador de QR Codes por mesa, painel de faturamento e configurações do estabelecimento.'
  );

  addSectionTitle('02', 'Jornada do Cliente na Mesa');
  addBullet(
    'QR Code Exclusivo por Mesa',
    'Cada mesa possui um QR Code único (?mesa=01 a ?mesa=' +
      String(settings.totalTables).padStart(2, '0') +
      '). Ao apontar a câmera do iPhone ou Android, o cliente abre o Menuê já vinculado à mesa sem baixar nenhum aplicativo.'
  );
  addBullet(
    'Sino de Chamar Garçom',
    'Com um toque no botão de sino, o cliente escolhe o motivo exato (Chamar Garçom, Trazer a Conta, Talheres/Guardanapos, Sommelier/Vinhos ou Água/Gelo). O chamado aparece instantaneamente no Painel Administrativo.'
  );
  addBullet(
    'Pedidos em 3 Cliques & Comando de Voz',
    'Adicione pratos com chips de personalização rápida (ponto da carne, sem cebola, gelo e limão) ou dite observações por voz. O cliente acompanha cada etapa: Recebido, Em Preparo, Pronto e Entregue.'
  );
  addBullet(
    'Fechamento, Recibo e Reservas',
    'A comanda calcula automaticamente a taxa de serviço (' +
      settings.serviceFeePercent +
      '%), gera chave Pix instantânea (' +
      settings.pixKey +
      ') e permite reservar mesas com confirmação rápida via WhatsApp.'
  );

  addSectionTitle('03', 'Painel Administrativo e Operação de Salão');
  addBullet(
    'Central de Pedidos (Cozinha & Salão)',
    'Avance o status dos pedidos com um toque (Recebido -> Em Preparo -> Pronto -> Entregue -> Pago). Ao concluir o pagamento, o valor entra automaticamente no relatório de faturamento.'
  );
  addBullet(
    'Gestão de Cardápio em Tempo Real',
    'Cadastre novos pratos, ajuste preços, altere tempo de preparo, destaque sugestões do chef ou pause itens esgotados instantaneamente em todos os celulares conectados.'
  );
  addBullet(
    'Gerador e Impressão de QR Codes',
    'Na aba Mesas & QR Code, visualize, copie o link direto ou baixe o cartão de mesa pronto para impressão em acrílico ou display de mesa.'
  );

  addSectionTitle('04', 'Área Exclusiva de Faturamento');
  addParagraph(
    'Acessível exclusivamente ao perfil Administrador, a aba Faturamento consolida toda a performance financeira do estabelecimento em gráfico interativo com quatro janelas temporais:'
  );
  addBullet('Diário', 'Acompanha a evolução dia a dia dos últimos 14 dias, ticket médio e volume de pedidos.');
  addBullet('Semanal', 'Agrupa semanas operacionais para identificar picos de movimento e comparativos.');
  addBullet('Mensal', 'Exibe o histórico de 12 meses de receita bruta e liquidez operacional.');
  addBullet('Anual', 'Consolida o crescimento ano contra ano para planejamento estratégico e expansão.');

  addSectionTitle('05', 'Modo Escuro, Modo Offline e Conformidade LGPD');
  addBullet(
    'Modo Escuro Nativo (Dark Mode)',
    'Alternância instantânea no topo da tela para conforto visual em ambientes intimistas, jantares à meia-luz e operação noturna prolongada.'
  );
  addBullet(
    'Resiliência Offline',
    'O Menuê mantém cache local persistente em IndexedDB: cardápio e registros continuam acessíveis durante instabilidades de Wi-Fi e sincronizam automaticamente quando o sinal retorna.'
  );
  addBullet(
    'Privacidade & LGPD',
    'Minimização de dados pessoais (apenas nome e PIN criptografado), sem compartilhamento com terceiros e total transparência operacional.'
  );

  // Commercial ProboHub box at the end
  ensureSpace(38);
  y += 4;
  doc.setFillColor(244, 243, 238);
  doc.setDrawColor(212, 168, 92);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentWidth, 30, 2, 2, 'FD');
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 76, 58);
  doc.text('ProboHub - Aplicativos específicos sob encomenda', margin + 6, y + 9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(40, 40, 38);
  const promoLines = doc.splitTextToSize(
    'Encomende sua versão exclusiva personalizada com a marca e as regras do seu negócio em https://probohubapp.com.br — automatizamos seu atendimento e colocamos sua empresa na palma da mão do seu cliente.',
    contentWidth - 12
  );
  doc.text(promoLines, margin + 6, y + 16);

  // Page footers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(130, 128, 120);
    doc.text(
      `Menuê · ProboHub (https://probohubapp.com.br) — Página ${i} de ${totalPages}`,
      margin,
      288
    );
  }

  return doc;
}

export function downloadMenueManualPdf(settings: RestaurantSettings): void {
  const doc = buildMenueManualDoc(settings);
  doc.save('Manual-Administrativo-Menue-ProboHub.pdf');
}

export function getMenueManualBlobUrl(settings: RestaurantSettings): string {
  const doc = buildMenueManualDoc(settings);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}
