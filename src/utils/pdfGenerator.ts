import jsPDF from 'jspdf';
import {
  FormalAlignment,
  ManagerialFeedback,
  WeeklyPortfolioSession,
  DailySession,
  WeeklyPreviousResultsSummary
} from '../types';

/**
 * Utilitário profissional de geração de documentos em formato PDF para
 * Feedbacks Gerenciais e Alinhamentos Formais (Individuais e Coletivos)
 * em conformidade com o padrão institucional HEAL Ops.
 */

// Retorna título formal com base na categoria e escopo
export function getAlignmentDocumentTitle(alignment: FormalAlignment): string {
  switch (alignment.category) {
    case 'RECONHECIMENTO':
      return 'TERMO DE RECONHECIMENTO E ELOGIO FORMAL';
    case 'ORIENTACAO_CONDUTA':
      return 'TERMO DE ORIENTAÇÃO DE CONDUTA E POSTURA';
    case 'ORIENTACAO_TECNICA':
      return 'TERMO DE ALINHAMENTO E ORIENTAÇÃO TÉCNICA';
    case 'PASSAGEM_PLATAOR_ESCALA':
      return 'REGISTRO DE ALINHAMENTO DE ESCALA E COBERTURA';
    case 'ALINHAMENTO_OPERACIONAL':
      return alignment.scope === 'COLETIVO'
        ? 'TERMO DE ALINHAMENTO OPERACIONAL COLETIVO'
        : 'TERMO DE ALINHAMENTO OPERACIONAL INDIVIDUAL';
    case 'DEFINICAO_PAPEL':
      return 'TERMO DE DEFINIÇÃO DE PAPEL E ATRIBUIÇÕES';
    case 'AJUSTE_FERIAS':
      return 'TERMO DE PROGRAMAÇÃO E ALINHAMENTO DE FÉRIAS';
    default:
      return alignment.scope === 'COLETIVO'
        ? 'TERMO DE ALINHAMENTO FORMAL COLETIVO'
        : 'TERMO DE ALINHAMENTO FORMAL INDIVIDUAL';
  }
}

/**
 * Desenha o cabeçalho institucional HEAL no topo de cada página
 */
function drawInstitutionalHeader(doc: jsPDF, documentNumber: string, pageNum: number, totalPages?: number) {
  // Faixa superior azul institucional
  doc.setFillColor(19, 79, 159); // #134F9F
  doc.rect(14, 10, 182, 3, 'F');

  // Cabeçalho institucional
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('INSTITUTO HEAL — GESTÃO HOSPITALAR & SAÚDE ASSISTENCIAL', 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Diretoria de Tecnologia da Informação — DTI | Núcleo de Governança Operacional (HEAL Ops)', 14, 22);

  // Número de protocolo à direita
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(`Doc: ${documentNumber}`, 196, 18, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Pág. ${pageNum}${totalPages ? ` de ${totalPages}` : ''}`, 196, 22, { align: 'right' });

  // Linha divisória sutil
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(14, 25, 196, 25);
}

/**
 * Desenha o rodapé institucional com rastreabilidade de emissão e numeração progressiva de páginas
 */
function drawInstitutionalFooter(doc: jsPDF, documentNumber: string, pageNum: number = 1, totalPages: number = 1) {
  const pageHeight = 297;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(14, pageHeight - 15, 196, pageHeight - 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  const now = new Date();
  const nowStr = `${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  doc.text(`Documento Institucional HEAL Ops · Ref: ${documentNumber} · Emitido em: ${nowStr}`, 14, pageHeight - 10);
  doc.text(`Página ${pageNum} de ${totalPages} — Via física para arquivo e registro formal`, 196, pageHeight - 10, { align: 'right' });
}

/**
 * Gera PDF completo para Alinhamento Formal (Individual ou Coletivo)
 */
export function generateAlignmentPDF(alignment: FormalAlignment, download: boolean = true): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = 182;
  let currentY = 32;

  // Página 1
  drawInstitutionalHeader(doc, alignment.alignmentNumber, 1);

  // Título Principal
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  const docTitle = getAlignmentDocumentTitle(alignment);
  doc.text(docTitle, pageWidth / 2, currentY, { align: 'center' });
  currentY += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Assunto: ${alignment.subject}`, pageWidth / 2, currentY, { align: 'center' });
  currentY += 7;

  // Box de Metadados da Reunião
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, currentY, contentWidth, 18, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('DATA E HORA:', marginX + 3, currentY + 5);
  doc.text('LOCAL / MEIO:', marginX + 50, currentY + 5);
  doc.text('GESTÃO / CONDUTOR:', marginX + 115, currentY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(alignment.dateTime, marginX + 3, currentY + 10);
  doc.text(alignment.location, marginX + 50, currentY + 10);
  doc.text(`${alignment.managerName} (${alignment.managerRole})`, marginX + 115, currentY + 10);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('ESCOPO:', marginX + 3, currentY + 15);
  doc.text('PERIODICIDADE:', marginX + 50, currentY + 15);
  doc.text('STATUS:', marginX + 115, currentY + 15);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(19, 79, 159);
  doc.text(alignment.scope === 'COLETIVO' ? 'Alinhamento Coletivo' : 'Alinhamento Individual', marginX + 18, currentY + 15);
  doc.text(alignment.periodicity === 'PERIODICO_MENSAL' ? 'Periódico Mensal' : 'Esporádico / Pontual', marginX + 76, currentY + 15);
  doc.text(alignment.status, marginX + 130, currentY + 15);

  currentY += 23;

  // 1. Participantes
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('1. PARTICIPANTES DO ALINHAMENTO', marginX, currentY);
  currentY += 4;

  // Tabela de participantes
  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, currentY, contentWidth, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text('NOME COMPLETO', marginX + 2, currentY + 4.2);
  doc.text('CARGO / ÁREA', marginX + 65, currentY + 4.2);
  doc.text('PAPEL NO ALINHAMENTO', marginX + 120, currentY + 4.2);
  doc.text('CONDIÇÃO / CIÊNCIA', marginX + 155, currentY + 4.2);
  currentY += 6;

  alignment.participants.forEach((part, idx) => {
    const isEven = idx % 2 === 0;
    if (isEven) {
      doc.setFillColor(255, 255, 255);
    } else {
      doc.setFillColor(248, 250, 252);
    }
    doc.rect(marginX, currentY, contentWidth, 5.5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(part.name, marginX + 2, currentY + 3.8);
    doc.text(`${part.role} - ${part.department}`, marginX + 65, currentY + 3.8);
    doc.text(part.alignmentRole, marginX + 120, currentY + 3.8);
    
    const scienceText = part.scienceStatus === 'CIENTE' 
      ? 'Ciente' 
      : part.scienceStatus === 'SOLICITOU_CORRECAO' 
      ? 'Ajuste Solicitado' 
      : 'Pendente de Ciência';
    doc.setTextColor(part.scienceStatus === 'CIENTE' ? 16 : 180, part.scienceStatus === 'CIENTE' ? 149 : 83, part.scienceStatus === 'CIENTE' ? 73 : 9);
    doc.text(scienceText, marginX + 155, currentY + 3.8);
    currentY += 5.5;
  });

  currentY += 4;

  // 2. Contexto e Objetivo
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('2. CONTEXTO E OBJETIVO DO ALINHAMENTO', marginX, currentY);
  currentY += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  const contextLines = doc.splitTextToSize(`Objetivo: ${alignment.objective}\nContexto: ${alignment.context}`, contentWidth);
  doc.text(contextLines, marginX, currentY);
  currentY += (contextLines.length * 4) + 3;

  // 3. Fatos e Orientações Transmitidas
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('3. SITUAÇÕES OBSERVADAS E ORIENTAÇÕES TRANSMITIDAS', marginX, currentY);
  currentY += 4.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Situações / Fatos Observados:', marginX, currentY);
  currentY += 3.5;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  const factsLines = doc.splitTextToSize(alignment.observedFactsOrSituations || 'Sem ocorrências adicionais registradas.', contentWidth);
  doc.text(factsLines, marginX, currentY);
  currentY += (factsLines.length * 4) + 2;

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('Diretrizes e Orientações Estabelecidas:', marginX, currentY);
  currentY += 3.5;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  const orientationLines = doc.splitTextToSize(alignment.transmittedOrientations || 'Orientações orais transmitidas em conformidade com os POPs institucionais.', contentWidth);
  doc.text(orientationLines, marginX, currentY);
  currentY += (orientationLines.length * 4) + 4;

  // 4. Compromissos e Acordos Firmados
  // Verifica se precisa quebrar de página antes da tabela de compromissos
  if (currentY > 210) {
    drawInstitutionalFooter(doc, alignment.alignmentNumber);
    doc.addPage();
    drawInstitutionalHeader(doc, alignment.alignmentNumber, 2);
    currentY = 32;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('4. PLANO DE COMPROMISSOS, AÇÕES E PRAZOS ACORDADOS', marginX, currentY);
  currentY += 4;

  // Cabeçalho da tabela de compromissos
  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, currentY, contentWidth, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text('COMPROMISSO / AÇÃO', marginX + 2, currentY + 4.2);
  doc.text('RESPONSÁVEL', marginX + 90, currentY + 4.2);
  doc.text('PRAZO', marginX + 130, currentY + 4.2);
  doc.text('CRITÉRIO DE ÊXITO', marginX + 155, currentY + 4.2);
  currentY += 6;

  const allCommitments = [
    ...alignment.generalCommitments.map(c => ({ ...c, scopeLabel: 'Coletivo' })),
    ...alignment.individualCommitments.map(ic => ({ ...ic.commitment, scopeLabel: ic.participantName }))
  ];

  if (allCommitments.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('Nenhum compromisso pendente registrado neste alinhamento.', marginX + 2, currentY + 4);
    currentY += 6;
  } else {
    allCommitments.forEach((commit, idx) => {
      // checa se cabe no espaço restante
      if (currentY > 260) {
        drawInstitutionalFooter(doc, alignment.alignmentNumber);
        doc.addPage();
        drawInstitutionalHeader(doc, alignment.alignmentNumber, doc.getNumberOfPages());
        currentY = 32;
      }

      const isEven = idx % 2 === 0;
      doc.setFillColor(isEven ? 255 : 248, isEven ? 255 : 250, isEven ? 255 : 252);
      doc.rect(marginX, currentY, contentWidth, 8, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(15, 23, 42);
      const descLine = commit.description.length > 55 ? commit.description.substring(0, 52) + '...' : commit.description;
      doc.text(descLine, marginX + 2, currentY + 3.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`[${commit.scopeLabel}]`, marginX + 2, currentY + 6.8);

      doc.setTextColor(15, 23, 42);
      doc.text(commit.responsibleName, marginX + 90, currentY + 5);
      doc.text(commit.deadline, marginX + 130, currentY + 5);

      const critLine = commit.successCriteria.length > 20 ? commit.successCriteria.substring(0, 18) + '...' : commit.successCriteria;
      doc.text(critLine, marginX + 155, currentY + 5);

      currentY += 8;
    });
  }

  currentY += 4;

  // 5. Manifestações Individuais (se houver)
  const participantsWithStatements = alignment.participants.filter(p => p.individualStatement && p.individualStatement.trim() !== '');
  if (participantsWithStatements.length > 0) {
    if (currentY > 230) {
      drawInstitutionalFooter(doc, alignment.alignmentNumber);
      doc.addPage();
      drawInstitutionalHeader(doc, alignment.alignmentNumber, doc.getNumberOfPages());
      currentY = 32;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(19, 79, 159);
    doc.text('5. MANIFESTAÇÕES INDIVIDUAIS DOS PARTICIPANTES', marginX, currentY);
    currentY += 4;

    participantsWithStatements.forEach(p => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Manifestação de ${p.name} (${p.role}):`, marginX, currentY);
      currentY += 3.5;

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(30, 41, 59);
      const stmtLines = doc.splitTextToSize(`"${p.individualStatement}"`, contentWidth - 4);
      doc.text(stmtLines, marginX + 2, currentY);
      currentY += (stmtLines.length * 3.8) + 2;
    });
    currentY += 2;
  }

  // 6. Termo de Ciência e Relação de Assinaturas Manuscritas
  const neededHeaderAndManagerHeight = 52;
  if (currentY + neededHeaderAndManagerHeight > pageHeight - 20) {
    doc.addPage();
    drawInstitutionalHeader(doc, alignment.alignmentNumber, doc.getNumberOfPages());
    currentY = 32;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('6. TERMO DE CIÊNCIA E ASSINATURAS MANUSCRITAS', marginX, currentY);
  currentY += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const termDisclaimer = 'Declaramos para todos os fins institucionais que participamos da reunião de alinhamento operacional do Hospital HEAL, tomamos ciência integral do seu teor, diretrizes transmitidas e assumimos os compromissos nos termos e prazos pactuados. A via física original com assinaturas manuscritas é arquivada no Livro de Tomos da DTI.';
  const discLines = doc.splitTextToSize(termDisclaimer, contentWidth);
  doc.text(discLines, marginX, currentY);
  currentY += (discLines.length * 3.8) + 6;

  // Bloco de Assinatura do Gestor / Condutor (não é auto-assinado digitalmente)
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, currentY, contentWidth, 24, 1.5, 1.5, 'FD');

  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.4);
  doc.line(marginX + 15, currentY + 13, marginX + 115, currentY + 13);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(alignment.managerName, marginX + 65, currentY + 17, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`${alignment.managerRole} — Gestor / Condutor da Reunião`, marginX + 65, currentY + 20.5, { align: 'center' });

  // Data / Status do Gestor
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('Data: _____/_____/_________', marginX + 130, currentY + 13);
  if (alignment.managerSignatureStatus === 'ASSINATURA_FISICA_COLETADA' || alignment.managerSignatureStatus === 'ASSINADO_FISICO') {
    doc.setTextColor(16, 149, 73);
    doc.setFont('helvetica', 'bold');
    doc.text(`[ X ] Assinatura física manuscrita coletada`, marginX + 130, currentY + 18);
  } else {
    doc.setTextColor(100, 116, 139);
    doc.text(`[   ] Assinatura física manuscrita`, marginX + 130, currentY + 18);
  }

  currentY += 28;

  // Relação de Participantes com Paginação Progressiva (1, 2, 5, 10, 20+ participantes)
  const colWidth = 86;
  const colGap = 10;
  const participantsList = alignment.participants;

  if (participantsList.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(19, 79, 159);
    doc.text(`ASSINATURAS DOS PARTICIPANTES (${participantsList.length} Integrantes)`, marginX, currentY);
    currentY += 5;

    for (let i = 0; i < participantsList.length; i += 2) {
      // Checa se cabe o próximo par de participantes (altura necessária ~25mm)
      if (currentY + 26 > pageHeight - 20) {
        doc.addPage();
        currentY = 32;
        drawInstitutionalHeader(doc, alignment.alignmentNumber, doc.getNumberOfPages());
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(19, 79, 159);
        doc.text('ASSINATURAS DOS PARTICIPANTES (CONTINUAÇÃO)', marginX, currentY);
        currentY += 5;
      }

      // Primeiro participante da linha
      const p1 = participantsList[i];
      const p1X = marginX;
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.35);
      doc.line(p1X, currentY + 10, p1X + colWidth, currentY + 10);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      const p1Name = p1.name.length > 32 ? p1.name.substring(0, 30) + '...' : p1.name;
      doc.text(p1Name, p1X + (colWidth / 2), currentY + 13.5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      const p1Role = `${p1.role} (${p1.department})`;
      const p1RoleTrimmed = p1Role.length > 38 ? p1Role.substring(0, 36) + '...' : p1Role;
      doc.text(p1RoleTrimmed, p1X + (colWidth / 2), currentY + 16.5, { align: 'center' });

      if (p1.signatureStatus === 'ASSINATURA_FISICA_COLETADA' || p1.signatureStatus === 'ASSINADO_FISICO') {
        doc.setTextColor(16, 149, 73);
        doc.setFont('helvetica', 'bold');
        doc.text(`[ X ] Assinatura física coletada em ${p1.signatureDate || 'livro tomo'}`, p1X + (colWidth / 2), currentY + 20, { align: 'center' });
      } else if (p1.signatureStatus === 'RECUSOU_ASSINATURA') {
        doc.setTextColor(220, 38, 38);
        doc.setFont('helvetica', 'bold');
        doc.text(`[ ! ] Recusou assinatura manuscrita`, p1X + (colWidth / 2), currentY + 20, { align: 'center' });
      } else {
        doc.setTextColor(148, 163, 184);
        doc.text(`[   ] Assinatura manuscrita a coletar em folha`, p1X + (colWidth / 2), currentY + 20, { align: 'center' });
      }

      // Segundo participante da linha (se houver)
      if (i + 1 < participantsList.length) {
        const p2 = participantsList[i + 1];
        const p2X = marginX + colWidth + colGap;

        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.35);
        doc.line(p2X, currentY + 10, p2X + colWidth, currentY + 10);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(15, 23, 42);
        const p2Name = p2.name.length > 32 ? p2.name.substring(0, 30) + '...' : p2.name;
        doc.text(p2Name, p2X + (colWidth / 2), currentY + 13.5, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        const p2Role = `${p2.role} (${p2.department})`;
        const p2RoleTrimmed = p2Role.length > 38 ? p2Role.substring(0, 36) + '...' : p2Role;
        doc.text(p2RoleTrimmed, p2X + (colWidth / 2), currentY + 16.5, { align: 'center' });

        if (p2.signatureStatus === 'ASSINATURA_FISICA_COLETADA' || p2.signatureStatus === 'ASSINADO_FISICO') {
          doc.setTextColor(16, 149, 73);
          doc.setFont('helvetica', 'bold');
          doc.text(`[ X ] Assinatura física coletada em ${p2.signatureDate || 'livro tomo'}`, p2X + (colWidth / 2), currentY + 20, { align: 'center' });
        } else if (p2.signatureStatus === 'RECUSOU_ASSINATURA') {
          doc.setTextColor(220, 38, 38);
          doc.setFont('helvetica', 'bold');
          doc.text(`[ ! ] Recusou assinatura manuscrita`, p2X + (colWidth / 2), currentY + 20, { align: 'center' });
        } else {
          doc.setTextColor(148, 163, 184);
          doc.text(`[   ] Assinatura manuscrita a coletar em folha`, p2X + (colWidth / 2), currentY + 20, { align: 'center' });
        }
      }

      currentY += 23;
    }
  }

  // Desenha rodapés e cabeçalhos em todas as páginas criadas com contagem real
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawInstitutionalHeader(doc, alignment.alignmentNumber, i, totalPages);
    drawInstitutionalFooter(doc, alignment.alignmentNumber, i, totalPages);
  }

  if (download) {
    doc.save(`${alignment.alignmentNumber}_${alignment.subject.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
  }

  return doc;
}

/**
 * Gera PDF de Feedback Gerencial Individual (TPL-03)
 */
export function generateFeedbackPDF(feedback: ManagerialFeedback, download: boolean = true): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = 182;
  let currentY = 32;

  // Header
  drawInstitutionalHeader(doc, feedback.feedbackNumber, 1);

  // Título
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('TERMO DE FEEDBACK E DESENVOLVIMENTO INDIVIDUAL', pageWidth / 2, currentY, { align: 'center' });
  currentY += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Colaborador: ${feedback.collaboratorName} | Período Avaliado: ${feedback.periodEvaluated}`, pageWidth / 2, currentY, { align: 'center' });
  currentY += 7;

  // Box de Metadados
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, currentY, contentWidth, 18, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('COLABORADOR:', marginX + 3, currentY + 5);
  doc.text('CARGO / LOTAÇÃO:', marginX + 70, currentY + 5);
  doc.text('DATA DO FEEDBACK:', marginX + 130, currentY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(feedback.collaboratorName, marginX + 3, currentY + 10);
  doc.text(`${feedback.collaboratorRole} — ${feedback.collaboratorDepartment}`, marginX + 70, currentY + 10);
  doc.text(feedback.feedbackDate, marginX + 130, currentY + 10);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('GESTOR CONDUTOR:', marginX + 3, currentY + 15);
  doc.text('TIPO DE FEEDBACK:', marginX + 70, currentY + 15);
  doc.text('STATUS:', marginX + 130, currentY + 15);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(19, 79, 159);
  doc.text(feedback.managerName, marginX + 33, currentY + 15);
  doc.text(feedback.feedbackType, marginX + 100, currentY + 15);
  doc.text(feedback.status, marginX + 145, currentY + 15);

  currentY += 23;

  // 1. Pontos Fortes e Destaques
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('1. PONTOS FORTES E RECONHECIMENTO OPERACIONAL', marginX, currentY);
  currentY += 4.5;

  feedback.strengths.forEach(str => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(16, 149, 73);
    doc.text(`• ${str.title}`, marginX + 2, currentY);
    currentY += 3.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    const descLines = doc.splitTextToSize(str.description, contentWidth - 6);
    doc.text(descLines, marginX + 5, currentY);
    currentY += (descLines.length * 3.8) + 2;
  });

  currentY += 3;

  // 2. Pontos de Desenvolvimento e Oportunidades
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('2. OPORTUNIDADES DE DESENVOLVIMENTO E PONTOS DE ATENÇÃO', marginX, currentY);
  currentY += 4.5;

  feedback.developmentPoints.forEach(dp => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(180, 83, 9);
    doc.text(`• ${dp.title}`, marginX + 2, currentY);
    currentY += 3.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    const descLines = doc.splitTextToSize(dp.description, contentWidth - 6);
    doc.text(descLines, marginX + 5, currentY);
    currentY += (descLines.length * 3.8);

    if (dp.operationalImpact) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(`Impacto Operacional: ${dp.operationalImpact}`, marginX + 5, currentY + 3);
      currentY += 4;
    }
    currentY += 2;
  });

  currentY += 3;

  // 3. Avaliação Gerencial Sintética
  if (currentY > 210) {
    drawInstitutionalFooter(doc, feedback.feedbackNumber);
    doc.addPage();
    drawInstitutionalHeader(doc, feedback.feedbackNumber, 2);
    currentY = 32;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('3. CRITÉRIOS DE AVALIAÇÃO GERENCIAL', marginX, currentY);
  currentY += 4;

  const criteria = [
    { label: 'Colaboração & Espírito de Equipe', value: feedback.managerialEvaluation.collaboration || 'Excelente' },
    { label: 'Comunicação com Usuários & Pares', value: feedback.managerialEvaluation.communication || 'Em evolução' },
    { label: 'Organização & Qualidade Documental', value: feedback.managerialEvaluation.organization || 'Dentro do esperado' },
    { label: 'Postura Profissional & Assiduidade', value: feedback.managerialEvaluation.posture || 'Exemplar' },
    { label: 'Autonomia & Resolução de Problemas', value: feedback.managerialEvaluation.autonomy || 'Adequada' }
  ];

  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, currentY, contentWidth, 5.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text('DIMENSÃO AVALIADA', marginX + 3, currentY + 3.8);
  doc.text('AVALIAÇÃO DO GESTOR', marginX + 110, currentY + 3.8);
  currentY += 5.5;

  criteria.forEach((crit, idx) => {
    doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
    doc.rect(marginX, currentY, contentWidth, 5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text(crit.label, marginX + 3, currentY + 3.5);
    doc.text(crit.value, marginX + 110, currentY + 3.5);
    currentY += 5;
  });

  currentY += 5;

  // 4. Metas de Desenvolvimento Pactuadas
  if (currentY > 215) {
    drawInstitutionalFooter(doc, feedback.feedbackNumber);
    doc.addPage();
    drawInstitutionalHeader(doc, feedback.feedbackNumber, doc.getNumberOfPages());
    currentY = 32;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('4. METAS INDIVIDUAIS DE DESENVOLVIMENTO', marginX, currentY);
  currentY += 4;

  feedback.developmentGoals.forEach((goal, idx) => {
    if (currentY > 245) {
      drawInstitutionalFooter(doc, feedback.feedbackNumber);
      doc.addPage();
      drawInstitutionalHeader(doc, feedback.feedbackNumber, doc.getNumberOfPages());
      currentY = 32;
    }

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginX, currentY, contentWidth, 14, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(19, 79, 159);
    doc.text(`Meta ${idx + 1}: ${goal.objective}`, marginX + 3, currentY + 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`Alvo: ${goal.target} | Prazo: ${goal.deadline} | Status: ${goal.status}`, marginX + 3, currentY + 8);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`Evidência Esperada: ${goal.expectedEvidences}`, marginX + 3, currentY + 12);

    currentY += 16;
  });

  currentY += 3;

  // 5. Manifestação do Colaborador
  if (feedback.collaboratorStatement) {
    if (currentY > 230) {
      drawInstitutionalFooter(doc, feedback.feedbackNumber);
      doc.addPage();
      drawInstitutionalHeader(doc, feedback.feedbackNumber, doc.getNumberOfPages());
      currentY = 32;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(19, 79, 159);
    doc.text('5. MANIFESTAÇÃO DO COLABORADOR', marginX, currentY);
    currentY += 4;

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    const stmtLines = doc.splitTextToSize(`"${feedback.collaboratorStatement}"`, contentWidth);
    doc.text(stmtLines, marginX, currentY);
    currentY += (stmtLines.length * 3.8) + 4;
  }

  // 6. Bloco de Assinaturas
  if (currentY + 45 > pageHeight - 20) {
    drawInstitutionalFooter(doc, feedback.feedbackNumber);
    doc.addPage();
    drawInstitutionalHeader(doc, feedback.feedbackNumber, doc.getNumberOfPages());
    currentY = 32;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(19, 79, 159);
  doc.text('6. TERMO DE CIÊNCIA E ASSINATURAS', marginX, currentY);
  currentY += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const termDisclaimer = 'O colaborador declara ter participado da reunião de feedback, recebido as orientações de desenvolvimento e acordado o plano de metas acima descrito.';
  doc.text(termDisclaimer, marginX, currentY);
  currentY += 12;

  // Assinatura Gestor e Colaborador lado a lado
  const colWidth = 85;
  const colGap = 12;

  // Gestor
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.4);
  doc.line(marginX, currentY + 10, marginX + colWidth, currentY + 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(feedback.managerName, marginX + (colWidth / 2), currentY + 14, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`${feedback.managerRole} — Gestor Imediato`, marginX + (colWidth / 2), currentY + 17.5, { align: 'center' });

  // Colaborador
  const col2X = marginX + colWidth + colGap;
  doc.line(col2X, currentY + 10, col2X + colWidth, currentY + 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(feedback.collaboratorName, col2X + (colWidth / 2), currentY + 14, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`${feedback.collaboratorRole} — Colaborador`, col2X + (colWidth / 2), currentY + 17.5, { align: 'center' });

  if (feedback.collaboratorSignedScience) {
    doc.setTextColor(16, 149, 73);
    doc.setFontSize(6.5);
    doc.text(`[Ciência confirmada em ${feedback.collaboratorSignedScienceAt || 'Data do Feedback'}]`, col2X + (colWidth / 2), currentY + 9, { align: 'center' });
  }

  // Desenha rodapés em todas as páginas criadas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawInstitutionalHeader(doc, feedback.feedbackNumber, i, totalPages);
    drawInstitutionalFooter(doc, feedback.feedbackNumber, i, totalPages);
  }

  if (download) {
    doc.save(`${feedback.feedbackNumber}_Feedback_${feedback.collaboratorName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
  }

  return doc;
}

/**
 * Gera PDF estruturado da Reunião de Alinhamento Semanal (TPL-02)
 */
export function generateWeeklyAlignmentPDF(
  session: WeeklyPortfolioSession,
  results?: WeeklyPreviousResultsSummary,
  download: boolean = true
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = 182;
  const docCode = `ALN-SEM-${session.weekLabel.replace(/[^0-9A-Za-z]/g, '-')}`;
  let currentY = 32;

  const ensureSpace = (needed: number) => {
    if (currentY + needed > pageHeight - 20) {
      doc.addPage();
      drawInstitutionalHeader(doc, docCode, doc.getNumberOfPages());
      currentY = 32;
    }
  };

  drawInstitutionalHeader(doc, docCode, 1);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(`ATA DE ALINHAMENTO SEMANAL — ${session.weekLabel.toUpperCase()}`, pageWidth / 2, currentY, { align: 'center' });
  currentY += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Semana Anterior: ${session.previousWeekPeriod} | Semana Corrente: ${session.currentWeekPeriod}`,
    pageWidth / 2,
    currentY,
    { align: 'center' }
  );
  currentY += 7;

  // Box metadados
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, currentY, contentWidth, 16, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`DATA/HORA: ${session.meetingDate} ${session.meetingTime}`, marginX + 3, currentY + 5);
  doc.text(`GESTOR: ${session.managerName}`, marginX + 75, currentY + 5);
  doc.text(`STATUS: ${session.status}`, marginX + 145, currentY + 5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  const partLine = doc.splitTextToSize(`Participantes: ${session.participants.join(', ') || 'Não informados'}`, contentWidth - 6);
  doc.text(partLine[0], marginX + 3, currentY + 11.5);
  currentY += 21;

  if (results) {
    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(19, 79, 159);
    doc.text('1. RESULTADOS DA SEMANA ANTERIOR', marginX, currentY);
    currentY += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `Abertos: ${results.openedCount} · Solucionados: ${results.solvedCount} · Fechados: ${results.closedCount} · Em aberto: ${results.openAtEndCount} · Pendentes: ${results.pendingCount} · >24h sem atualização: ${results.stalled24hCount} · Sem técnico: ${results.unassignedCount} · Reabertos: ${results.reopenedCount}`,
      marginX,
      currentY
    );
    currentY += 7;
  }

  // Referências Técnicas
  ensureSpace(30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(19, 79, 159);
  doc.text('2. SITUAÇÃO DAS ÁREAS E REFERÊNCIAS TÉCNICAS', marginX, currentY);
  currentY += 4.5;

  session.technicalReferences.forEach(ref => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(`${ref.areaLabel} — Referência: ${ref.referenceName || 'Não definida'}`, marginX, currentY);
    currentY += 3.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(
      `Entregas: ${ref.deliveries || '—'} | Pendências: ${ref.pendings || '—'} | Impedimentos: ${ref.impediments || '—'} | Prioridades: ${ref.priorities || '—'}`,
      contentWidth - 4
    );
    doc.text(lines, marginX + 2, currentY);
    currentY += lines.length * 3.6 + 2.5;
  });

  // Metas
  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(19, 79, 159);
  doc.text('3. METAS DA SEMANA', marginX, currentY);
  currentY += 4.5;

  if (session.goals.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Nenhuma meta registrada para a semana.', marginX, currentY);
    currentY += 5;
  } else {
    session.goals.forEach((g, idx) => {
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(`${idx + 1}. ${g.description}`, marginX, currentY);
      currentY += 3.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Indicador: ${g.indicator} | Alvo: ${g.expectedValue} | Resp.: ${g.responsible} | Prazo: ${g.deadline}`, marginX + 2, currentY);
      currentY += 4.5;
    });
  }

  // Carteira de Prioridades (máx 5)
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(19, 79, 159);
  doc.text('4. PRIORIDADES DA SEMANA (CARTEIRA COMPARTILHADA)', marginX, currentY);
  currentY += 4.5;

  const activeItems = session.portfolioItems.filter(p => p.statusInPortfolio === 'ATIVA');
  if (activeItems.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Nenhum chamado selecionado na carteira ativa de prioridades.', marginX, currentY);
    currentY += 5;
  } else {
    activeItems.forEach((p, idx) => {
      ensureSpace(11);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(`${idx + 1}. #${p.ticketId} — ${p.title.slice(0, 82)}`, marginX, currentY);
      currentY += 3.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(71, 85, 105);
      doc.text(`Área: ${p.area} | Técnico: ${p.technicianName || 'Sem técnico'} | Status futuro: ${p.targetGlpiStatus}`, marginX + 2, currentY);
      currentY += 4.5;
    });
  }

  // Acordos
  ensureSpace(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(19, 79, 159);
  doc.text('5. ACORDOS E RESPONSABILIDADES', marginX, currentY);
  currentY += 4.5;

  if (session.agreements.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Nenhum acordo registrado.', marginX, currentY);
    currentY += 5;
  } else {
    session.agreements.forEach(ag => {
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`[${ag.category}] ${ag.description}`, marginX, currentY);
      currentY += 3.5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(`Resp.: ${ag.responsible} | Prazo: ${ag.deadline} | Status: ${ag.status} | Critério: ${ag.completionCriterion}`, marginX + 2, currentY);
      currentY += 4.5;
    });
  }

  if (session.syncPending) {
    ensureSpace(12);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(180, 83, 9);
    doc.text('Aviso: Registro gerado em Modo Demonstração Local — Sincronização pendente com backend FastAPI/GLPI.', marginX, currentY + 2);
  }

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawInstitutionalHeader(doc, docCode, i, totalPages);
    drawInstitutionalFooter(doc, docCode, i, totalPages);
  }

  if (download) {
    doc.save(`${docCode}_${session.meetingDate.replace(/\//g, '-')}.pdf`);
  }

  return doc;
}

/**
 * Gera PDF estruturado da Daily Operacional (TPL-01)
 */
export function generateDailyMeetingPDF(
  daily: DailySession,
  weeklySession?: WeeklyPortfolioSession | null,
  download: boolean = true
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = 182;
  const docCode = `DAILY-${daily.date.replace(/\//g, '-')}`;
  let currentY = 32;

  const ensureSpace = (needed: number) => {
    if (currentY + needed > pageHeight - 20) {
      doc.addPage();
      drawInstitutionalHeader(doc, docCode, doc.getNumberOfPages());
      currentY = 32;
    }
  };

  drawInstitutionalHeader(doc, docCode, 1);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(`DAILY OPERACIONAL DE TI — ${daily.date}`, pageWidth / 2, currentY, { align: 'center' });
  currentY += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Semana Vinculada: ${weeklySession?.weekLabel || daily.weekLabel || 'Sem vínculo semanal'} | Horário Alvo: ${daily.desiredTime} (Real: ${daily.actualTime})`,
    pageWidth / 2,
    currentY,
    { align: 'center' }
  );
  currentY += 7;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, currentY, contentWidth, 14, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`GESTOR: ${daily.managerName}`, marginX + 3, currentY + 5);
  doc.text(`STATUS: ${daily.status}`, marginX + 145, currentY + 5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  doc.text(`Participantes: ${daily.participants.join(', ') || 'Não informados'}`, marginX + 3, currentY + 10.5);
  currentY += 19;

  // Carteira Semanal
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(19, 79, 159);
  doc.text('1. CARTEIRA DE PRIORIDADES DA SEMANA', marginX, currentY);
  currentY += 4.5;

  const activeItems = (weeklySession?.portfolioItems || []).filter(p => p.statusInPortfolio === 'ATIVA');
  const completedItems = (weeklySession?.portfolioItems || []).filter(p => p.statusInPortfolio === 'CONCLUIDA');

  activeItems.forEach((p, idx) => {
    ensureSpace(9);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);
    doc.text(`${idx + 1}. #${p.ticketId} — ${p.title.slice(0, 82)}`, marginX, currentY);
    currentY += 3.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(`Status: ${p.currentGlpiStatus} | Técnico: ${p.technicianName || 'Sem técnico'} | Área: ${p.area}`, marginX + 2, currentY);
    currentY += 4;
  });

  if (completedItems.length > 0) {
    ensureSpace(10);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(16, 149, 73);
    doc.text(`Concluídos na semana (${completedItems.length}): ${completedItems.map(c => `#${c.ticketId}`).join(', ')}`, marginX, currentY);
    currentY += 5;
  }

  // Prioridades do Dia
  ensureSpace(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(19, 79, 159);
  doc.text('2. PRIORIDADES E AÇÕES DO DIA (MÁX. 3)', marginX, currentY);
  currentY += 4.5;

  daily.prioritiesOfDay.forEach((act, idx) => {
    ensureSpace(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);
    doc.text(`${idx + 1}. ${act.description}`, marginX, currentY);
    currentY += 3.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(`Resp.: ${act.responsible} | Prazo: ${act.deadline} | Status: ${act.status}`, marginX + 2, currentY);
    currentY += 4.2;
  });

  // Impedimentos
  ensureSpace(18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(19, 79, 159);
  doc.text('3. IMPEDIMENTOS CLASSIFICADOS', marginX, currentY);
  currentY += 4.5;

  if (daily.impediments.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Nenhum impedimento ativo registrado.', marginX, currentY);
    currentY += 5;
  } else {
    daily.impediments.forEach(imp => {
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`[${imp.classification}] ${imp.title}`, marginX, currentY);
      currentY += 3.5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(`Resp.: ${imp.owner} | Próximo passo: ${imp.nextStep}`, marginX + 2, currentY);
      currentY += 4.2;
    });
  }

  // Desafio do Dia (se ativo)
  if (daily.challenge?.isActive) {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(19, 79, 159);
    doc.text('4. DESAFIO DO DIA', marginX, currentY);
    currentY += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`${daily.challenge.title} — Etapa: ${daily.challenge.currentStage} (${daily.challenge.status})`, marginX, currentY);
    currentY += 5;
  }

  if (daily.syncPending) {
    ensureSpace(10);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(180, 83, 9);
    doc.text('Aviso: Registro gerado em Modo Demonstração Local — Sincronização pendente com backend FastAPI/GLPI.', marginX, currentY + 2);
  }

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawInstitutionalHeader(doc, docCode, i, totalPages);
    drawInstitutionalFooter(doc, docCode, i, totalPages);
  }

  if (download) {
    doc.save(`${docCode}_Daily_Operacional_HEAL.pdf`);
  }

  return doc;
}

