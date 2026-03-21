/**
 * Sprint 251-265 — Agentic Workflow Engine Phase 1
 *
 * Sprint 251 — Workflow schema: agentWorkflow table
 *   A new `agentWorkflow` table stores workflow definitions:
 *   tenantId, name, description, triggerType (manual|deal_created|loan_funded|payment_received|
 *   document_uploaded|custom), triggerConfig (JSON), steps (JSON array), status (active|paused|archived),
 *   createdBy, createdAt, updatedAt.
 *
 * Sprint 252 — Workflow schema: agentWorkflowRun table
 *   A new `agentWorkflowRun` table stores execution instances:
 *   workflowId, tenantId, triggeredBy, triggerPayload (JSON), status (pending|running|completed|failed),
 *   startedAt, completedAt, errorMessage.
 *
 * Sprint 253 — Workflow schema: agentWorkflowStepLog table
 *   A new `agentWorkflowStepLog` table stores per-step execution logs:
 *   runId, stepIndex, stepType, input (JSON), output (JSON), status (pending|running|completed|failed|skipped),
 *   startedAt, completedAt, errorMessage.
 *
 * Sprint 254 — Workflow router: create procedure
 *   An `agent.createWorkflow` protectedProcedure accepts { name, description, triggerType, steps }
 *   and inserts a new agentWorkflow row.
 *
 * Sprint 255 — Workflow router: list procedure
 *   An `agent.listWorkflows` protectedProcedure returns all workflows for the tenant,
 *   ordered by createdAt desc.
 *
 * Sprint 256 — Workflow router: getById procedure
 *   An `agent.getWorkflow` protectedProcedure accepts { workflowId } and returns the
 *   workflow with its steps.
 *
 * Sprint 257 — Workflow router: update procedure
 *   An `agent.updateWorkflow` protectedProcedure accepts { workflowId, name?, description?,
 *   steps?, status? } and updates the agentWorkflow row.
 *
 * Sprint 258 — Workflow router: delete procedure
 *   An `agent.deleteWorkflow` protectedProcedure accepts { workflowId } and sets
 *   status='archived' on the agentWorkflow.
 *
 * Sprint 259 — Workflow router: trigger procedure
 *   An `agent.triggerWorkflow` protectedProcedure accepts { workflowId, payload? }
 *   and creates a new agentWorkflowRun row with status='pending'.
 *
 * Sprint 260 — Workflow router: run execution engine
 *   An `agent.executeRun` protectedProcedure accepts { runId } and processes each step
 *   in the workflow, updating agentWorkflowStepLog for each step.
 *
 * Sprint 261 — Workflow step types: send_email
 *   The execution engine handles a step of type 'send_email' by calling the notification
 *   helper with the step's config (to, subject, body).
 *
 * Sprint 262 — Workflow step types: update_deal_status
 *   The execution engine handles a step of type 'update_deal_status' by updating the
 *   deal's status field using the step's config (dealId, status).
 *
 * Sprint 263 — Workflow step types: invoke_llm
 *   The execution engine handles a step of type 'invoke_llm' by calling invokeLLM with
 *   the step's config (prompt, systemPrompt) and storing the response in the step log.
 *
 * Sprint 264 — Workflow router: listRuns procedure
 *   An `agent.listRuns` protectedProcedure accepts { workflowId } and returns the last
 *   20 runs for that workflow, ordered by startedAt desc.
 *
 * Sprint 265 — Workflow UI: WorkflowBuilder page
 *   A new WorkflowBuilder page (or component) allows users to create and manage workflows,
 *   showing a list of workflows with trigger type, status, and run count.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SCHEMA_PATH = path.resolve(__dirname, "../drizzle/schema.ts");
const AGENT_ROUTER_PATH = path.resolve(__dirname, "../server/routers/agent.ts");
const ROUTERS_PATH = path.resolve(__dirname, "../server/routers.ts");

let schemaSrc = "";
let agentRouterSrc = "";
let routersSrc = "";

try { schemaSrc = fs.readFileSync(SCHEMA_PATH, "utf-8"); } catch { schemaSrc = ""; }
try { agentRouterSrc = fs.readFileSync(AGENT_ROUTER_PATH, "utf-8"); } catch { agentRouterSrc = ""; }
try { routersSrc = fs.readFileSync(ROUTERS_PATH, "utf-8"); } catch { routersSrc = ""; }

// Workflow builder page
const WORKFLOW_PATHS = [
  path.resolve(__dirname, "../client/src/pages/WorkflowBuilder.tsx"),
  path.resolve(__dirname, "../client/src/pages/Workflows.tsx"),
  path.resolve(__dirname, "../client/src/pages/AgentWorkflows.tsx"),
];
let workflowSrc = "";
for (const p of WORKFLOW_PATHS) {
  try { workflowSrc = fs.readFileSync(p, "utf-8"); break; } catch { /* continue */ }
}

function section(src: string, anchor: string, before = 0, after = 500): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - before), idx + anchor.length + after);
}

// ─── Sprint 251 ───────────────────────────────────────────────────────────────
describe("Sprint 251: agentWorkflow schema table", () => {
  it("A1 — Sprint 251 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 251");
  });
  it("A2 — agentWorkflow table is defined", () => {
    expect(schemaSrc).toContain("agentWorkflow");
  });
  it("A3 — agentWorkflow has triggerType column", () => {
    const win = section(schemaSrc, "agentWorkflow", 0, 700);
    expect(win).toContain("triggerType");
  });
  it("B1 — agentWorkflow has steps column", () => {
    const win = section(schemaSrc, "agentWorkflow", 0, 700);
    expect(win).toContain("steps");
  });
  it("B2 — agentWorkflow has status column", () => {
    const win = section(schemaSrc, "agentWorkflow", 0, 700);
    expect(win).toContain("status");
  });
});

// ─── Sprint 252 ───────────────────────────────────────────────────────────────
describe("Sprint 252: agentWorkflowRun schema table", () => {
  it("A1 — Sprint 252 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 252");
  });
  it("A2 — agentWorkflowRun table is defined", () => {
    expect(schemaSrc).toContain("agentWorkflowRun");
  });
  it("A3 — agentWorkflowRun has workflowId column", () => {
    const win = section(schemaSrc, "agentWorkflowRun", 0, 600);
    expect(win).toContain("workflowId");
  });
  it("B1 — agentWorkflowRun has status column", () => {
    const win = section(schemaSrc, "agentWorkflowRun", 0, 600);
    expect(win).toContain("status");
  });
  it("B2 — agentWorkflowRun has triggerPayload column", () => {
    const win = section(schemaSrc, "agentWorkflowRun", 0, 700);
    expect(win).toContain("triggerPayload");
  });
});

// ─── Sprint 253 ───────────────────────────────────────────────────────────────
describe("Sprint 253: agentWorkflowStepLog schema table", () => {
  it("A1 — Sprint 253 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 253");
  });
  it("A2 — agentWorkflowStepLog table is defined", () => {
    expect(schemaSrc).toContain("agentWorkflowStepLog");
  });
  it("A3 — agentWorkflowStepLog has runId column", () => {
    const win = section(schemaSrc, "agentWorkflowStepLog", 0, 600);
    expect(win).toContain("runId");
  });
  it("B1 — agentWorkflowStepLog has stepType column", () => {
    const win = section(schemaSrc, "agentWorkflowStepLog", 0, 600);
    expect(win).toContain("stepType");
  });
  it("B2 — agentWorkflowStepLog has status column", () => {
    const win = section(schemaSrc, "agentWorkflowStepLog", 0, 600);
    expect(win).toContain("status");
  });
});

// ─── Sprint 254 ───────────────────────────────────────────────────────────────
describe("Sprint 254: agent.createWorkflow procedure", () => {
  it("A1 — Sprint 254 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 254");
  });
  it("A2 — createWorkflow procedure is defined", () => {
    expect(agentRouterSrc).toContain("createWorkflow");
  });
  it("A3 — createWorkflow accepts name input", () => {
    const win = section(agentRouterSrc, "createWorkflow", 0, 400);
    expect(win).toContain("name");
  });
  it("B1 — createWorkflow accepts triggerType input", () => {
    const win = section(agentRouterSrc, "createWorkflow", 0, 500);
    expect(win).toContain("triggerType");
  });
  it("B2 — createWorkflow accepts steps input", () => {
    const win = section(agentRouterSrc, "createWorkflow", 0, 500);
    expect(win).toContain("steps");
  });
});

// ─── Sprint 255 ───────────────────────────────────────────────────────────────
describe("Sprint 255: agent.listWorkflows procedure", () => {
  it("A1 — Sprint 255 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 255");
  });
  it("A2 — listWorkflows procedure is defined", () => {
    expect(agentRouterSrc).toContain("listWorkflows");
  });
});

// ─── Sprint 256 ───────────────────────────────────────────────────────────────
describe("Sprint 256: agent.getWorkflow procedure", () => {
  it("A1 — Sprint 256 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 256");
  });
  it("A2 — getWorkflow procedure is defined", () => {
    expect(agentRouterSrc).toContain("getWorkflow");
  });
  it("B1 — getWorkflow accepts workflowId input", () => {
    const win = section(agentRouterSrc, "getWorkflow", 0, 400);
    expect(win).toContain("workflowId");
  });
});

// ─── Sprint 257 ───────────────────────────────────────────────────────────────
describe("Sprint 257: agent.updateWorkflow procedure", () => {
  it("A1 — Sprint 257 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 257");
  });
  it("A2 — updateWorkflow procedure is defined", () => {
    expect(agentRouterSrc).toContain("updateWorkflow");
  });
  it("B1 — updateWorkflow accepts workflowId input", () => {
    const win = section(agentRouterSrc, "updateWorkflow", 0, 400);
    expect(win).toContain("workflowId");
  });
});

// ─── Sprint 258 ───────────────────────────────────────────────────────────────
describe("Sprint 258: agent.deleteWorkflow procedure", () => {
  it("A1 — Sprint 258 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 258");
  });
  it("A2 — deleteWorkflow procedure is defined", () => {
    expect(agentRouterSrc).toContain("deleteWorkflow");
  });
  it("B1 — deleteWorkflow sets status archived", () => {
    const win = section(agentRouterSrc, "deleteWorkflow", 0, 500);
    expect(win).toMatch(/archived|'archived'/);
  });
});

// ─── Sprint 259 ───────────────────────────────────────────────────────────────
describe("Sprint 259: agent.triggerWorkflow procedure", () => {
  it("A1 — Sprint 259 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 259");
  });
  it("A2 — triggerWorkflow procedure is defined", () => {
    expect(agentRouterSrc).toContain("triggerWorkflow");
  });
  it("B1 — triggerWorkflow creates a run with status pending", () => {
    const win = section(agentRouterSrc, "triggerWorkflow", 0, 600);
    expect(win).toMatch(/pending|'pending'/);
  });
});

// ─── Sprint 260 ───────────────────────────────────────────────────────────────
describe("Sprint 260: agent.executeRun procedure", () => {
  it("A1 — Sprint 260 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 260");
  });
  it("A2 — executeRun procedure is defined", () => {
    expect(agentRouterSrc).toContain("executeRun");
  });
  it("B1 — executeRun accepts runId input", () => {
    const win = section(agentRouterSrc, "executeRun", 0, 400);
    expect(win).toContain("runId");
  });
  it("B2 — executeRun updates agentWorkflowStepLog", () => {
    const win = section(agentRouterSrc, "Sprint 260", 0, 1500);
    expect(win).toMatch(/agentWorkflowStepLog|stepLog/);
  });
});

// ─── Sprint 261 ───────────────────────────────────────────────────────────────
describe("Sprint 261: workflow step type send_email", () => {
  it("A1 — Sprint 261 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 261");
  });
  it("A2 — send_email step type is handled", () => {
    const win = section(agentRouterSrc, "Sprint 261", 0, 2000);
    expect(win).toMatch(/send_email|sendEmail/);
  });
});

// ─── Sprint 262 ───────────────────────────────────────────────────────────────
describe("Sprint 262: workflow step type update_deal_status", () => {
  it("A1 — Sprint 262 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 262");
  });
  it("A2 — update_deal_status step type is handled", () => {
    const win = section(agentRouterSrc, "Sprint 262", 0, 2400);
    expect(win).toMatch(/update_deal_status|updateDealStatus/);
  });
});

// ─── Sprint 263 ───────────────────────────────────────────────────────────────
describe("Sprint 263: workflow step type invoke_llm", () => {
  it("A1 — Sprint 263 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 263");
  });
  it("A2 — invoke_llm step type is handled", () => {
    const win = section(agentRouterSrc, "Sprint 263", 0, 3000);
    expect(win).toMatch(/invoke_llm|invokeLlm|invokeLLM/);
  });
  it("B1 — invoke_llm calls invokeLLM helper", () => {
    const win = section(agentRouterSrc, "Sprint 263", 0, 3200);
    expect(win).toMatch(/invokeLLM|invokeLlm/);
  });
});

// ─── Sprint 264 ───────────────────────────────────────────────────────────────
describe("Sprint 264: agent.listRuns procedure", () => {
  it("A1 — Sprint 264 comment exists in agent router", () => {
    expect(agentRouterSrc).toContain("Sprint 264");
  });
  it("A2 — listRuns procedure is defined", () => {
    expect(agentRouterSrc).toContain("listRuns");
  });
  it("B1 — listRuns accepts workflowId input", () => {
    const win = section(agentRouterSrc, "listRuns", 0, 400);
    expect(win).toContain("workflowId");
  });
  it("B2 — listRuns limits to 20 entries", () => {
    const win = section(agentRouterSrc, "listRuns", 0, 600);
    expect(win).toMatch(/20|limit/);
  });
});

// ─── Sprint 265 ───────────────────────────────────────────────────────────────
describe("Sprint 265: WorkflowBuilder page", () => {
  it("A1 — Sprint 265 comment exists in WorkflowBuilder page", () => {
    expect(workflowSrc).toContain("Sprint 265");
  });
  it("A2 — WorkflowBuilder page is exported", () => {
    expect(workflowSrc).toMatch(/export.*WorkflowBuilder|export default.*Workflow/);
  });
  it("B1 — WorkflowBuilder calls trpc.agent.listWorkflows", () => {
    expect(workflowSrc).toMatch(/trpc\.agent\.listWorkflows|agent\.listWorkflows/);
  });
  it("B2 — WorkflowBuilder shows trigger type", () => {
    expect(workflowSrc).toMatch(/triggerType|trigger.*type|Trigger Type/i);
  });
});
