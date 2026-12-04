export type AgentKey = "research" | "regional" | "conflict" | "evidence" | "architect" | "policy";
export type AgentStatus = "idle" | "running" | "done" | "error";
export type Verification = "VERIFIED" | "UNVERIFIED" | "MISMATCH";

export const AGENTS: { key: AgentKey; name: string; role: string }[] = [
  { key: "research", name: "Legal Research Agent", role: "Retrieves relevant statutory clauses from the legal corpus" },
  { key: "regional", name: "Regional Regulation Agent", role: "Maps obligations across selected regions and industries" },
  { key: "conflict", name: "Conflict Detection Agent", role: "Identifies direct contradictions between obligations" },
  { key: "evidence", name: "Evidence Verification Agent", role: "Checks every quotation verbatim against its source section" },
  { key: "architect", name: "Compliance Architect Agent", role: "Designs an architecture honouring all mandatory duties" },
  { key: "policy", name: "Policy Generator Agent", role: "Produces the compliance policy and technical specification" },
];

export interface FeatureInput {
  productName: string;
  description: string;
  feature: string;
  regions: string;
  sector: string;
  dataTypes: string;
  requirements: string;
}

export interface RetrievedSection {
  ref: string; // S1, S2... or AMD-n
  sectionId: string;
  documentId: string;
  documentTitle: string;
  regulation: string;
  jurisdiction: string;
  section: string;
  text: string;
  score: number;
  isSample: boolean;
  isAmendment?: boolean;
}

export interface Obligation {
  id: string;
  ref: string;
  quote: string;
  obligation: string;
  applicability: string;
  mandatory: boolean;
  verification: Verification;
  verificationNote: string;
}

export interface Conflict {
  id: string;
  aRef: string;
  aQuote: string;
  bRef: string;
  bQuote: string;
  explanation: string;
  whyIncompatible: string;
  applicability: string;
  workaround: string;
  residualRisk: string;
  riskLevel: "low" | "medium" | "high";
  verificationA: Verification;
  verificationB: Verification;
  note: string;
}

export interface Architecture {
  systemArchitecture: string;
  dataFlow: string;
  dataStorage: string;
  accessControl: string;
  encryption: string;
  crossBorder: string;
  audit: string;
  compliancePolicy: string;
  riskAssessment: string;
  rightsPreserved: string[];
  diagram: { nodes: { id: string; label: string; zone: string }[]; edges: { from: string; to: string; label: string }[] };
}

export interface Policy {
  title: string;
  sections: { heading: string; body: string }[];
}

export interface AmendmentRun {
  id: string;
  createdAt: string;
  amendment: { regulation: string; section: string; jurisdiction: string; text: string };
  newConflicts: Conflict[];
  outdated: { requirement: string; reason: string }[];
  changes: { area: string; before: string; after: string; reason: string }[];
  before: Architecture | null;
  after: Architecture;
  updatedPolicy: Policy;
}

export interface AnalysisResult {
  agents: Partial<Record<AgentKey, { status: AgentStatus; summary: string }>>;
  retrieved: RetrievedSection[];
  obligations: Obligation[];
  conflicts: Conflict[];
  architecture: Architecture | null;
  policy: Policy | null;
  amendments: AmendmentRun[];
  usedSampleCorpus: boolean;
}

export const emptyResult = (): AnalysisResult => ({
  agents: {},
  retrieved: [],
  obligations: [],
  conflicts: [],
  architecture: null,
  policy: null,
  amendments: [],
  usedSampleCorpus: false,
});

export const ARCH_FIELDS: { key: keyof Omit<Architecture, "rightsPreserved" | "diagram">; label: string }[] = [
  { key: "systemArchitecture", label: "System Architecture" },
  { key: "dataFlow", label: "Data Flow" },
  { key: "dataStorage", label: "Data Storage Strategy" },
  { key: "accessControl", label: "Access Control Design" },
  { key: "encryption", label: "Encryption & Security Design" },
  { key: "crossBorder", label: "Cross-Border Data Transfer Strategy" },
  { key: "audit", label: "Audit Mechanism" },
  { key: "compliancePolicy", label: "Compliance Policy" },
  { key: "riskAssessment", label: "Risk Assessment" },
];

export const DISCLAIMER =
  "This system generates compliance-engineering drafts for research and technical planning purposes only. It does not constitute formal legal counsel or establish legal compliance. All legal conclusions and proposed architectures require review by qualified legal professionals. Mandatory statutory rights and obligations must not be modified, omitted, or weakened for business convenience.";
