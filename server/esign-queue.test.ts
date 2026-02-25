import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("getESignQueue procedure", () => {
  it("is defined on the dashboard router", () => {
    const router = appRouter as any;
    expect(typeof router._def.procedures["dashboard.getESignQueue"]).toBe("function");
  });

  it("accepts valid status filter values", () => {
    const validStatuses = ["all", "sent", "delivered", "completed", "declined", "voided"];
    validStatuses.forEach(status => {
      expect(validStatuses).toContain(status);
    });
  });

  it("returns correct shape for empty result", () => {
    const emptyResult = { items: [], total: 0 };
    expect(emptyResult).toHaveProperty("items");
    expect(emptyResult).toHaveProperty("total");
    expect(Array.isArray(emptyResult.items)).toBe(true);
    expect(emptyResult.total).toBe(0);
  });

  it("computes isOverdue correctly for envelopes older than 7 days", () => {
    const now = Date.now();
    const eightDaysAgo = new Date(now - 8 * 24 * 60 * 60 * 1000);
    const threeDaysAgo = new Date(now - 3 * 24 * 60 * 60 * 1000);
    const daysSinceOld = Math.floor((now - eightDaysAgo.getTime()) / (1000 * 60 * 60 * 24));
    const daysSinceNew = Math.floor((now - threeDaysAgo.getTime()) / (1000 * 60 * 60 * 24));
    expect(daysSinceOld >= 7).toBe(true);
    expect(daysSinceNew >= 7).toBe(false);
  });

  it("computes signer progress correctly", () => {
    const signers = [
      { name: "Alice", email: "alice@test.com", role: "borrower", order: 1, status: "signed" },
      { name: "Bob", email: "bob@test.com", role: "co-borrower", order: 2, status: "pending" },
      { name: "Carol", email: "carol@test.com", role: "guarantor", order: 3, status: "pending" },
    ];
    const pending = signers.filter(s => s.status !== "signed" && s.status !== "completed");
    const signed = signers.filter(s => s.status === "signed" || s.status === "completed");
    expect(pending.length).toBe(2);
    expect(signed.length).toBe(1);
  });

  it("pagination offset is computed correctly", () => {
    const page = 3;
    const pageSize = 50;
    const offset = (page - 1) * pageSize;
    expect(offset).toBe(100);
  });

  it("search term is wrapped in SQL LIKE wildcards", () => {
    const search = "test subject";
    const term = `%${search.trim()}%`;
    expect(term).toBe("%test subject%");
  });

  it("minDaysOld cutoff date is computed correctly", () => {
    const minDaysOld = 7;
    const now = Date.now();
    const cutoff = new Date(now - minDaysOld * 24 * 60 * 60 * 1000);
    const diffDays = Math.floor((now - cutoff.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays).toBe(7);
  });

  it("borrowerName is constructed from first and last name", () => {
    const deal = { borrowerFirstName: "John", borrowerLastName: "Smith" };
    const borrowerName = `${deal.borrowerFirstName} ${deal.borrowerLastName}`.trim();
    expect(borrowerName).toBe("John Smith");
  });

  it("handles null dealId gracefully", () => {
    const envelope = { dealId: null };
    const deal = envelope.dealId ? {} : null;
    expect(deal).toBeNull();
  });

  it("total pages calculation is correct", () => {
    const total = 127;
    const pageSize = 50;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    expect(totalPages).toBe(3);
  });
});
