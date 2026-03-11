/**
 * Copilot Service Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  buildDealSystemPrompt,
  generateSuggestedPrompts,
  generateEmailFromResponse,
  generateApprovalLetter,
  type DealContext,
} from './copilotService';

describe('Copilot Service', () => {
  const mockDealContext: DealContext = {
    dealId: 1,
    loanNumber: 'LN-2024-001',
    borrowerName: 'John Doe',
    borrowerEmail: 'john@example.com',
    loanAmount: 250000,
    loanRate: 7.5,
    loanTerm: 360,
    propertyAddress: '123 Main St, Springfield, IL 62701',
    propertyValue: 400000,
    dealStage: 'underwriting',
    dealStatus: 'active',
    creditScore: 720,
    riskScore: 45,
    conditions: [
      {
        title: 'Appraisal Review',
        description: 'Property appraisal must be reviewed',
        status: 'outstanding',
      },
    ],
    documents: [
      {
        name: 'Bank Statement',
        type: 'bank_statement',
        status: 'received',
      },
    ],
    underwritingNotes: 'Good credit history, stable employment',
  };

  describe('buildDealSystemPrompt', () => {
    it('should build a comprehensive system prompt', () => {
      const prompt = buildDealSystemPrompt(mockDealContext);

      expect(prompt).toContain('expert mortgage underwriting AI assistant');
      expect(prompt).toContain(mockDealContext.dealId.toString());
      expect(prompt).toContain(mockDealContext.loanNumber);
      expect(prompt).toContain(mockDealContext.borrowerName);
      expect(prompt).toContain('$250,000');
      expect(prompt).toContain('7.5%');
      expect(prompt).toContain('360 months');
    });

    it('should include conditions in the prompt', () => {
      const prompt = buildDealSystemPrompt(mockDealContext);

      expect(prompt).toContain('Appraisal Review');
      expect(prompt).toContain('outstanding');
    });

    it('should include documents in the prompt', () => {
      const prompt = buildDealSystemPrompt(mockDealContext);

      expect(prompt).toContain('Bank Statement');
      expect(prompt).toContain('received');
    });

    it('should handle missing optional fields', () => {
      const minimalContext: DealContext = {
        dealId: 1,
        loanNumber: 'LN-001',
        borrowerName: 'Jane Doe',
        loanAmount: 100000,
        loanRate: 6.5,
        loanTerm: 240,
        dealStage: 'application',
        dealStatus: 'active',
      };

      const prompt = buildDealSystemPrompt(minimalContext);

      expect(prompt).toContain('LN-001');
      expect(prompt).toContain('Jane Doe');
      expect(prompt).not.toContain('undefined');
    });
  });

  describe('generateSuggestedPrompts', () => {
    it('should generate base prompts for all deals', () => {
      const prompts = generateSuggestedPrompts(mockDealContext);

      expect(prompts).toContain('Why is this deal high risk?');
      expect(prompts).toContain('Summarize the underwriting notes.');
      expect(prompts).toContain('What conditions need to be satisfied?');
    });

    it('should include underwriting-specific prompts', () => {
      const context = { ...mockDealContext, dealStage: 'underwriting' };
      const prompts = generateSuggestedPrompts(context);

      expect(prompts).toContain('What are the key risk factors?');
      expect(prompts).toContain('Should we approve this deal?');
      expect(prompts).toContain('What conditions should we require?');
    });

    it('should include conditional approval prompts', () => {
      const context = { ...mockDealContext, dealStage: 'conditional_approval' };
      const prompts = generateSuggestedPrompts(context);

      expect(prompts).toContain('Generate a conditional approval letter.');
      expect(prompts).toContain('What conditions are outstanding?');
    });

    it('should include high-risk prompts', () => {
      const context = { ...mockDealContext, riskScore: 85 };
      const prompts = generateSuggestedPrompts(context);

      expect(prompts).toContain('What are the mitigation strategies?');
    });

    it('should include outstanding conditions prompts', () => {
      const context = {
        ...mockDealContext,
        conditions: [
          { title: 'Appraisal', description: 'Review appraisal', status: 'outstanding' },
        ],
      };
      const prompts = generateSuggestedPrompts(context);

      expect(prompts).toContain('Which conditions are still outstanding?');
    });
  });

  describe('generateEmailFromResponse', () => {
    const response = 'Please provide updated bank statements for the last 3 months.';

    it('should generate decline email', () => {
      const email = generateEmailFromResponse(response, 'decline', 'john@example.com');

      expect(email.subject).toContain('Decision');
      expect(email.body).toContain('After careful review');
      expect(email.to).toBe('john@example.com');
    });

    it('should generate approval email', () => {
      const email = generateEmailFromResponse(response, 'approval', 'john@example.com');

      expect(email.subject).toContain('Approved');
      expect(email.body).toContain('pleased to inform you');
      expect(email.to).toBe('john@example.com');
    });

    it('should generate conditional approval email', () => {
      const email = generateEmailFromResponse(response, 'conditional', 'john@example.com');

      expect(email.subject).toContain('Conditional');
      expect(email.body).toContain('conditionally approved');
      expect(email.to).toBe('john@example.com');
    });

    it('should generate followup email', () => {
      const email = generateEmailFromResponse(response, 'followup', 'john@example.com');

      expect(email.subject).toContain('Follow-up');
      expect(email.body).toContain(response);
      expect(email.to).toBe('john@example.com');
    });

    it('should handle missing email', () => {
      const email = generateEmailFromResponse(response, 'approval');

      expect(email.to).toBe('');
    });
  });

  describe('generateApprovalLetter', () => {
    const response = 'Provide updated appraisal and clear title report.';

    it('should generate formatted approval letter', () => {
      const letter = generateApprovalLetter(response, mockDealContext);

      expect(letter).toContain('LOAN APPROVAL LETTER');
      expect(letter).toContain(mockDealContext.borrowerName);
      expect(letter).toContain(mockDealContext.loanNumber);
      expect(letter).toContain('$250,000');
      expect(letter).toContain('7.5%');
      expect(letter).toContain('360 months');
    });

    it('should include approval conditions', () => {
      const letter = generateApprovalLetter(response, mockDealContext);

      expect(letter).toContain('APPROVAL CONDITIONS');
      expect(letter).toContain(response);
    });

    it('should include property address', () => {
      const letter = generateApprovalLetter(response, mockDealContext);

      expect(letter).toContain(mockDealContext.propertyAddress);
    });

    it('should include standard contingencies', () => {
      const letter = generateApprovalLetter(response, mockDealContext);

      expect(letter).toContain('contingent upon');
      expect(letter).toContain('Satisfactory completion of all conditions');
      expect(letter).toContain('Clear title to the property');
    });

    it('should handle missing optional fields in letter', () => {
      const minimalContext: DealContext = {
        dealId: 1,
        loanNumber: 'LN-001',
        borrowerName: 'Jane Doe',
        loanAmount: 100000,
        loanRate: 6.5,
        loanTerm: 240,
        dealStage: 'application',
        dealStatus: 'active',
      };

      const letter = generateApprovalLetter(response, minimalContext);

      expect(letter).toContain('Jane Doe');
      expect(letter).toContain('LN-001');
      expect(letter).toContain('$100,000');
      expect(letter).not.toContain('undefined');
    });
  });
});
