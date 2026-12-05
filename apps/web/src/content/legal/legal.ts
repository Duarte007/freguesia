/**
 * Terms of use and privacy policy, in both languages. Kept as data (not in messages/*.json) because they are long
 * documents that are edited as a whole. Review with a lawyer before a public launch.
 */
export interface LegalDoc {
  title: string;
  updated: string;
  intro: string;
  sections: { heading: string; paragraphs: string[] }[];
}

type Locale = "pt" | "en";

/** Shown as is (dd/mm/yyyy in both languages); a fixed string keeps the pages static. */
const UPDATED = "05/12/2026";

const terms: Record<Locale, LegalDoc> = {
  pt: {
    title: "Termos de uso",
    updated: UPDATED,
    intro:
      "O Freguesia ajuda pequenos negócios a anotar vendas fiado, receber pedidos e cobrar faturas mensais. Ao criar uma conta ou usar o app, você concorda com estes termos.",
    sections: [
      {
        heading: "Contas",
        paragraphs: [
          "Você pode entrar com email, Google ou Apple. Pedimos seu nome e telefone para que lojas e clientes saibam com quem estão falando.",
          "Mantenha seus dados corretos e não compartilhe o acesso à sua conta. Você responde pelo que for feito com ela.",
        ],
      },
      {
        heading: "Lojas",
        paragraphs: [
          "Quem cria uma loja é responsável pelos produtos, preços, vendas lançadas, faturas e pela relação com seus clientes, inclusive cobranças.",
          "O Freguesia não vende nada, não recebe pagamentos em nome das lojas e não garante que um cliente vá pagar. A conferência automática de comprovantes é uma ajuda e não substitui olhar o extrato.",
        ],
      },
      {
        heading: "Clientes",
        paragraphs: [
          "Como cliente, você vê o que comprou, quanto deve e as faturas das lojas que te convidaram ou onde você fez pedidos. Dúvidas sobre valores devem ser resolvidas com a loja.",
        ],
      },
      {
        heading: "Uso permitido",
        paragraphs: [
          "Não use o app para enganar pessoas, cobrar o que não é devido, enviar conteúdo ilegal ou tentar acessar dados de outras contas. Podemos suspender lojas ou contas que façam isso.",
        ],
      },
      {
        heading: "Disponibilidade e mudanças",
        paragraphs: [
          "O app está em desenvolvimento e pode mudar ou ficar fora do ar. Avisaremos no app quando estes termos mudarem de forma importante.",
        ],
      },
    ],
  },
  en: {
    title: "Terms of use",
    updated: UPDATED,
    intro:
      "Freguesia helps small businesses record sales on credit, take orders and collect monthly invoices. By creating an account or using the app, you agree to these terms.",
    sections: [
      {
        heading: "Accounts",
        paragraphs: [
          "You can sign in with email, Google or Apple. We ask for your name and phone number so stores and customers know who they are dealing with.",
          "Keep your details accurate and don’t share access to your account. You are responsible for what is done with it.",
        ],
      },
      {
        heading: "Stores",
        paragraphs: [
          "Whoever creates a store is responsible for its products, prices, recorded sales, invoices and the relationship with its customers, including collections.",
          "Freguesia doesn’t sell anything, doesn’t receive payments on behalf of stores and doesn’t guarantee that a customer will pay. The automatic receipt check is a help and doesn’t replace checking your bank statement.",
        ],
      },
      {
        heading: "Customers",
        paragraphs: [
          "As a customer, you see what you bought, what you owe and the invoices of the stores that invited you or where you placed orders. Questions about amounts should be settled with the store.",
        ],
      },
      {
        heading: "Acceptable use",
        paragraphs: [
          "Don’t use the app to deceive people, charge what isn’t owed, send illegal content or try to access other accounts’ data. We may suspend stores or accounts that do so.",
        ],
      },
      {
        heading: "Availability and changes",
        paragraphs: [
          "The app is under development and may change or be unavailable. We will tell you in the app when these terms change in an important way.",
        ],
      },
    ],
  },
};

const privacy: Record<Locale, LegalDoc> = {
  pt: {
    title: "Política de privacidade",
    updated: UPDATED,
    intro: "Esta política explica quais dados o Freguesia guarda, para quê e quais são os seus direitos, de acordo com a LGPD.",
    sections: [
      {
        heading: "Dados que guardamos",
        paragraphs: [
          "Da sua conta: nome, email, telefone, idioma e, se você entrar com Google ou Apple, o identificador da conta e o email que o provedor nos envia. Não recebemos sua senha do Google ou da Apple.",
          "Das lojas: dados da loja, cardápio, clientes cadastrados, vendas, pedidos, faturas, pagamentos, comprovantes enviados e lançamentos de caixa.",
          "Técnicos: inscrições para avisos no celular e registros de acesso necessários para segurança.",
        ],
      },
      {
        heading: "Para que usamos",
        paragraphs: [
          "Para fazer o app funcionar: mostrar compras e faturas, enviar avisos e emails de cobrança que a loja ligou, conferir comprovantes e manter um histórico das ações do suporte.",
          "Não vendemos seus dados e não usamos para publicidade.",
        ],
      },
      {
        heading: "Com quem compartilhamos",
        paragraphs: [
          "A loja vê os dados dos clientes dela, e o cliente vê os dados das lojas onde compra. Usamos fornecedores para operar o app: Clerk (login), Supabase (banco de dados e arquivos), Vercel (hospedagem), Resend (emails) e, quando ligado, um serviço de IA para ler comprovantes em foto. Eles só tratam os dados para prestar esse serviço.",
        ],
      },
      {
        heading: "Por quanto tempo",
        paragraphs: [
          "Guardamos os dados enquanto a conta ou a loja existir e pelo tempo exigido por lei para registros de vendas e pagamentos.",
        ],
      },
      {
        heading: "Seus direitos",
        paragraphs: [
          "Você pode ver e corrigir seus dados na tela Conta, e pedir cópia, correção ou exclusão dos seus dados. Dados de vendas que a loja precisa manter por lei podem ser guardados mesmo após o pedido de exclusão.",
        ],
      },
    ],
  },
  en: {
    title: "Privacy policy",
    updated: UPDATED,
    intro: "This policy explains what data Freguesia keeps, why, and what your rights are under Brazil’s data protection law (LGPD).",
    sections: [
      {
        heading: "Data we keep",
        paragraphs: [
          "From your account: name, email, phone number, language and, if you sign in with Google or Apple, the account identifier and the email the provider sends us. We never receive your Google or Apple password.",
          "From stores: store details, menu, registered customers, sales, orders, invoices, payments, uploaded receipts and cash entries.",
          "Technical: phone alert subscriptions and access logs needed for security.",
        ],
      },
      {
        heading: "How we use it",
        paragraphs: [
          "To make the app work: show purchases and invoices, send the alerts and reminder emails the store turned on, check receipts and keep a history of support actions.",
          "We don’t sell your data and don’t use it for advertising.",
        ],
      },
      {
        heading: "Who we share it with",
        paragraphs: [
          "A store sees its customers’ data, and a customer sees the data of the stores they buy from. We use providers to run the app: Clerk (sign-in), Supabase (database and files), Vercel (hosting), Resend (email) and, when turned on, an AI service to read photo receipts. They only process data to provide that service.",
        ],
      },
      {
        heading: "How long",
        paragraphs: ["We keep data while the account or store exists and for as long as the law requires for sales and payment records."],
      },
      {
        heading: "Your rights",
        paragraphs: [
          "You can see and correct your data on the Account screen, and ask for a copy, correction or deletion of your data. Sales data a store must keep by law may be retained even after a deletion request.",
        ],
      },
    ],
  },
};

export const legalDoc = (kind: "terms" | "privacy", locale: string): LegalDoc => {
  const docs = kind === "terms" ? terms : privacy;
  return docs[locale === "en" ? "en" : "pt"];
};
