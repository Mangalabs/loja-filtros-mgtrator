const CONTACT_EMAIL = "comercial@mgtratorpecas.com.br";
const LAST_UPDATED = "2 de dezembro de 2026";

type LegalSection = {
  title: string;
  paragraphs?: string[];
  items?: string[];
};

export function showPrivacyPolicy() {
  return legalPage({
    title: "Política de Privacidade",
    description:
      "Como a MG Trator Peças trata dados pessoais em seus sistemas e canais de atendimento.",
    sections: [
      {
        title: "1. Responsável pelo tratamento",
        paragraphs: [
          "A MG Comércio & Importação Ltda., nome fantasia MG Trator Peças, CNPJ 45.341.343/0001-58, é responsável pelo tratamento descrito nesta política, observadas as responsabilidades da unidade com a qual o titular mantém relacionamento.",
          `Dúvidas e solicitações sobre privacidade podem ser enviadas para ${CONTACT_EMAIL}.`,
        ],
      },
      {
        title: "2. Dados tratados",
        items: [
          "Dados cadastrais e de contato de clientes, fornecedores, representantes e usuários autorizados.",
          "Informações necessárias à preparação de orçamentos, vendas, documentos fiscais, pagamentos e atendimento comercial.",
          "Mensagens, anexos e metadados das conversas realizadas nos números comerciais conectados ao WhatsApp Business da empresa.",
          "Registros técnicos de acesso, segurança, auditoria e utilização do sistema.",
        ],
      },
      {
        title: "3. Finalidades",
        items: [
          "Atender clientes e manter a continuidade das conversas comerciais.",
          "Executar operações solicitadas, cumprir contratos e atender obrigações fiscais e legais.",
          "Controlar o acesso de colaboradores e proteger clientes, usuários e sistemas contra uso indevido.",
          "Manter histórico operacional, auditoria, suporte e melhoria dos processos internos.",
        ],
      },
      {
        title: "4. Compartilhamento",
        paragraphs: [
          "Os dados podem ser tratados por fornecedores indispensáveis à operação, como infraestrutura de hospedagem e os serviços da Meta e do WhatsApp, sempre de acordo com a finalidade do serviço. Também poderão ser fornecidos a autoridades quando houver obrigação legal ou ordem válida.",
          "A MG Trator Peças não comercializa dados pessoais.",
        ],
      },
      {
        title: "5. Conservação e segurança",
        paragraphs: [
          "Os dados são mantidos pelo tempo necessário ao atendimento, à execução das operações, à proteção de direitos e ao cumprimento de obrigações legais. A empresa adota controles de acesso e medidas técnicas e administrativas compatíveis com a natureza das informações tratadas.",
        ],
      },
      {
        title: "6. Direitos do titular",
        paragraphs: [
          "O titular pode solicitar confirmação do tratamento, acesso, correção, informação sobre compartilhamento, oposição ou exclusão quando aplicável. A identidade do solicitante poderá ser confirmada antes do atendimento para evitar exposição indevida de dados.",
        ],
      },
      {
        title: "7. Atualizações",
        paragraphs: [
          "Esta política poderá ser atualizada para refletir mudanças legais, operacionais ou nos serviços utilizados. A versão vigente ficará disponível nesta página.",
        ],
      },
    ],
  });
}

export function showTermsOfService() {
  return legalPage({
    title: "Termos de Serviço",
    description:
      "Condições aplicáveis ao uso dos sistemas e canais digitais da MG Trator Peças.",
    sections: [
      {
        title: "1. Finalidade do sistema",
        paragraphs: [
          "O sistema da MG Trator Peças apoia atividades internas de cadastro, estoque, vendas, atendimento, finanças, relatórios e emissão de documentos. O acesso administrativo é restrito a pessoas autorizadas pela empresa.",
        ],
      },
      {
        title: "2. Uso autorizado",
        items: [
          "Utilizar credenciais individuais e protegê-las contra acesso de terceiros.",
          "Acessar dados e conversas somente quando necessário às atividades profissionais autorizadas.",
          "Registrar informações verdadeiras e respeitar os procedimentos comerciais, fiscais e de segurança da empresa.",
          "Não copiar, divulgar, alterar ou excluir informações sem autorização e finalidade legítima.",
        ],
      },
      {
        title: "3. Atendimento pelo WhatsApp",
        paragraphs: [
          "As conversas realizadas pelos números comerciais podem ser visualizadas e tratadas por colaboradores autorizados da MG Trator Peças para continuidade do atendimento. O acesso é controlado conforme as responsabilidades atribuídas a cada usuário.",
        ],
      },
      {
        title: "4. Disponibilidade e terceiros",
        paragraphs: [
          "Algumas funcionalidades dependem de serviços externos, incluindo Meta, WhatsApp, provedores fiscais e infraestrutura de internet. Indisponibilidades desses serviços podem afetar temporariamente parte do sistema.",
        ],
      },
      {
        title: "5. Suspensão de acesso",
        paragraphs: [
          "A empresa poderá restringir ou encerrar acessos em caso de desligamento, risco de segurança, uso indevido, descumprimento destes termos ou necessidade operacional.",
        ],
      },
      {
        title: "6. Contato",
        paragraphs: [
          `Dúvidas sobre estes termos podem ser encaminhadas para ${CONTACT_EMAIL}.`,
        ],
      },
    ],
  });
}

export function showDataDeletionInstructions() {
  return legalPage({
    title: "Exclusão de Dados do Usuário",
    description:
      "Instruções para solicitar a exclusão de dados pessoais tratados pela MG Trator Peças.",
    sections: [
      {
        title: "Como solicitar",
        paragraphs: [
          `Envie um e-mail para ${CONTACT_EMAIL} com o assunto “Solicitação de exclusão de dados”.`,
        ],
        items: [
          "Informe seu nome e o telefone ou e-mail utilizado no contato com a empresa.",
          "Descreva sua relação com a MG Trator Peças e quais dados deseja excluir.",
          "Não envie senhas, códigos de autenticação ou documentos além do que for solicitado para confirmar sua identidade.",
        ],
      },
      {
        title: "Confirmação e atendimento",
        paragraphs: [
          "A empresa confirmará a identidade e o alcance do pedido antes de excluir informações. Quando a exclusão for aplicável, os dados serão removidos ou anonimizados dos sistemas ativos e seguirão o ciclo seguro de eliminação das cópias de segurança.",
        ],
      },
      {
        title: "Exceções legais",
        paragraphs: [
          "Determinados registros poderão ser conservados pelo período exigido por obrigações fiscais, contábeis, trabalhistas, regulatórias, prevenção a fraudes ou exercício de direitos. Nesses casos, os dados permanecerão restritos às finalidades que justificam sua conservação.",
        ],
      },
      {
        title: "Dados recebidos pela Meta",
        paragraphs: [
          "O pedido também pode abranger dados recebidos por meio da integração da empresa com WhatsApp e Meta. A exclusão realizada pela MG Trator Peças não substitui solicitações que o titular deseje apresentar diretamente à Meta sobre os serviços mantidos por ela.",
        ],
      },
    ],
  });
}

function legalPage(input: {
  title: string;
  description: string;
  sections: LegalSection[];
}) {
  const sections = input.sections
    .map(
      (section) => `<section>
        <h2>${section.title}</h2>
        ${(section.paragraphs ?? []).map((paragraph) => `<p>${paragraph}</p>`).join("\n")}
        ${section.items ? `<ul>${section.items.map((item) => `<li>${item}</li>`).join("\n")}</ul>` : ""}
      </section>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="${input.description}" />
    <title>${input.title} | MG Trator Peças</title>
    <style>
      :root { color: #2c281e; background: #f7f7f4; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      * { box-sizing: border-box; }
      body { margin: 0; line-height: 1.65; }
      header { background: #203466; color: #fff; padding: 1.5rem; }
      header div, main { width: min(100% - 2rem, 56rem); margin: 0 auto; }
      header strong { font-size: 1.25rem; }
      main { background: #fff; border-radius: .75rem; margin-block: 2rem; padding: clamp(1.5rem, 4vw, 2.5rem); }
      h1 { font-size: clamp(2rem, 6vw, 3rem); line-height: 1.1; margin: 0; }
      h2 { font-size: 1.25rem; line-height: 1.3; margin: 0; }
      p, ul { margin: .75rem 0 0; }
      section + section { margin-top: 1.75rem; }
      .description, .updated { color: #5f665f; }
      nav { border-top: 1px solid #dfe5e1; display: flex; flex-wrap: wrap; gap: .75rem 1.25rem; margin-top: 2rem; padding-top: 1.25rem; }
      a { color: #203466; }
    </style>
  </head>
  <body>
    <header><div><strong>MG Trator Peças</strong></div></header>
    <main>
      <h1>${input.title}</h1>
      <p class="description">${input.description}</p>
      <p class="updated">Última atualização: ${LAST_UPDATED}</p>
      ${sections}
      <nav aria-label="Documentos legais">
        <a href="/privacy-policy">Política de Privacidade</a>
        <a href="/terms-of-service">Termos de Serviço</a>
        <a href="/data-deletion">Exclusão de Dados</a>
      </nav>
    </main>
  </body>
</html>`;
}
