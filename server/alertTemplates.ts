/**
 * Alert Templates System
 * Allows admins to customize alert titles, messages, and severity levels without code changes
 */

import { getDb } from "./db";
import { alertTemplates } from "../drizzle/schema";
import { eq, and } from "drizzle-orm";

export interface AlertTemplateInput {
  tenantId: number;
  alertType: string;
  title: string;
  messageTemplate: string;
  severity: "low" | "medium" | "high" | "critical";
  description?: string;
  variables?: string[]; // e.g., ["loanId", "borrowerName", "amount"]
  enabled: boolean;
}

export interface AlertTemplate extends AlertTemplateInput {
  id: number;
  createdAt: Date;
  updatedAt: Date;
  createdBy: number;
  updatedBy: number;
}

/**
 * Create or update an alert template
 */
export async function createOrUpdateAlertTemplate(
  tenantId: number,
  userId: number,
  input: AlertTemplateInput
): Promise<AlertTemplate> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await db
    .select()
    .from(alertTemplates)
    .where(
      and(
        eq(alertTemplates.tenantId, tenantId),
        eq(alertTemplates.alertType, input.alertType)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    // Update existing template
    const updated = await db
      .update(alertTemplates)
      .set({
        title: input.title,
        messageTemplate: input.messageTemplate,
        severity: input.severity,
        description: input.description,
        variables: input.variables,
        enabled: input.enabled,
        updatedAt: new Date(),
        updatedBy: userId,
      })
      .where(eq(alertTemplates.id, existing[0].id))
      .$returningId();

    return updated[0] as AlertTemplate;
  }

  // Create new template
  const created = await db
    .insert(alertTemplates)
    .values({
      tenantId,
      alertType: input.alertType,
      title: input.title,
      messageTemplate: input.messageTemplate,
      severity: input.severity,
      description: input.description,
      variables: input.variables,
      enabled: input.enabled,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: userId,
      updatedBy: userId,
    })
    .$returningId();

  return created[0] as AlertTemplate;
}

/**
 * Get all alert templates for a tenant
 */
export async function getAlertTemplates(
  tenantId: number,
  enabledOnly: boolean = false
): Promise<AlertTemplate[]> {
  const db = await getDb();
  if (!db) return [];
  let query = db
    .select()
    .from(alertTemplates)
    .where(eq(alertTemplates.tenantId, tenantId));

  if (enabledOnly) {
    query = query.where(eq(alertTemplates.enabled, true));
  }

  return (await query) as AlertTemplate[];
}

/**
 * Get a specific alert template by type
 */
export async function getAlertTemplate(
  tenantId: number,
  alertType: string
): Promise<AlertTemplate | null> {
  const db = await getDb();
  if (!db) return null;
  const result = await db
    .select()
    .from(alertTemplates)
    .where(
      and(
        eq(alertTemplates.tenantId, tenantId),
        eq(alertTemplates.alertType, alertType)
      )
    )
    .limit(1);

  return result.length > 0 ? (result[0] as AlertTemplate) : null;
}

/**
 * Delete an alert template
 */
export async function deleteAlertTemplate(
  tenantId: number,
  alertType: string
): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const result = await db
    .delete(alertTemplates)
    .where(
      and(
        eq(alertTemplates.tenantId, tenantId),
        eq(alertTemplates.alertType, alertType)
      )
    );

  return result.rowsAffected > 0;
}

/**
 * Render a template with variables
 * Replaces {{variable}} placeholders with actual values
 */
export function renderTemplate(
  template: string,
  variables: Record<string, string | number | boolean>
): string {
  let rendered = template;

  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `{{${key}}}`;
    rendered = rendered.replace(new RegExp(placeholder, "g"), String(value));
  }

  return rendered;
}

/**
 * Validate template for required variables
 */
export function validateTemplate(
  template: AlertTemplate,
  variables: Record<string, string | number | boolean>
): { valid: boolean; missingVars: string[] } {
  const missingVars: string[] = [];

  if (template.variables && template.variables.length > 0) {
    for (const variable of template.variables) {
      if (!(variable in variables)) {
        missingVars.push(variable);
      }
    }
  }

  return {
    valid: missingVars.length === 0,
    missingVars,
  };
}

/**
 * Get template preview with sample data
 */
export function getTemplatePreview(
  template: AlertTemplate,
  sampleData: Record<string, string | number | boolean>
): { title: string; message: string } {
  return {
    title: renderTemplate(template.title, sampleData),
    message: renderTemplate(template.messageTemplate, sampleData),
  };
}

/**
 * Extract variables from template string
 */
export function extractVariablesFromTemplate(template: string): string[] {
  const regex = /\{\{(\w+)\}\}/g;
  const variables: string[] = [];
  let match;

  while ((match = regex.exec(template)) !== null) {
    if (!variables.includes(match[1])) {
      variables.push(match[1]);
    }
  }

  return variables;
}
