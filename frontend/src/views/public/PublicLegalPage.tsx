import { useEffect } from 'react'
import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Divider from '@mui/material/Divider'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import logo from '../../assets/logo_mgtratorpecas_png_branco.png'

type LegalDocumentKey = 'privacy' | 'terms' | 'data-deletion'

type LegalSection = {
  heading: string
  paragraphs?: string[]
  items?: string[]
}

type LegalDocument = {
  title: string
  description: string
  sections: LegalSection[]
}

const LAST_UPDATED = '2 de dezembro de 2026'
const CONTACT_EMAIL = 'comercial@mgtratorpecas.com.br'

const LEGAL_DOCUMENTS: Record<LegalDocumentKey, LegalDocument> = {
  privacy: {
    title: 'Política de Privacidade',
    description:
      'Como a MG Trator Peças trata dados pessoais em seus sistemas e canais de atendimento.',
    sections: [
      {
        heading: '1. Responsável pelo tratamento',
        paragraphs: [
          'A MG Comércio & Importação Ltda., nome fantasia MG Trator Peças, CNPJ 45.341.343/0001-58, é responsável pelo tratamento descrito nesta política, observadas as responsabilidades da unidade com a qual o titular mantém relacionamento.',
          `Dúvidas e solicitações sobre privacidade podem ser enviadas para ${CONTACT_EMAIL}.`,
        ],
      },
      {
        heading: '2. Dados tratados',
        items: [
          'Dados cadastrais e de contato de clientes, fornecedores, representantes e usuários autorizados.',
          'Informações necessárias à preparação de orçamentos, vendas, documentos fiscais, pagamentos e atendimento comercial.',
          'Mensagens, anexos e metadados das conversas realizadas nos números comerciais conectados ao WhatsApp Business da empresa.',
          'Registros técnicos de acesso, segurança, auditoria e utilização do sistema.',
        ],
      },
      {
        heading: '3. Finalidades',
        items: [
          'Atender clientes e manter a continuidade das conversas comerciais.',
          'Executar operações solicitadas, cumprir contratos e atender obrigações fiscais e legais.',
          'Controlar o acesso de colaboradores e proteger clientes, usuários e sistemas contra uso indevido.',
          'Manter histórico operacional, auditoria, suporte e melhoria dos processos internos.',
        ],
      },
      {
        heading: '4. Compartilhamento',
        paragraphs: [
          'Os dados podem ser tratados por fornecedores indispensáveis à operação, como infraestrutura de hospedagem e os serviços da Meta e do WhatsApp, sempre de acordo com a finalidade do serviço. Também poderão ser fornecidos a autoridades quando houver obrigação legal ou ordem válida.',
          'A MG Trator Peças não comercializa dados pessoais.',
        ],
      },
      {
        heading: '5. Conservação e segurança',
        paragraphs: [
          'Os dados são mantidos pelo tempo necessário ao atendimento, à execução das operações, à proteção de direitos e ao cumprimento de obrigações legais. A empresa adota controles de acesso e medidas técnicas e administrativas compatíveis com a natureza das informações tratadas.',
        ],
      },
      {
        heading: '6. Direitos do titular',
        paragraphs: [
          'O titular pode solicitar confirmação do tratamento, acesso, correção, informação sobre compartilhamento, oposição ou exclusão quando aplicável. A identidade do solicitante poderá ser confirmada antes do atendimento para evitar exposição indevida de dados.',
        ],
      },
      {
        heading: '7. Atualizações',
        paragraphs: [
          'Esta política poderá ser atualizada para refletir mudanças legais, operacionais ou nos serviços utilizados. A versão vigente ficará disponível nesta página.',
        ],
      },
    ],
  },
  terms: {
    title: 'Termos de Serviço',
    description:
      'Condições aplicáveis ao uso dos sistemas e canais digitais da MG Trator Peças.',
    sections: [
      {
        heading: '1. Finalidade do sistema',
        paragraphs: [
          'O sistema da MG Trator Peças apoia atividades internas de cadastro, estoque, vendas, atendimento, finanças, relatórios e emissão de documentos. O acesso administrativo é restrito a pessoas autorizadas pela empresa.',
        ],
      },
      {
        heading: '2. Uso autorizado',
        items: [
          'Utilizar credenciais individuais e protegê-las contra acesso de terceiros.',
          'Acessar dados e conversas somente quando necessário às atividades profissionais autorizadas.',
          'Registrar informações verdadeiras e respeitar os procedimentos comerciais, fiscais e de segurança da empresa.',
          'Não copiar, divulgar, alterar ou excluir informações sem autorização e finalidade legítima.',
        ],
      },
      {
        heading: '3. Atendimento pelo WhatsApp',
        paragraphs: [
          'As conversas realizadas pelos números comerciais podem ser visualizadas e tratadas por colaboradores autorizados da MG Trator Peças para continuidade do atendimento. O acesso é controlado conforme as responsabilidades atribuídas a cada usuário.',
        ],
      },
      {
        heading: '4. Disponibilidade e terceiros',
        paragraphs: [
          'Algumas funcionalidades dependem de serviços externos, incluindo Meta, WhatsApp, provedores fiscais e infraestrutura de internet. Indisponibilidades desses serviços podem afetar temporariamente parte do sistema.',
        ],
      },
      {
        heading: '5. Suspensão de acesso',
        paragraphs: [
          'A empresa poderá restringir ou encerrar acessos em caso de desligamento, risco de segurança, uso indevido, descumprimento destes termos ou necessidade operacional.',
        ],
      },
      {
        heading: '6. Contato',
        paragraphs: [
          `Dúvidas sobre estes termos podem ser encaminhadas para ${CONTACT_EMAIL}.`,
        ],
      },
    ],
  },
  'data-deletion': {
    title: 'Exclusão de Dados do Usuário',
    description:
      'Instruções para solicitar a exclusão de dados pessoais tratados pela MG Trator Peças.',
    sections: [
      {
        heading: 'Como solicitar',
        paragraphs: [
          `Envie um e-mail para ${CONTACT_EMAIL} com o assunto “Solicitação de exclusão de dados”.`,
        ],
        items: [
          'Informe seu nome e o telefone ou e-mail utilizado no contato com a empresa.',
          'Descreva sua relação com a MG Trator Peças e quais dados deseja excluir.',
          'Não envie senhas, códigos de autenticação ou documentos além do que for solicitado para confirmar sua identidade.',
        ],
      },
      {
        heading: 'Confirmação e atendimento',
        paragraphs: [
          'A empresa confirmará a identidade e o alcance do pedido antes de excluir informações. Quando a exclusão for aplicável, os dados serão removidos ou anonimizados dos sistemas ativos e seguirão o ciclo seguro de eliminação das cópias de segurança.',
        ],
      },
      {
        heading: 'Exceções legais',
        paragraphs: [
          'Determinados registros poderão ser conservados pelo período exigido por obrigações fiscais, contábeis, trabalhistas, regulatórias, prevenção a fraudes ou exercício de direitos. Nesses casos, os dados permanecerão restritos às finalidades que justificam sua conservação.',
        ],
      },
      {
        heading: 'Dados recebidos pela Meta',
        paragraphs: [
          'O pedido também pode abranger dados recebidos por meio da integração da empresa com WhatsApp e Meta. A exclusão realizada pela MG Trator Peças não substitui solicitações que o titular deseje apresentar diretamente à Meta sobre os serviços mantidos por ela.',
        ],
      },
    ],
  },
}

const PATH_DOCUMENTS: Record<string, LegalDocumentKey> = {
  '/privacy-policy': 'privacy',
  '/terms-of-service': 'terms',
  '/data-deletion': 'data-deletion',
}

export function resolvePublicLegalDocument(pathname: string) {
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return PATH_DOCUMENTS[normalizedPath]
}

export function PublicLegalPage({ document }: { document: LegalDocumentKey }) {
  const content = LEGAL_DOCUMENTS[document]

  useEffect(() => {
    documentTitle(content.title)
  }, [content.title])

  return (
    <Box component="main" className="min-h-screen bg-[#f7f7f4] pb-12">
      <Box component="header" sx={{ backgroundColor: 'primary.main' }}>
        <Container className="flex min-h-24 items-center py-5" maxWidth="md">
          <Link href="/" aria-label="Ir para o sistema MG Trator Peças">
            <Box
              component="img"
              src={logo}
              alt="MG Trator Peças"
              sx={{ display: 'block', height: 54, maxWidth: 220, objectFit: 'contain' }}
            />
          </Link>
        </Container>
      </Box>

      <Container className="pt-8" maxWidth="md">
        <Paper component="article" elevation={0} className="p-6 sm:p-9">
          <Typography component="h1" variant="h3" sx={{ fontWeight: 800 }}>
            {content.title}
          </Typography>
          <Typography color="text.secondary" className="pt-3" variant="body1">
            {content.description}
          </Typography>
          <Typography color="text.secondary" className="pt-2" variant="body2">
            Última atualização: {LAST_UPDATED}
          </Typography>

          <Divider className="my-7" />

          <div className="grid gap-7">
            {content.sections.map((section) => (
              <section key={section.heading}>
                <Typography component="h2" variant="h5" sx={{ fontWeight: 750 }}>
                  {section.heading}
                </Typography>
                {section.paragraphs?.map((paragraph) => (
                  <Typography className="pt-3" key={paragraph} variant="body1">
                    {paragraph}
                  </Typography>
                ))}
                {section.items ? (
                  <Box component="ul" className="mb-0 mt-3 grid gap-2 pl-6">
                    {section.items.map((item) => (
                      <Typography component="li" key={item} variant="body1">
                        {item}
                      </Typography>
                    ))}
                  </Box>
                ) : null}
              </section>
            ))}
          </div>

          <Divider className="my-7" />

          <nav aria-label="Documentos legais" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/privacy-policy">Política de Privacidade</Link>
            <Link href="/terms-of-service">Termos de Serviço</Link>
            <Link href="/data-deletion">Exclusão de Dados</Link>
          </nav>
        </Paper>
      </Container>
    </Box>
  )
}

function documentTitle(title: string) {
  window.document.title = `${title} | MG Trator Peças`
}
