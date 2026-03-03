import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';

/**
 * Rule Conflict Detection Router
 * 
 * Detects overlapping rules, dead zones, and contradictions
 * to help admins maintain consistent underwriting logic
 */

interface RuleCondition {
  field: string;
  operator: 'eq' | 'lt' | 'lte' | 'gt' | 'gte' | 'between' | 'in';
  value: any;
}

interface Rule {
  id: string;
  name: string;
  conditions: RuleCondition[];
  priority: number;
  active: boolean;
}

interface RuleConflict {
  ruleId1: string;
  ruleId2: string;
  ruleName1: string;
  ruleName2: string;
  conflictType: 'overlap' | 'dead_zone' | 'contradiction';
  severity: 'low' | 'medium' | 'high';
  description: string;
  affectedConditions: string[];
}

export const ruleConflictDetectionRouter = router({
  /**
   * Detect all conflicts in current rule set
   */
  detectConflicts: protectedProcedure.query(async ({ ctx }) => {
    try {
      // Get all active rules from database
      const rules = await ctx.db.query.underwritingRules.findMany({
        where: (rule, { eq }) => eq(rule.active, true),
      });

      const conflicts: RuleConflict[] = [];

      // Check each pair of rules for conflicts
      for (let i = 0; i < rules.length; i++) {
        for (let j = i + 1; j < rules.length; j++) {
          const rule1 = rules[i];
          const rule2 = rules[j];

          const pairConflicts = detectPairConflicts(rule1, rule2);
          conflicts.push(...pairConflicts);
        }
      }

      // Check for dead zones (gaps in coverage)
      const deadZones = detectDeadZones(rules);
      conflicts.push(...deadZones);

      return {
        conflicts,
        totalConflicts: conflicts.length,
        highSeverity: conflicts.filter((c) => c.severity === 'high').length,
        mediumSeverity: conflicts.filter((c) => c.severity === 'medium').length,
        lowSeverity: conflicts.filter((c) => c.severity === 'low').length,
      };
    } catch (error) {
      console.error('Error detecting conflicts:', error);
      return {
        conflicts: [],
        totalConflicts: 0,
        highSeverity: 0,
        mediumSeverity: 0,
        lowSeverity: 0,
      };
    }
  }),

  /**
   * Detect conflicts between two specific rules
   */
  detectPairConflicts: protectedProcedure
    .input(z.object({ ruleId1: z.string(), ruleId2: z.string() }))
    .query(async ({ ctx, input }) => {
      try {
        const rule1 = await ctx.db.query.underwritingRules.findFirst({
          where: (rule, { eq }) => eq(rule.id, input.ruleId1),
        });

        const rule2 = await ctx.db.query.underwritingRules.findFirst({
          where: (rule, { eq }) => eq(rule.id, input.ruleId2),
        });

        if (!rule1 || !rule2) {
          return { conflicts: [] };
        }

        const conflicts = detectPairConflicts(rule1, rule2);
        return { conflicts };
      } catch (error) {
        console.error('Error detecting pair conflicts:', error);
        return { conflicts: [] };
      }
    }),

  /**
   * Validate rule conditions for consistency
   */
  validateRule: protectedProcedure
    .input(z.object({ ruleId: z.string() }))
    .query(async ({ ctx, input }) => {
      try {
        const rule = await ctx.db.query.underwritingRules.findFirst({
          where: (r, { eq }) => eq(r.id, input.ruleId),
        });

        if (!rule) {
          return { valid: false, errors: ['Rule not found'] };
        }

        const errors: string[] = [];

        // Validate condition ranges
        const conditions = JSON.parse(rule.conditions as string || '[]');
        for (const condition of conditions) {
          if (condition.operator === 'between' && condition.value) {
            if (condition.value.min >= condition.value.max) {
              errors.push(`Invalid range for ${condition.field}: min must be less than max`);
            }
          }
        }

        return {
          valid: errors.length === 0,
          errors,
          warnings: [],
        };
      } catch (error) {
        console.error('Error validating rule:', error);
        return { valid: false, errors: ['Validation error'] };
      }
    }),

  /**
   * Get conflict resolution suggestions
   */
  getResolutionSuggestions: protectedProcedure
    .input(z.object({ conflictId: z.string() }))
    .query(async () => {
      try {
        // Return suggestions for resolving the conflict
        return {
          suggestions: [
            {
              id: 'adjust_priority',
              title: 'Adjust Rule Priority',
              description: 'Reorder rules so more specific rules are evaluated first',
              action: 'Reorder rules in priority queue',
            },
            {
              id: 'refine_conditions',
              title: 'Refine Conditions',
              description: 'Adjust condition ranges to eliminate overlap',
              action: 'Edit rule conditions',
            },
            {
              id: 'split_rule',
              title: 'Split Rule',
              description: 'Split one rule into multiple more specific rules',
              action: 'Create new rules with refined conditions',
            },
            {
              id: 'merge_rules',
              title: 'Merge Rules',
              description: 'Combine similar rules to eliminate redundancy',
              action: 'Merge rules with similar logic',
            },
          ],
        };
      } catch (error) {
        console.error('Error getting resolution suggestions:', error);
        return { suggestions: [] };
      }
    }),

  /**
   * Simulate rule evaluation to detect dead zones
   */
  simulateRuleEvaluation: protectedProcedure
    .input(
      z.object({
        riskScore: z.number().min(0).max(100),
        creditScore: z.number().min(300).max(850),
        loanAmount: z.number().positive(),
      })
    )
    .query(async ({ ctx, input }) => {
      try {
        const rules = await ctx.db.query.underwritingRules.findMany({
          where: (rule, { eq }) => eq(rule.active, true),
        });

        let matchedRule = null;
        let evaluationPath = [];

        for (const rule of rules) {
          const conditions = JSON.parse(rule.conditions as string || '[]');
          const matches = evaluateConditions(conditions, input);

          evaluationPath.push({
            ruleId: rule.id,
            ruleName: rule.name,
            matched: matches,
          });

          if (matches) {
            matchedRule = rule;
            break;
          }
        }

        return {
          matchedRule: matchedRule ? { id: matchedRule.id, name: matchedRule.name } : null,
          evaluationPath,
          hasDeadZone: !matchedRule,
        };
      } catch (error) {
        console.error('Error simulating rule evaluation:', error);
        return {
          matchedRule: null,
          evaluationPath: [],
          hasDeadZone: true,
        };
      }
    }),
});

/**
 * Helper: Detect conflicts between two rules
 */
function detectPairConflicts(rule1: any, rule2: any): RuleConflict[] {
  const conflicts: RuleConflict[] = [];

  const conditions1 = JSON.parse(rule1.conditions as string || '[]');
  const conditions2 = JSON.parse(rule2.conditions as string || '[]');

  // Check for overlapping conditions
  const overlap = checkOverlap(conditions1, conditions2);
  if (overlap.hasOverlap) {
    conflicts.push({
      ruleId1: rule1.id,
      ruleId2: rule2.id,
      ruleName1: rule1.name,
      ruleName2: rule2.name,
      conflictType: 'overlap',
      severity: overlap.severity,
      description: `Rules overlap on conditions: ${overlap.fields.join(', ')}. Both may match the same application.`,
      affectedConditions: overlap.fields,
    });
  }

  // Check for contradictions
  const contradiction = checkContradiction(conditions1, conditions2);
  if (contradiction.hasContradiction) {
    conflicts.push({
      ruleId1: rule1.id,
      ruleId2: rule2.id,
      ruleName1: rule1.name,
      ruleName2: rule2.name,
      conflictType: 'contradiction',
      severity: 'high',
      description: `Rules have contradictory conditions on ${contradiction.fields.join(', ')}. One rule may never match.`,
      affectedConditions: contradiction.fields,
    });
  }

  return conflicts;
}

/**
 * Helper: Detect dead zones (gaps in rule coverage)
 */
function detectDeadZones(rules: any[]): RuleConflict[] {
  const conflicts: RuleConflict[] = [];

  // Test various scenarios to find gaps
  const testScenarios = [
    { riskScore: 15, creditScore: 750, loanAmount: 100000 },
    { riskScore: 50, creditScore: 650, loanAmount: 250000 },
    { riskScore: 85, creditScore: 550, loanAmount: 500000 },
  ];

  for (const scenario of testScenarios) {
    let matched = false;
    for (const rule of rules) {
      const conditions = JSON.parse(rule.conditions as string || '[]');
      if (evaluateConditions(conditions, scenario)) {
        matched = true;
        break;
      }
    }

    if (!matched) {
      conflicts.push({
        ruleId1: 'system',
        ruleId2: 'system',
        ruleName1: 'Rule Coverage',
        ruleName2: 'Dead Zone',
        conflictType: 'dead_zone',
        severity: 'medium',
        description: `Dead zone detected: No rule matches risk=${scenario.riskScore}, credit=${scenario.creditScore}, amount=${scenario.loanAmount}`,
        affectedConditions: [],
      });
    }
  }

  return conflicts;
}

/**
 * Helper: Check if two condition sets overlap
 */
function checkOverlap(
  conditions1: RuleCondition[],
  conditions2: RuleCondition[]
): { hasOverlap: boolean; severity: 'low' | 'medium' | 'high'; fields: string[] } {
  const overlappingFields: string[] = [];

  for (const cond1 of conditions1) {
    for (const cond2 of conditions2) {
      if (cond1.field === cond2.field && rangesOverlap(cond1, cond2)) {
        overlappingFields.push(cond1.field);
      }
    }
  }

  return {
    hasOverlap: overlappingFields.length > 0,
    severity: overlappingFields.length > 2 ? 'high' : overlappingFields.length > 1 ? 'medium' : 'low',
    fields: overlappingFields,
  };
}

/**
 * Helper: Check if two condition sets contradict
 */
function checkContradiction(
  conditions1: RuleCondition[],
  conditions2: RuleCondition[]
): { hasContradiction: boolean; fields: string[] } {
  const contradictingFields: string[] = [];

  for (const cond1 of conditions1) {
    for (const cond2 of conditions2) {
      if (cond1.field === cond2.field && rangesContradict(cond1, cond2)) {
        contradictingFields.push(cond1.field);
      }
    }
  }

  return {
    hasContradiction: contradictingFields.length > 0,
    fields: contradictingFields,
  };
}

/**
 * Helper: Check if two ranges overlap
 */
function rangesOverlap(cond1: RuleCondition, cond2: RuleCondition): boolean {
  if (cond1.operator === 'between' && cond2.operator === 'between') {
    return !(cond1.value.max < cond2.value.min || cond2.value.max < cond1.value.min);
  }
  if (cond1.operator === 'gte' && cond2.operator === 'lte') {
    return cond1.value <= cond2.value;
  }
  return true; // Conservative: assume overlap if can't determine
}

/**
 * Helper: Check if two ranges contradict
 */
function rangesContradict(cond1: RuleCondition, cond2: RuleCondition): boolean {
  if (cond1.operator === 'gt' && cond2.operator === 'lt') {
    return cond1.value >= cond2.value;
  }
  if (cond1.operator === 'gte' && cond2.operator === 'lt') {
    return cond1.value >= cond2.value;
  }
  return false;
}

/**
 * Helper: Evaluate conditions against a scenario
 */
function evaluateConditions(conditions: RuleCondition[], scenario: any): boolean {
  return conditions.every((condition) => {
    const value = scenario[condition.field];
    if (value === undefined) return false;

    switch (condition.operator) {
      case 'eq':
        return value === condition.value;
      case 'lt':
        return value < condition.value;
      case 'lte':
        return value <= condition.value;
      case 'gt':
        return value > condition.value;
      case 'gte':
        return value >= condition.value;
      case 'between':
        return value >= condition.value.min && value <= condition.value.max;
      case 'in':
        return condition.value.includes(value);
      default:
        return false;
    }
  });
}
