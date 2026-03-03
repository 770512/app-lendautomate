import { router, protectedProcedure, adminProcedure } from '../_core/trpc';
import { z } from 'zod';

/**
 * Rule Versioning Router
 * 
 * Manages rule version history with:
 * - Version tracking and snapshots
 * - Version comparison
 * - Restore to previous versions
 * - Change annotations
 */

interface RuleVersion {
  versionId: string;
  ruleId: string;
  ruleName: string;
  versionNumber: number;
  createdAt: number;
  createdBy: string;
  createdByName: string;
  changeDescription: string;
  ruleData: any;
  isActive: boolean;
  changeType: 'create' | 'update' | 'delete' | 'restore';
  tags: string[];
  notes: string;
}

interface VersionComparison {
  versionId1: string;
  versionId2: string;
  changes: Array<{
    field: string;
    oldValue: any;
    newValue: any;
    changeType: 'added' | 'removed' | 'modified';
  }>;
  summary: string;
}

export const ruleVersioningRouter = router({
  /**
   * Create a new version snapshot
   */
  createVersion: adminProcedure
    .input(
      z.object({
        ruleId: z.string(),
        ruleName: z.string(),
        ruleData: z.any(),
        changeDescription: z.string(),
        changeType: z.enum(['create', 'update', 'delete', 'restore']),
        tags: z.array(z.string()).optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        // Get current version number
        const existingVersions = await ctx.db.query.ruleVersions.findMany({
          where: (v, { eq }) => eq(v.ruleId, input.ruleId),
          orderBy: (v, { desc }) => desc(v.versionNumber),
          limit: 1,
        });

        const nextVersionNumber = existingVersions.length > 0 ? existingVersions[0].versionNumber + 1 : 1;
        const versionId = `version_${input.ruleId}_${nextVersionNumber}`;

        const version: RuleVersion = {
          versionId,
          ruleId: input.ruleId,
          ruleName: input.ruleName,
          versionNumber: nextVersionNumber,
          createdAt: Date.now(),
          createdBy: ctx.user.id,
          createdByName: ctx.user.name || 'Admin',
          changeDescription: input.changeDescription,
          ruleData: input.ruleData,
          isActive: true,
          changeType: input.changeType,
          tags: input.tags || [],
          notes: input.notes || '',
        };

        // Save to database
        await ctx.db.insert(ruleVersions).values({
          id: version.versionId,
          ruleId: version.ruleId,
          ruleName: version.ruleName,
          versionNumber: version.versionNumber,
          createdAt: new Date(version.createdAt),
          createdBy: version.createdBy,
          createdByName: version.createdByName,
          changeDescription: version.changeDescription,
          ruleData: JSON.stringify(version.ruleData),
          isActive: version.isActive,
          changeType: version.changeType,
          tags: JSON.stringify(version.tags),
          notes: version.notes,
        });

        return { success: true, versionId };
      } catch (error) {
        console.error('Error creating version:', error);
        return { success: false, error: 'Failed to create version' };
      }
    }),

  /**
   * Get all versions of a rule
   */
  getRuleVersions: adminProcedure
    .input(z.object({ ruleId: z.string() }))
    .query(async ({ ctx, input }) => {
      try {
        const versions = await ctx.db.query.ruleVersions.findMany({
          where: (v, { eq }) => eq(v.ruleId, input.ruleId),
          orderBy: (v, { desc }) => desc(v.versionNumber),
        });

        return versions.map((v) => ({
          ...v,
          ruleData: JSON.parse(v.ruleData || '{}'),
          tags: JSON.parse(v.tags || '[]'),
        }));
      } catch (error) {
        console.error('Error fetching rule versions:', error);
        return [];
      }
    }),

  /**
   * Get specific version details
   */
  getVersion: adminProcedure
    .input(z.object({ versionId: z.string() }))
    .query(async ({ ctx, input }) => {
      try {
        const version = await ctx.db.query.ruleVersions.findFirst({
          where: (v, { eq }) => eq(v.id, input.versionId),
        });

        if (!version) {
          return null;
        }

        return {
          ...version,
          ruleData: JSON.parse(version.ruleData || '{}'),
          tags: JSON.parse(version.tags || '[]'),
        };
      } catch (error) {
        console.error('Error fetching version:', error);
        return null;
      }
    }),

  /**
   * Compare two versions
   */
  compareVersions: adminProcedure
    .input(z.object({ versionId1: z.string(), versionId2: z.string() }))
    .query(async ({ ctx, input }) => {
      try {
        const version1 = await ctx.db.query.ruleVersions.findFirst({
          where: (v, { eq }) => eq(v.id, input.versionId1),
        });

        const version2 = await ctx.db.query.ruleVersions.findFirst({
          where: (v, { eq }) => eq(v.id, input.versionId2),
        });

        if (!version1 || !version2) {
          return null;
        }

        const data1 = JSON.parse(version1.ruleData || '{}');
        const data2 = JSON.parse(version2.ruleData || '{}');

        const changes = detectChanges(data1, data2);

        return {
          versionId1: input.versionId1,
          versionId2: input.versionId2,
          changes,
          summary: generateComparisonSummary(changes),
        };
      } catch (error) {
        console.error('Error comparing versions:', error);
        return null;
      }
    }),

  /**
   * Restore to a previous version
   */
  restoreVersion: adminProcedure
    .input(z.object({ versionId: z.string(), reason: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const version = await ctx.db.query.ruleVersions.findFirst({
          where: (v, { eq }) => eq(v.id, input.versionId),
        });

        if (!version) {
          return { success: false, error: 'Version not found' };
        }

        const ruleData = JSON.parse(version.ruleData || '{}');

        // Update the actual rule
        await ctx.db
          .update(underwritingRules)
          .set(ruleData)
          .where((r, { eq }) => eq(r.id, version.ruleId));

        // Create a new version for the restore
        const nextVersionNumber = version.versionNumber + 1;
        const newVersionId = `version_${version.ruleId}_${nextVersionNumber}`;

        await ctx.db.insert(ruleVersions).values({
          id: newVersionId,
          ruleId: version.ruleId,
          ruleName: version.ruleName,
          versionNumber: nextVersionNumber,
          createdAt: new Date(),
          createdBy: ctx.user.id,
          createdByName: ctx.user.name || 'Admin',
          changeDescription: `Restored to version ${version.versionNumber}`,
          ruleData: JSON.stringify(ruleData),
          isActive: true,
          changeType: 'restore',
          tags: JSON.stringify(['restored']),
          notes: input.reason || '',
        });

        // Log audit trail
        await logAuditTrail({
          action: 'rule_version_restored',
          ruleId: version.ruleId,
          fromVersion: version.versionNumber,
          toVersion: nextVersionNumber,
          userId: ctx.user.id,
          reason: input.reason,
          timestamp: Date.now(),
        });

        return { success: true, newVersionId };
      } catch (error) {
        console.error('Error restoring version:', error);
        return { success: false, error: 'Failed to restore version' };
      }
    }),

  /**
   * Get version history timeline
   */
  getVersionTimeline: adminProcedure
    .input(z.object({ ruleId: z.string() }))
    .query(async ({ ctx, input }) => {
      try {
        const versions = await ctx.db.query.ruleVersions.findMany({
          where: (v, { eq }) => eq(v.ruleId, input.ruleId),
          orderBy: (v, { asc }) => asc(v.versionNumber),
        });

        return versions.map((v) => ({
          versionId: v.id,
          versionNumber: v.versionNumber,
          createdAt: new Date(v.createdAt).getTime(),
          createdBy: v.createdByName,
          changeDescription: v.changeDescription,
          changeType: v.changeType,
          tags: JSON.parse(v.tags || '[]'),
        }));
      } catch (error) {
        console.error('Error fetching version timeline:', error);
        return [];
      }
    }),

  /**
   * Tag a version
   */
  tagVersion: adminProcedure
    .input(z.object({ versionId: z.string(), tag: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const version = await ctx.db.query.ruleVersions.findFirst({
          where: (v, { eq }) => eq(v.id, input.versionId),
        });

        if (!version) {
          return { success: false, error: 'Version not found' };
        }

        const tags = JSON.parse(version.tags || '[]');
        if (!tags.includes(input.tag)) {
          tags.push(input.tag);
        }

        await ctx.db
          .update(ruleVersions)
          .set({ tags: JSON.stringify(tags) })
          .where((v, { eq }) => eq(v.id, input.versionId));

        return { success: true };
      } catch (error) {
        console.error('Error tagging version:', error);
        return { success: false, error: 'Failed to tag version' };
      }
    }),

  /**
   * Get versions by tag
   */
  getVersionsByTag: adminProcedure
    .input(z.object({ tag: z.string() }))
    .query(async ({ ctx, input }) => {
      try {
        const versions = await ctx.db.query.ruleVersions.findMany();

        return versions
          .filter((v) => {
            const tags = JSON.parse(v.tags || '[]');
            return tags.includes(input.tag);
          })
          .map((v) => ({
            ...v,
            ruleData: JSON.parse(v.ruleData || '{}'),
            tags: JSON.parse(v.tags || '[]'),
          }));
      } catch (error) {
        console.error('Error fetching versions by tag:', error);
        return [];
      }
    }),

  /**
   * Get version statistics
   */
  getVersionStats: adminProcedure.query(async ({ ctx }) => {
    try {
      const versions = await ctx.db.query.ruleVersions.findMany();

      const stats = {
        totalVersions: versions.length,
        totalRules: new Set(versions.map((v) => v.ruleId)).size,
        changeTypes: {
          create: versions.filter((v) => v.changeType === 'create').length,
          update: versions.filter((v) => v.changeType === 'update').length,
          delete: versions.filter((v) => v.changeType === 'delete').length,
          restore: versions.filter((v) => v.changeType === 'restore').length,
        },
        avgVersionsPerRule: Math.round(versions.length / new Set(versions.map((v) => v.ruleId)).size),
      };

      return stats;
    } catch (error) {
      console.error('Error fetching version stats:', error);
      return {
        totalVersions: 0,
        totalRules: 0,
        changeTypes: { create: 0, update: 0, delete: 0, restore: 0 },
        avgVersionsPerRule: 0,
      };
    }
  }),
});

/**
 * Helper: Detect changes between two versions
 */
function detectChanges(oldData: any, newData: any): any[] {
  const changes = [];
  const allKeys = new Set([...Object.keys(oldData), ...Object.keys(newData)]);

  for (const key of allKeys) {
    if (!(key in oldData)) {
      changes.push({
        field: key,
        oldValue: undefined,
        newValue: newData[key],
        changeType: 'added',
      });
    } else if (!(key in newData)) {
      changes.push({
        field: key,
        oldValue: oldData[key],
        newValue: undefined,
        changeType: 'removed',
      });
    } else if (JSON.stringify(oldData[key]) !== JSON.stringify(newData[key])) {
      changes.push({
        field: key,
        oldValue: oldData[key],
        newValue: newData[key],
        changeType: 'modified',
      });
    }
  }

  return changes;
}

/**
 * Helper: Generate comparison summary
 */
function generateComparisonSummary(changes: any[]): string {
  const added = changes.filter((c) => c.changeType === 'added').length;
  const removed = changes.filter((c) => c.changeType === 'removed').length;
  const modified = changes.filter((c) => c.changeType === 'modified').length;

  return `${modified} fields modified, ${added} fields added, ${removed} fields removed`;
}

/**
 * Helper: Log audit trail
 */
async function logAuditTrail(event: any) {
  console.log(`Audit: ${event.action}`, event);
}
