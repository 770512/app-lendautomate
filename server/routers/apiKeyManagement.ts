import { z } from 'zod';
import { protectedProcedure, router } from '../_core/trpc';
import { TRPCError } from '@trpc/server';

const adminProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (ctx.user.role !== 'admin') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
  }
  return next({ ctx });
});

export const apiKeyManagementRouter = router({
  // Get all API keys (masked)
  getAllAPIKeys: adminProcedure
    .input(
      z.object({
        service: z.string().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .query(async () => {
      // Mock implementation
      return [
        {
          id: '1',
          name: 'Stripe Production',
          service: 'stripe',
          maskedKey: 'sk_live_****...cdef',
          createdAt: new Date('2025-01-15'),
          lastUsed: new Date(),
          isActive: true,
          lastRotated: new Date('2025-02-01'),
        },
        {
          id: '2',
          name: 'Freddie Mac API',
          service: 'freddie-mac',
          maskedKey: 'fmac_prod_****...890',
          createdAt: new Date('2025-02-01'),
          lastUsed: new Date(Date.now() - 86400000),
          isActive: true,
          lastRotated: new Date('2025-02-15'),
        },
      ];
    }),

  // Get single API key (full key - sensitive)
  getAPIKey: adminProcedure.input(z.string()).query(async ({ input }) => {
    // Mock implementation - in production, decrypt from secure storage
    return {
      id: input,
      name: 'Stripe Production',
      service: 'stripe',
      key: 'sk_live_51234567890abcdef',
      maskedKey: 'sk_live_****...cdef',
      createdAt: new Date(),
      isActive: true,
    };
  }),

  // Create API key
  createAPIKey: adminProcedure
    .input(
      z.object({
        name: z.string(),
        service: z.enum(['stripe', 'freddie-mac', 'fannie-mae', 'custom']),
        key: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Mock implementation - encrypt and store key
      const maskedKey = `${input.key.substring(0, 10)}****...${input.key.substring(input.key.length - 4)}`;
      return {
        id: Date.now().toString(),
        ...input,
        maskedKey,
        createdAt: new Date(),
        isActive: true,
      };
    }),

  // Update API key metadata
  updateAPIKey: adminProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        id: input.id,
        name: input.name || 'API Key',
        isActive: input.isActive !== undefined ? input.isActive : true,
        updatedAt: new Date(),
      };
    }),

  // Rotate API key (generate new, deactivate old)
  rotateAPIKey: adminProcedure
    .input(
      z.object({
        id: z.string(),
        newKey: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Mock implementation
      return {
        id: input.id,
        newKey: input.newKey,
        maskedKey: `${input.newKey.substring(0, 10)}****...${input.newKey.substring(input.newKey.length - 4)}`,
        rotatedAt: new Date(),
        previousKeyDeactivated: true,
      };
    }),

  // Delete API key
  deleteAPIKey: adminProcedure.input(z.string()).mutation(async ({ input }) => {
    return { success: true, deletedId: input };
  }),

  // Get API key usage statistics
  getAPIKeyStats: adminProcedure.query(async () => {
    return {
      totalKeys: 2,
      activeKeys: 2,
      inactiveKeys: 0,
      keysRotatedThisMonth: 1,
      servicesConfigured: ['stripe', 'freddie-mac'],
    };
  }),

  // Test API key connectivity
  testAPIKey: adminProcedure
    .input(
      z.object({
        id: z.string(),
        service: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      // Mock implementation - attempt connection to external service
      return {
        success: true,
        service: input.service,
        responseTime: 245,
        status: 'connected',
        message: 'API key is valid and service is reachable',
      };
    }),

  // Get API key audit log
  getAPIKeyAuditLog: adminProcedure
    .input(
      z.object({
        keyId: z.string().optional(),
        limit: z.number().default(20),
      })
    )
    .query(async ({ input }) => {
      // Mock implementation
      return [
        {
          id: '1',
          keyId: input.keyId,
          action: 'created',
          admin: 'admin@example.com',
          timestamp: new Date(Date.now() - 86400000),
          ipAddress: '192.168.1.1',
        },
        {
          id: '2',
          keyId: input.keyId,
          action: 'tested',
          admin: 'admin@example.com',
          timestamp: new Date(),
          ipAddress: '192.168.1.1',
        },
      ];
    }),

  // Export API key configuration (without actual keys)
  exportAPIKeyConfig: adminProcedure.query(async () => {
    return {
      data: 'Name,Service,Created,Active,LastUsed\nStripe Production,stripe,2025-01-15,true,2025-03-03',
      filename: `api-keys-config-${new Date().toISOString().split('T')[0]}.csv`,
    };
  }),

  // Validate API key format
  validateAPIKeyFormat: adminProcedure
    .input(
      z.object({
        key: z.string(),
        service: z.enum(['stripe', 'freddie-mac', 'fannie-mae', 'custom']),
      })
    )
    .query(async ({ input }) => {
      // Mock validation logic
      const isValid = input.key.length > 10;
      return {
        isValid,
        message: isValid ? 'API key format is valid' : 'API key format is invalid',
        service: input.service,
      };
    }),
});
