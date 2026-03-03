import { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

export interface HelpTopic {
  id: string;
  title: string;
  description: string;
  content: string;
  tips?: string[];
  examples?: string[];
}

interface ContextualHelpProps {
  topic: HelpTopic;
  variant?: 'icon' | 'button' | 'inline';
}

/**
 * Contextual help component for admin pages
 * Provides help modals, tooltips, and inline documentation
 */
export function ContextualHelp({ topic, variant = 'icon' }: ContextualHelpProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (variant === 'icon') {
    return (
      <>
        <button
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center justify-center w-5 h-5 text-gray-400 hover:text-gray-600 transition-colors"
          title={topic.title}
        >
          <HelpCircle className="w-4 h-4" />
        </button>
        <HelpDialog open={isOpen} onOpenChange={setIsOpen} topic={topic} />
      </>
    );
  }

  if (variant === 'button') {
    return (
      <>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsOpen(true)}
          className="gap-2"
        >
          <HelpCircle className="w-4 h-4" />
          Help
        </Button>
        <HelpDialog open={isOpen} onOpenChange={setIsOpen} topic={topic} />
      </>
    );
  }

  return (
    <>
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex gap-3">
          <HelpCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="font-semibold text-blue-900 mb-1">{topic.title}</h3>
            <p className="text-sm text-blue-800 mb-3">{topic.description}</p>
            <p className="text-sm text-blue-700 mb-3">{topic.content}</p>
            {topic.tips && topic.tips.length > 0 && (
              <div className="mb-3">
                <p className="text-xs font-semibold text-blue-900 mb-1">Tips:</p>
                <ul className="text-xs text-blue-800 space-y-1">
                  {topic.tips.map((tip, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="text-blue-600">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {topic.examples && topic.examples.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-blue-900 mb-1">Examples:</p>
                <ul className="text-xs text-blue-800 space-y-1">
                  {topic.examples.map((example, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="text-blue-600">→</span>
                      <span>{example}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="text-blue-600 hover:text-blue-900 flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
}

interface HelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topic: HelpTopic;
}

function HelpDialog({ open, onOpenChange, topic }: HelpDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-blue-600" />
            {topic.title}
          </DialogTitle>
          <DialogDescription>{topic.description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <h4 className="font-semibold text-sm mb-2">Overview</h4>
            <p className="text-sm text-gray-700">{topic.content}</p>
          </div>

          {topic.tips && topic.tips.length > 0 && (
            <div>
              <h4 className="font-semibold text-sm mb-2">Tips & Best Practices</h4>
              <ul className="space-y-2">
                {topic.tips.map((tip, idx) => (
                  <li key={idx} className="flex gap-3">
                    <span className="text-blue-600 font-bold text-sm">•</span>
                    <span className="text-sm text-gray-700">{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {topic.examples && topic.examples.length > 0 && (
            <div>
              <h4 className="font-semibold text-sm mb-2">Examples</h4>
              <ul className="space-y-2">
                {topic.examples.map((example, idx) => (
                  <li key={idx} className="flex gap-3">
                    <span className="text-green-600 font-bold text-sm">→</span>
                    <span className="text-sm text-gray-700">{example}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Pre-defined help topics for rule management pages
export const HELP_TOPICS = {
  ruleManagement: {
    id: 'rule-management',
    title: 'Rule Management Dashboard',
    description: 'Manage underwriting rules and monitor their performance',
    content: 'The Rule Management Dashboard provides a centralized interface for creating, editing, and monitoring underwriting rules. Rules are evaluated in priority order, and the first matching rule determines the underwriting decision.',
    tips: [
      'Rules are evaluated in priority order - reorder rules to change evaluation sequence',
      'Use rule testing to validate changes before deployment',
      'Monitor rule performance metrics to identify optimization opportunities',
      'Create rule templates for quick configuration of common scenarios',
    ],
    examples: [
      'Create a "Conservative" template with strict approval criteria for risk management',
      'Test a new rule against 100 sample applications before deployment',
      'Compare rule versions to understand what changed between deployments',
    ],
  },
  alertSettings: {
    id: 'alert-settings',
    title: 'Alert Threshold Settings',
    description: 'Configure performance thresholds for automated alerts',
    content: 'Alert thresholds determine when the system triggers notifications for operational issues. Set appropriate thresholds based on your business requirements and historical performance data.',
    tips: [
      'Approval Rate: Set minimum acceptable approval rate (typically 70-85%)',
      'Error Rate: Set maximum acceptable error rate (typically 2-5%)',
      'Processing Time: Set maximum acceptable processing time per application',
      'Throughput: Set minimum acceptable application processing rate',
    ],
    examples: [
      'Set approval rate minimum to 80% to ensure consistent lending standards',
      'Set error rate maximum to 3% to catch processing issues early',
      'Set processing time maximum to 30 seconds for real-time decision making',
    ],
  },
  rulePerformance: {
    id: 'rule-performance',
    title: 'Rule Performance Analytics',
    description: 'Monitor rule effectiveness and identify optimization opportunities',
    content: 'Rule performance analytics show how well each rule is performing in production. Use these metrics to identify rules that may need adjustment or replacement.',
    tips: [
      'Compare approval rates across rules to identify outliers',
      'Track processing time trends to detect performance degradation',
      'Review false positive rates to improve rule accuracy',
      'Use recommendations to guide rule optimization efforts',
    ],
    examples: [
      'Identify a rule with 95% approval rate but high false positive rate',
      'Compare performance before and after a rule deployment',
      'Track how processing time changes with rule complexity',
    ],
  },
  deploymentMonitoring: {
    id: 'deployment-monitoring',
    title: 'Deployment Monitoring',
    description: 'Monitor active rule deployments and perform rollbacks if needed',
    content: 'Deployment monitoring provides real-time visibility into how deployed rules are performing. You can monitor key metrics and perform rollbacks within 24 hours if issues are detected.',
    tips: [
      'Monitor approval rate trends during deployment',
      'Watch for sudden changes in error rates or processing times',
      'Use rollback feature within 24-hour window if issues occur',
      'Compare pre and post-deployment metrics to validate changes',
    ],
    examples: [
      'Detect approval rate drop from 85% to 60% and initiate rollback',
      'Monitor error rate spike and investigate rule condition conflicts',
      'Compare processing time before and after deployment',
    ],
  },
};
