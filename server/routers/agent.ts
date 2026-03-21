/**
 * Agentic Workflow Engine Router
 * Sprints 254-264
 */
import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  agentWorkflow,
  agentWorkflowRun,
  agentWorkflowStepLog,
  deals,
} from "../../drizzle/schema";
import { invokeLLM } from "../_core/llm";
import { notifyOwner } from "../_core/notification";

// ─── Sprint 254: createWorkflow ───────────────────────────────────────────────
// Sprint 254: create a new workflow definition for the tenant.
const createWorkflow = protectedProcedure
  .input(
    z.object({
      name: z.string().min(1),
      description: z.string().optional(),
      triggerType: z
        .enum(["manual", "deal_created", "loan_funded", "payment_received", "document_uploaded", "custom"])
        .default("manual"),
      triggerConfig: z.record(z.unknown()).optional(),
      steps: z.array(z.record(z.unknown())).default([]),
    })
  )
  .mutation(async ({ ctx, input }) => {
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    await db.insert(agentWorkflow).values({
      tenantId,
      name: input.name,
      description: input.description ?? null,
      triggerType: input.triggerType,
      triggerConfig: input.triggerConfig ?? null,
      steps: input.steps,
      status: "active",
      createdBy: ctx.user.id,
    });
    return { success: true };
  });

// ─── Sprint 255: listWorkflows ────────────────────────────────────────────────
// Sprint 255: return all workflows for the tenant, ordered by createdAt desc.
const listWorkflows = protectedProcedure.query(async ({ ctx }) => {
  const tenantId = ctx.user.tenantId!;
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(agentWorkflow)
    .where(eq(agentWorkflow.tenantId, tenantId))
    .orderBy(desc(agentWorkflow.createdAt));
});

// ─── Sprint 256: getWorkflow ──────────────────────────────────────────────────
// Sprint 256: return a single workflow by workflowId with its steps.
const getWorkflow = protectedProcedure
  .input(z.object({ workflowId: z.number() }))
  .query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return null;
    const [workflow] = await db
      .select()
      .from(agentWorkflow)
      .where(eq(agentWorkflow.id, input.workflowId))
      .limit(1);
    return workflow ?? null;
  });

// ─── Sprint 257: updateWorkflow ───────────────────────────────────────────────
// Sprint 257: update a workflow's name, description, steps, or status.
const updateWorkflow = protectedProcedure
  .input(
    z.object({
      workflowId: z.number(),
      name: z.string().optional(),
      description: z.string().optional(),
      steps: z.array(z.record(z.unknown())).optional(),
      status: z.enum(["active", "paused", "archived"]).optional(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (input.name !== undefined) updates.name = input.name;
    if (input.description !== undefined) updates.description = input.description;
    if (input.steps !== undefined) updates.steps = input.steps;
    if (input.status !== undefined) updates.status = input.status;
    await db
      .update(agentWorkflow)
      .set(updates)
      .where(eq(agentWorkflow.id, input.workflowId));
    return { success: true };
  });

// ─── Sprint 258: deleteWorkflow ───────────────────────────────────────────────
// Sprint 258: archive a workflow by setting status='archived'.
const deleteWorkflow = protectedProcedure
  .input(z.object({ workflowId: z.number() }))
  .mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    await db
      .update(agentWorkflow)
      .set({ status: "archived", updatedAt: new Date() })
      .where(eq(agentWorkflow.id, input.workflowId));
    return { success: true };
  });

// ─── Sprint 259: triggerWorkflow ──────────────────────────────────────────────
// Sprint 259: create a new agentWorkflowRun with status='pending'.
const triggerWorkflow = protectedProcedure
  .input(
    z.object({
      workflowId: z.number(),
      payload: z.record(z.unknown()).optional(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    await db.insert(agentWorkflowRun).values({
      workflowId: input.workflowId,
      tenantId,
      triggeredBy: ctx.user.id,
      triggerPayload: input.payload ?? null,
      status: "pending",
    });
    return { success: true };
  });

// ─── Sprint 260: executeRun ───────────────────────────────────────────────────
// Sprint 260: process each step in the workflow run, updating agentWorkflowStepLog.
// Handles step types: send_email (Sprint 261), update_deal_status (Sprint 262), invoke_llm (Sprint 263).
const executeRun = protectedProcedure
  .input(z.object({ runId: z.number() }))
  .mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");

    // Load the run
    const [run] = await db
      .select()
      .from(agentWorkflowRun)
      .where(eq(agentWorkflowRun.id, input.runId))
      .limit(1);
    if (!run) throw new Error("Run not found");

    // Load the workflow
    const [workflow] = await db
      .select()
      .from(agentWorkflow)
      .where(eq(agentWorkflow.id, run.workflowId))
      .limit(1);
    if (!workflow) throw new Error("Workflow not found");

    // Mark run as running
    await db
      .update(agentWorkflowRun)
      .set({ status: "running", startedAt: new Date() })
      .where(eq(agentWorkflowRun.id, input.runId));

    const steps = (workflow.steps ?? []) as Array<Record<string, unknown>>;
    let runFailed = false;

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const stepType = String(step.type ?? "");

      // Insert step log
      await db.insert(agentWorkflowStepLog).values({
        runId: input.runId,
        tenantId: run.tenantId,
        stepIndex: i,
        stepType,
        input: step,
        status: "running",
        startedAt: new Date(),
      });

      // Get the inserted step log id
      const [stepLog] = await db
        .select()
        .from(agentWorkflowStepLog)
        .where(eq(agentWorkflowStepLog.runId, input.runId))
        .orderBy(desc(agentWorkflowStepLog.id))
        .limit(1);

      let stepOutput: Record<string, unknown> = {};
      let stepError: string | null = null;

      try {
        // Sprint 261: handle send_email step
        if (stepType === "send_email") {
          const config = step.config as Record<string, string> ?? {};
          await notifyOwner({
            title: config.subject ?? "Workflow notification",
            content: config.body ?? "",
          });
          stepOutput = { sent: true };
        }
        // Sprint 262: handle update_deal_status step
        else if (stepType === "update_deal_status") {
          const config = step.config as Record<string, unknown> ?? {};
          const dealId = Number(config.dealId ?? run.triggerPayload?.dealId ?? 0);
          const newStatus = String(config.status ?? "");
          if (dealId && newStatus) {
            await db
              .update(deals)
              .set({ status: newStatus as "new" | "screening" | "underwriting" | "approved" | "funded" | "declined" | "withdrawn" })
              .where(eq(deals.id, dealId));
          }
          stepOutput = { updated: true, dealId, status: newStatus };
        }
        // Sprint 263: handle invoke_llm step
        else if (stepType === "invoke_llm") {
          const config = step.config as Record<string, string> ?? {};
          const response = await invokeLLM({
            messages: [
              { role: "system", content: config.systemPrompt ?? "You are a helpful mortgage assistant." },
              { role: "user", content: config.prompt ?? "" },
            ],
          });
          const content = response?.choices?.[0]?.message?.content ?? "";
          stepOutput = { response: content };
        }
        // Sprint 409: handle webhook_call step — POST to config.url, store status + body
        else if (stepType === "webhook_call") {
          // Sprint 466-470: capture httpStatus, responseBody, requestUrl, durationMs, and fetch errors
          const config = step.config as Record<string, string> ?? {};
          const requestUrl = config.url ?? "";
          let httpStatus = 0;
          let responseBody = "";
          let durationMs = 0;
          let fetchError: string | null = null;
          if (requestUrl) {
            const startTime = Date.now();
            try {
              const resp = await fetch(requestUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(run.triggerPayload ?? {}),
              });
              httpStatus = resp.status;
              responseBody = await resp.text().catch(() => "");
              durationMs = Date.now() - startTime;
            } catch (err) {
              fetchError = err instanceof Error ? err.message : String(err);
              durationMs = Date.now() - startTime;
            }
          }
          stepOutput = { httpStatus, responseBody, requestUrl, durationMs, ...(fetchError ? { fetchError } : {}) };
        }
        // Sprint 410/464: handle conditional_branch step — evaluate config.condition object (field/operator/value)
        else if (stepType === "conditional_branch") {
          const config = step.config as Record<string, unknown> ?? {};
          // Sprint 464: read condition as object with field, operator, value
          const conditionObj = (config.condition ?? {}) as Record<string, string>;
          const field = conditionObj.field ?? "";
          const operator = conditionObj.operator ?? "==";
          const value = conditionObj.value ?? "";
          // Simple evaluation: compare field in triggerPayload against expected value
          const payload = run.triggerPayload ?? {};
          const actual = String((payload as Record<string, unknown>)[field] ?? "");
          let taken = false;
          if (operator === "==" || operator === "eq") taken = actual === value;
          else if (operator === "!=" || operator === "ne") taken = actual !== value;
          else if (operator === ">" || operator === "gt") taken = Number(actual) > Number(value);
          else if (operator === "<" || operator === "lt") taken = Number(actual) < Number(value);
          else taken = Boolean(actual);
          const branch = taken ? (config.trueBranch ?? "true") : (config.falseBranch ?? "false");
          // Sprint 465: stepOutput includes field, operator, value for step log
          stepOutput = { field, operator, value, result: taken, branch };
        }
        else {
          stepOutput = { skipped: true, reason: `Unknown step type: ${stepType}` };
        }
      } catch (err) {
        stepError = err instanceof Error ? err.message : String(err);
        runFailed = true;
      }

      // Update step log
      if (stepLog) {
        await db
          .update(agentWorkflowStepLog)
          .set({
            output: stepOutput,
            status: stepError ? "failed" : "completed",
            completedAt: new Date(),
            errorMessage: stepError,
          })
          .where(eq(agentWorkflowStepLog.id, stepLog.id));
      }

      if (runFailed) break;
    }

    // Mark run as completed or failed
    await db
      .update(agentWorkflowRun)
      .set({
        status: runFailed ? "failed" : "completed",
        completedAt: new Date(),
      })
      .where(eq(agentWorkflowRun.id, input.runId));

    return { success: !runFailed };
  });

// ─── Sprint 264: listRuns ─────────────────────────────────────────────────────
// Sprint 264: return the last 20 runs for a workflow, ordered by startedAt desc.
const listRuns = protectedProcedure
  .input(z.object({ workflowId: z.number() }))
  .query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return [];
    return db
      .select()
      .from(agentWorkflowRun)
      .where(eq(agentWorkflowRun.workflowId, input.workflowId))
      .orderBy(desc(agentWorkflowRun.createdAt))
      .limit(20);
  });

// ─── Sprint 411: listRunsByDeal ─────────────────────────────────────────────
// Sprint 411: return the last 20 runs filtered by contextDealId, ordered by createdAt desc.
const listRunsByDeal = protectedProcedure
  .input(z.object({ contextDealId: z.number() }))
  .query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return [];
    return db
      .select()
      .from(agentWorkflowRun)
      .where(eq(agentWorkflowRun.contextDealId, input.contextDealId))
      .orderBy(desc(agentWorkflowRun.createdAt))
      .limit(20);
  });

// ─── Sprint 412: getRunStepLogs ───────────────────────────────────────────────
// Sprint 412: return all step logs for a given runId, ordered by stepIndex asc.
const getRunStepLogs = protectedProcedure
  .input(z.object({ runId: z.number() }))
  .query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return [];
    return db
      .select()
      .from(agentWorkflowStepLog)
      .where(eq(agentWorkflowStepLog.runId, input.runId))
      .orderBy(agentWorkflowStepLog.stepIndex);
  });

export const agentRouter = router({
  createWorkflow,
  listWorkflows,
  getWorkflow,
  updateWorkflow,
  deleteWorkflow,
  triggerWorkflow,
  executeRun,
  listRuns,
  listRunsByDeal,
  getRunStepLogs,
});
