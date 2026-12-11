import type { Contract, ContractVersion } from "@/lib/contracts";

// Sample data only. Same shape as the Mongo collections in PROPOSAL.md.

const MIGRATION = "dev.migration@example.com";
const LEGAL = "laura.legal@example.com";

const tosEn = {
  v1: `<h2>1. Agreement</h2><p>These terms are an agreement between the company and {{clientName}} (account {{accountId}}), effective from {{effectiveDate}}.</p><h2>2. Cancellation</h2><p>Either party may cancel with 30 days' written notice.</p><h2>3. Liability</h2><p>Liability is limited to the fees paid in the last twelve months.</p>`,
  v2: `<h2>1. Agreement</h2><p>These terms are an agreement between the company and {{clientName}} (account {{accountId}}), effective from {{effectiveDate}}.</p><h2>2. Cancellation</h2><p>Either party may cancel with 15 days' written notice. Cancellation takes effect at the end of the billing period.</p><h2>3. Liability</h2><p>Liability is limited to the fees paid in the last twelve months.</p>`,
  v3: `<h2>1. Agreement</h2><p>These terms are an agreement between the company and {{clientName}} (account {{accountId}}), effective from {{effectiveDate}}.</p><h2>2. Cancellation</h2><p>Either party may cancel with 15 days' written notice. Cancellation takes effect at the end of the billing period.</p><h2>3. Liability</h2><p>Liability is limited to the fees paid in the last twelve months.</p><h2>4. Data retention</h2><p>After cancellation, account data is kept for:</p><ul><li><p>6 years for invoices, as tax law requires;</p></li><li><p>90 days for everything else, then deleted.</p></li></ul>`,
};

const versions: ContractVersion[] = [
  {
    contractId: "6650a1c2e4b0f1a2b3c4d501",
    version: 1,
    html: tosEn.v1,
    changeNote: "Imported from the previous system.",
    publishedAt: "2026-03-02T09:00:00Z",
    publishedBy: MIGRATION,
  },
  {
    contractId: "6650a1c2e4b0f1a2b3c4d501",
    version: 2,
    html: tosEn.v2,
    changeNote: "Cancellation notice reduced from 30 to 15 days.",
    publishedAt: "2026-06-15T11:20:00Z",
    publishedBy: LEGAL,
  },
  {
    contractId: "6650a1c2e4b0f1a2b3c4d501",
    version: 3,
    html: tosEn.v3,
    changeNote: "Added data retention clause (new retention policy).",
    publishedAt: "2026-10-20T15:05:00Z",
    publishedBy: LEGAL,
  },
  {
    contractId: "6650a1c2e4b0f1a2b3c4d502",
    version: 1,
    html: `<h2>1. Acuerdo</h2><p>Estos términos son un acuerdo entre la empresa y {{clientName}} (cuenta {{accountId}}), con efecto desde el {{effectiveDate}}.</p><h2>2. Cancelación</h2><p>Cualquiera de las partes puede cancelar con 15 días de preaviso por escrito.</p><h2>3. Responsabilidad</h2><p>La responsabilidad se limita a las cuotas pagadas en los últimos doce meses.</p>`,
    changeNote: "Imported from the previous system.",
    publishedAt: "2026-03-02T09:00:00Z",
    publishedBy: MIGRATION,
  },
  {
    contractId: "6650a1c2e4b0f1a2b3c4d503",
    version: 1,
    html: `<h2>Who we are</h2><p>This notice explains how we use the personal data of {{clientName}}.</p><h2>What we collect</h2><ul><li><p>Name and email ({{clientEmail}})</p></li><li><p>Purchase history</p></li></ul><h2>Your rights</h2><p>You can ask for access, correction or deletion at any time.</p>`,
    changeNote: "Imported from the previous system.",
    publishedAt: "2026-03-02T09:00:00Z",
    publishedBy: MIGRATION,
  },
  {
    contractId: "6650a1c2e4b0f1a2b3c4d503",
    version: 2,
    html: `<h2>Who we are</h2><p>This notice explains how we use the personal data of {{clientName}}.</p><h2>What we collect</h2><ul><li><p>Name and email ({{clientEmail}})</p></li><li><p>Purchase history</p></li><li><p>Device type, to prevent fraud</p></li></ul><h2>Your rights</h2><p>You can ask for access, correction or deletion at any time by writing to the data protection officer.</p>`,
    changeNote:
      "Added fraud prevention data and the contact for rights requests.",
    publishedAt: "2026-09-01T10:30:00Z",
    publishedBy: LEGAL,
  },
  {
    contractId: "6650a1c2e4b0f1a2b3c4d504",
    version: 1,
    html: `<h2>1. Parties</h2><p>This agreement is between the company and {{partnerName}}, starting on {{startDate}}.</p><h2>2. Commission</h2><p>The partner earns {{commissionRate}} of net sales they refer, paid monthly.</p><h2>3. Term</h2><p>The agreement runs for one year and renews automatically.</p>`,
    changeNote: "Imported from the previous system.",
    publishedAt: "2026-03-02T09:00:00Z",
    publishedBy: MIGRATION,
  },
  {
    contractId: "6650a1c2e4b0f1a2b3c4d505",
    version: 1,
    html: `<h2>Order</h2><p>These conditions apply to order {{orderId}} placed by {{clientName}} on {{orderDate}}.</p><h2>Returns</h2><p>Products can be returned within 14 days of delivery, unused and in their original packaging.</p>`,
    changeNote: "Imported from the previous system.",
    publishedAt: "2026-03-02T09:00:00Z",
    publishedBy: MIGRATION,
  },
];

type ContractBase = Omit<Contract, "published">;

const base: ContractBase[] = [
  {
    _id: "6650a1c2e4b0f1a2b3c4d501",
    key: "terms-of-service",
    locale: "en",
    title: "Terms of Service",
    projects: ["customer-app", "partner-portal"],
    placeholders: [
      { name: "clientName", label: "Client name", example: "Maria Lopez" },
      { name: "accountId", label: "Account number", example: "AC-10442" },
      {
        name: "effectiveDate",
        label: "Effective date",
        example: "1 January 2027",
      },
    ],
    draft: null,
  },
  {
    _id: "6650a1c2e4b0f1a2b3c4d502",
    key: "terms-of-service",
    locale: "es",
    title: "Términos del servicio",
    projects: ["customer-app", "partner-portal"],
    placeholders: [
      {
        name: "clientName",
        label: "Nombre del cliente",
        example: "María López",
      },
      { name: "accountId", label: "Número de cuenta", example: "AC-10442" },
      {
        name: "effectiveDate",
        label: "Fecha de efecto",
        example: "1 de enero de 2027",
      },
    ],
    draft: null,
  },
  {
    _id: "6650a1c2e4b0f1a2b3c4d503",
    key: "privacy-notice",
    locale: "en",
    title: "Privacy Notice",
    projects: ["customer-app", "checkout"],
    placeholders: [
      { name: "clientName", label: "Client name", example: "Maria Lopez" },
      {
        name: "clientEmail",
        label: "Client email",
        example: "maria@example.com",
      },
    ],
    draft: null,
  },
  {
    _id: "6650a1c2e4b0f1a2b3c4d504",
    key: "partner-agreement",
    locale: "en",
    title: "Partner Agreement",
    projects: ["partner-portal"],
    placeholders: [
      { name: "partnerName", label: "Partner name", example: "Northwind Ltd." },
      { name: "commissionRate", label: "Commission rate", example: "12%" },
      { name: "startDate", label: "Start date", example: "1 February 2027" },
    ],
    draft: {
      html: `<h2>1. Parties</h2><p>This agreement is between the company and {{partnerName}}, starting on {{startDate}}.</p><h2>2. Commission</h2><p>The partner earns {{commissionRate}} of net sales they refer, paid monthly within 10 working days of month end.</p><h2>3. Term</h2><p>The agreement runs for one year. It renews automatically unless either party gives 60 days' notice.</p>`,
      basedOnVersion: 1,
      updatedAt: "2026-12-09T16:40:00Z",
      updatedBy: LEGAL,
    },
  },
  {
    _id: "6650a1c2e4b0f1a2b3c4d505",
    key: "purchase-conditions",
    locale: "en",
    title: "Purchase Conditions",
    projects: ["checkout"],
    placeholders: [
      { name: "clientName", label: "Client name", example: "Maria Lopez" },
      { name: "orderId", label: "Order number", example: "ORD-2027-0193" },
      { name: "orderDate", label: "Order date", example: "3 January 2027" },
    ],
    draft: null,
  },
];

const contracts: Contract[] = base.map((c) => {
  const latest = versions
    .filter((v) => v.contractId === c._id)
    .reduce((a, b) => (b.version > a.version ? b : a));
  return {
    ...c,
    published: {
      version: latest.version,
      html: latest.html,
      publishedAt: latest.publishedAt,
      publishedBy: latest.publishedBy,
    },
  };
});

export const seed = { contracts, versions };
export type Store = typeof seed;
