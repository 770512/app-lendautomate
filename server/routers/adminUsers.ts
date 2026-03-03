import { z } from 'zod';
import { protectedProcedure, router } from '../_core/trpc';
import { TRPCError } from '@trpc/server';

// Admin-only procedure wrapper
const adminProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (ctx.user.role !== 'admin') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
  }
  return next({ ctx });
});

export const adminUsersRouter = router({
  // Get all users with pagination and search
  getAllUsers: adminProcedure
    .input(
      z.object({
        skip: z.number().default(0),
        take: z.number().default(10),
        search: z.string().optional(),
        role: z.enum(['admin', 'user']).optional(),
      })
    )
    .query(async ({ input }) => {
      // Mock implementation - replace with actual database query
      const mockUsers = [
        {
          id: '1',
          email: 'admin@lendautomate.com',
          name: 'Admin User',
          role: 'admin' as const,
          createdAt: new Date('2025-01-01'),
          lastLogin: new Date(),
        },
        {
          id: '2',
          email: 'user@lendautomate.com',
          name: 'Regular User',
          role: 'user' as const,
          createdAt: new Date('2025-02-01'),
          lastLogin: new Date(Date.now() - 86400000),
        },
      ];

      let filtered = mockUsers;
      if (input.search) {
        filtered = filtered.filter(
          (u) =>
            u.email.toLowerCase().includes(input.search!.toLowerCase()) ||
            u.name.toLowerCase().includes(input.search!.toLowerCase())
        );
      }
      if (input.role) {
        filtered = filtered.filter((u) => u.role === input.role);
      }

      return {
        users: filtered.slice(input.skip, input.skip + input.take),
        total: filtered.length,
      };
    }),

  // Get single user
  getUser: adminProcedure.input(z.string()).query(async ({ input }) => {
    // Mock implementation
    return {
      id: input,
      email: 'user@example.com',
      name: 'User Name',
      role: 'user' as const,
      createdAt: new Date(),
      lastLogin: new Date(),
    };
  }),

  // Create user
  createUser: adminProcedure
    .input(
      z.object({
        email: z.string().email(),
        name: z.string(),
        role: z.enum(['admin', 'user']),
      })
    )
    .mutation(async ({ input }) => {
      // Mock implementation - replace with actual database insert
      return {
        id: Date.now().toString(),
        ...input,
        createdAt: new Date(),
      };
    }),

  // Update user
  updateUser: adminProcedure
    .input(
      z.object({
        id: z.string(),
        email: z.string().email().optional(),
        name: z.string().optional(),
        role: z.enum(['admin', 'user']).optional(),
      })
    )
    .mutation(async ({ input }) => {
      // Mock implementation
      return {
        id: input.id,
        email: input.email || 'user@example.com',
        name: input.name || 'User Name',
        role: input.role || 'user',
        createdAt: new Date(),
      };
    }),

  // Delete user
  deleteUser: adminProcedure.input(z.string()).mutation(async ({ input }) => {
    // Mock implementation
    return { success: true, deletedId: input };
  }),

  // Get user statistics
  getUserStats: adminProcedure.query(async () => {
    return {
      totalUsers: 2,
      adminCount: 1,
      userCount: 1,
      newUsersThisMonth: 1,
      activeUsersThisWeek: 2,
    };
  }),

  // Get pending user invitations
  getPendingInvitations: adminProcedure.query(async () => {
    return [
      {
        id: '1',
        email: 'newuser@example.com',
        invitedAt: new Date(Date.now() - 86400000),
        expiresAt: new Date(Date.now() + 604800000),
        status: 'pending' as const,
      },
    ];
  }),

  // Send user invitation
  sendInvitation: adminProcedure
    .input(
      z.object({
        email: z.string().email(),
        role: z.enum(['admin', 'user']),
      })
    )
    .mutation(async ({ input }) => {
      return {
        id: Date.now().toString(),
        ...input,
        invitedAt: new Date(),
        expiresAt: new Date(Date.now() + 604800000),
        status: 'pending' as const,
      };
    }),
});
