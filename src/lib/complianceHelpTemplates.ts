/**
 * Compliance-Specific Help Templates
 * 
 * Custom help content for compliance-focused pages with AI feature guidance,
 * regulatory references, and compliance tips.
 */

export const COMPLIANCE_HELP_TEMPLATES = {
  /**
   * ComplianceChatbotUI Help Template
   * Provides guidance on using the AI-powered compliance chatbot
   */
  complianceChatbot: {
    title: 'AI Compliance Chatbot',
    description: 'Get instant answers to compliance questions using our AI-powered assistant. Ask about TRID, ECOA, fair lending, and other regulatory requirements.',
    tips: [
      'Ask specific questions about TRID disclosures and timing requirements',
      'Get guidance on ECOA compliance and fair lending practices',
      'Learn about APR calculations and disclosure requirements',
      'Ask about state-specific compliance rules and requirements',
      'Get help with compliance documentation and record-keeping',
      'Ask about recent regulatory changes and updates',
    ],
    shortcuts: [
      'Type "TRID" to get TRID disclosure guidance',
      'Type "ECOA" to learn about fair lending requirements',
      'Type "APR" to understand APR calculation and disclosure',
      'Type "RESPA" to get RESPA compliance information',
      'Type "COMPLIANCE" to see all available topics',
    ],
    relatedPages: ['ComplianceReportGenerationUI', 'ComplianceAuditExportUI', 'ComplianceMetricsDashboardUI'],
    features: [
      'Real-time compliance Q&A powered by Groq LLM',
      'Automatic fallback to Manus Forge API for complex queries',
      'Cost-optimized with A/B testing between providers',
      'Rate limiting (30 req/min for Groq free tier)',
      'Full audit trail of all compliance questions and answers',
    ],
    bestPractices: [
      'Ask follow-up questions for clarification on complex topics',
      'Save important answers for team reference',
      'Use the chatbot to train staff on compliance requirements',
      'Review answers with legal counsel for critical decisions',
      'Document all compliance guidance for audit purposes',
    ],
  },

  /**
   * DocumentAnalysisUI Help Template
   * Provides guidance on AI-powered document analysis for compliance
   */
  documentAnalysis: {
    title: 'AI Document Analysis',
    description: 'Automatically analyze loan documents for compliance issues, missing disclosures, and regulatory violations using machine learning.',
    tips: [
      'Upload bank statements to verify income and assets',
      'Upload tax returns to validate income claims',
      'Upload pay stubs to verify employment and income',
      'Upload property appraisals to verify collateral value',
      'Upload title documents to verify property ownership',
      'Upload insurance documents to verify coverage',
    ],
    shortcuts: [
      'Ctrl+U: Upload new document',
      'Ctrl+A: Analyze all uploaded documents',
      'Ctrl+E: Export analysis results',
      'Ctrl+S: Save analysis to deal file',
    ],
    relatedPages: ['DealDetail', 'ComplianceChatbotUI', 'ComplianceAuditExportUI'],
    features: [
      'AI-powered document classification and extraction',
      'Automatic compliance issue detection',
      'Income and asset verification analysis',
      'Collateral valuation assessment',
      'Confidence scoring for all findings',
      'Detailed audit trail for compliance',
      'Multi-page document support (PDF, images)',
    ],
    bestPractices: [
      'Upload high-quality document images for better accuracy',
      'Review AI findings before making decisions',
      'Cross-reference AI results with manual review',
      'Document all compliance findings in deal file',
      'Use analysis results to support underwriting decisions',
      'Maintain copies of all analyzed documents',
    ],
    supportedDocuments: [
      'Bank statements (checking, savings, investment accounts)',
      'Tax returns (1040, Schedule C, K-1, corporate returns)',
      'Pay stubs (recent 2-3 months)',
      'Employment verification letters',
      'Property appraisals',
      'Title reports and insurance policies',
      'Loan applications and disclosures',
    ],
  },

  /**
   * LLMMonitoringDashboardUI Help Template
   * Provides guidance on monitoring LLM usage and costs
   */
  llmMonitoring: {
    title: 'LLM Usage & Cost Monitoring',
    description: 'Monitor AI language model usage, costs, and performance. Track Groq vs Manus Forge API usage and optimize spending.',
    tips: [
      'Monitor total requests and average latency metrics',
      'Track estimated costs and rate limit status',
      'Review provider distribution (Groq vs Forge)',
      'Check A/B testing comparison data',
      'View system alerts for rate limits and high costs',
      'Download weekly A/B test reports',
    ],
    shortcuts: [
      'Click "Refresh" to update metrics in real-time',
      'Click "Download Report" to export weekly analysis',
      'Click "View Alerts" to see active cost warnings',
      'Click "Provider Stats" to see usage by provider',
    ],
    relatedPages: ['ComplianceChatbotUI', 'DocumentAnalysis', 'AdminSettings'],
    features: [
      'Real-time usage tracking and metrics',
      'Cost estimation based on API pricing',
      'Rate limit monitoring (Groq: 30 req/min)',
      'A/B testing comparison (Groq vs Forge)',
      'Automatic fallback mechanism tracking',
      'Cost alert system for threshold monitoring',
      'Weekly report generation and email delivery',
      'Per-use-case performance breakdown',
    ],
    costOptimization: [
      'Groq free tier: $0 cost, 30 req/min limit',
      'Manus Forge: $0.075/1M input, $0.30/1M output',
      'Automatic fallback reduces costs by ~95%',
      'A/B testing identifies most cost-effective provider',
      'Rate limiting prevents overage charges',
    ],
    bestPractices: [
      'Review metrics daily to catch cost spikes early',
      'Set up alerts for rate limit approaching 80%',
      'Monitor A/B test results for provider recommendations',
      'Adjust usage patterns based on cost analysis',
      'Archive weekly reports for audit trail',
      'Review fallback rates to ensure reliability',
    ],
    alerts: [
      'Rate limit approaching 80% of daily quota',
      'Estimated daily cost exceeds threshold',
      'High fallback rate detected (>20%)',
      'Unusual spike in request volume',
      'Provider latency degradation detected',
    ],
  },
};

/**
 * Get compliance help template by page type
 */
export function getComplianceHelpTemplate(pageType: 'chatbot' | 'document' | 'monitoring') {
  const templates = {
    chatbot: COMPLIANCE_HELP_TEMPLATES.complianceChatbot,
    document: COMPLIANCE_HELP_TEMPLATES.documentAnalysis,
    monitoring: COMPLIANCE_HELP_TEMPLATES.llmMonitoring,
  };
  return templates[pageType];
}

/**
 * Format help template for HelpSection component
 */
export function formatComplianceHelpForComponent(template: typeof COMPLIANCE_HELP_TEMPLATES.complianceChatbot) {
  const sections = [
    `**Tips:**\n${template.tips.map(t => `• ${t}`).join('\n')}`,
    template.shortcuts ? `**Shortcuts:**\n${template.shortcuts.map(s => `• ${s}`).join('\n')}` : '',
    template.features ? `**Features:**\n${template.features.map(f => `• ${f}`).join('\n')}` : '',
    template.bestPractices ? `**Best Practices:**\n${template.bestPractices.map(p => `• ${p}`).join('\n')}` : '',
  ].filter(Boolean).join('\n\n');

  return {
    title: template.title,
    content: `${template.description}\n\n${sections}`,
  };
}
