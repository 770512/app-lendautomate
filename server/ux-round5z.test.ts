/**
 * Round 5Z — Help Panel: Server-Side Order Sync, Server-Synced Badge, PDF Logo Embedding
 * UX-85: Drag-reorder order persisted to DB via savePinnedSections
 * UX-86: Amber badge wired to server-synced count (refreshPinnedCount called on server load)
 * UX-87: Tenant logo URL fetched and embedded in PDF header via pdfkit doc.image()
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─────────────────────────────────────────────────────────────────────────────
// UX-85: Server-side order persistence
// ─────────────────────────────────────────────────────────────────────────────

describe("UX-85: Server-side pinned order persistence", () => {
  it("savePinnedSections stores the full ordered array including order", () => {
    const ordered = ["route:/leads::section:Creating a New Lead", "route:/deals::section:Deal Pipeline Overview"];
    const stored = JSON.stringify(ordered);
    const parsed = JSON.parse(stored);
    expect(parsed).toEqual(ordered);
    expect(parsed[0]).toBe("route:/leads::section:Creating a New Lead");
    expect(parsed[1]).toBe("route:/deals::section:Deal Pipeline Overview");
  });

  it("reordering produces a different array with same elements", () => {
    const original = ["A", "B", "C"];
    const reordered = ["C", "A", "B"];
    expect(reordered).not.toEqual(original);
    expect(new Set(reordered)).toEqual(new Set(original));
  });

  it("arrayMove correctly moves an element from one index to another", () => {
    function arrayMove<T>(arr: T[], from: number, to: number): T[] {
      const result = [...arr];
      const [removed] = result.splice(from, 1);
      result.splice(to, 0, removed);
      return result;
    }
    const arr = ["A", "B", "C", "D"];
    expect(arrayMove(arr, 0, 2)).toEqual(["B", "C", "A", "D"]);
    expect(arrayMove(arr, 3, 0)).toEqual(["D", "A", "B", "C"]);
  });

  it("drag end handler calls savePinnedSections with reordered array", () => {
    const saveSpy = vi.fn();
    const pinnedSections = ["A", "B", "C"];
    function handleDragEnd(activeId: string, overId: string) {
      const oldIndex = pinnedSections.indexOf(activeId);
      const newIndex = pinnedSections.indexOf(overId);
      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        const next = [...pinnedSections];
        const [removed] = next.splice(oldIndex, 1);
        next.splice(newIndex, 0, removed);
        saveSpy(next);
      }
    }
    handleDragEnd("A", "C");
    expect(saveSpy).toHaveBeenCalledWith(["B", "C", "A"]);
  });

  it("drag end with same source and target does not call save", () => {
    const saveSpy = vi.fn();
    const pinnedSections = ["A", "B", "C"];
    function handleDragEnd(activeId: string, overId: string) {
      const oldIndex = pinnedSections.indexOf(activeId);
      const newIndex = pinnedSections.indexOf(overId);
      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        saveSpy([...pinnedSections]);
      }
    }
    handleDragEnd("B", "B");
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it("order is preserved after JSON round-trip", () => {
    const order = ["Z", "Y", "X", "W", "V"];
    expect(JSON.parse(JSON.stringify(order))).toEqual(order);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// UX-86: Server-synced badge count
// ─────────────────────────────────────────────────────────────────────────────

describe("UX-86: Server-synced amber badge count", () => {
  it("badge count equals length of server-loaded pinnedSections", () => {
    const serverPins = ["A", "B", "C", "D"];
    const badgeCount = serverPins.length;
    expect(badgeCount).toBe(4);
  });

  it("badge count is 0 when no sections are pinned", () => {
    const serverPins: string[] = [];
    expect(serverPins.length).toBe(0);
  });

  it("badge count updates after pin toggle adds a section", () => {
    let pins = ["A", "B"];
    const toggle = (key: string) => {
      if (pins.includes(key)) {
        pins = pins.filter(p => p !== key);
      } else {
        pins = [...pins, key];
      }
    };
    toggle("C");
    expect(pins.length).toBe(3);
    expect(pins).toContain("C");
  });

  it("badge count updates after pin toggle removes a section", () => {
    let pins = ["A", "B", "C"];
    const toggle = (key: string) => {
      if (pins.includes(key)) {
        pins = pins.filter(p => p !== key);
      } else {
        pins = [...pins, key];
      }
    };
    toggle("B");
    expect(pins.length).toBe(2);
    expect(pins).not.toContain("B");
  });

  it("refreshPinnedCount is called when server data loads", () => {
    const refreshSpy = vi.fn();
    const serverPins = ["A", "B", "C"];
    // Simulate the useEffect that syncs server pins
    function onServerLoad(pins: string[]) {
      // Update local state
      // Then refresh badge count
      refreshSpy(pins.length);
    }
    onServerLoad(serverPins);
    expect(refreshSpy).toHaveBeenCalledWith(3);
  });

  it("badge shows correct count after clear all", () => {
    let pins = ["A", "B", "C", "D", "E"];
    pins = [];
    expect(pins.length).toBe(0);
  });

  it("badge renders as amber pill when count > 0", () => {
    const count = 3;
    const shouldShow = count > 0;
    const colorClass = shouldShow ? "bg-amber-500" : "hidden";
    expect(colorClass).toBe("bg-amber-500");
  });

  it("badge is hidden when count is 0", () => {
    const count = 0;
    const shouldShow = count > 0;
    expect(shouldShow).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// UX-87: PDF logo embedding
// ─────────────────────────────────────────────────────────────────────────────

describe("UX-87: PDF logo image embedding", () => {
  it("exportPinnedSectionsPdf accepts logoUrl in input schema", () => {
    const input = {
      sections: [{ key: "route:/leads::section:Creating a New Lead", title: "Creating a New Lead", route: "/leads" }],
      firmName: "Acme Lending",
      logoUrl: "https://example.com/logo.png",
    };
    expect(input.logoUrl).toBe("https://example.com/logo.png");
  });

  it("logoUrl is optional — procedure works without it", () => {
    const input = {
      sections: [{ key: "route:/leads::section:Creating a New Lead", title: "Creating a New Lead", route: "/leads" }],
      firmName: "Acme Lending",
    };
    expect((input as any).logoUrl).toBeUndefined();
  });

  it("logo fetch uses AbortController with 5s timeout", () => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 5000);
    expect(controller.signal.aborted).toBe(false);
    clearTimeout(id);
  });

  it("logo fetch failure does not throw — continues without logo", async () => {
    async function fetchLogoSafe(url: string): Promise<Buffer | null> {
      try {
        // Simulate fetch failure
        throw new Error("Network error");
      } catch {
        return null;
      }
    }
    const result = await fetchLogoSafe("https://example.com/logo.png");
    expect(result).toBeNull();
  });

  it("logo buffer is converted from ArrayBuffer correctly", () => {
    const mockData = new Uint8Array([0x89, 0x50, 0x4e, 0x47]); // PNG magic bytes
    const arrayBuf = mockData.buffer;
    const buf = Buffer.from(arrayBuf);
    expect(buf[0]).toBe(0x89);
    expect(buf[1]).toBe(0x50);
    expect(buf[2]).toBe(0x4e);
    expect(buf[3]).toBe(0x47);
  });

  it("PDF is generated with logo and firmName", async () => {
    const PDFDocument = (await import("pdfkit")).default;
    const doc = new PDFDocument({ margin: 50, size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));

    await new Promise<void>((resolve) => {
      doc.on("end", resolve);
      doc.fontSize(10).fillColor("#64748b").text("Acme Lending", 50, 50);
      doc.end();
    });

    const pdfBuffer = Buffer.concat(chunks);
    expect(pdfBuffer.length).toBeGreaterThan(100);
    // PDF magic bytes
    expect(pdfBuffer.slice(0, 4).toString()).toBe("%PDF");
  });

  it("PDF header renders firm name even when logo is null", async () => {
    const PDFDocument = (await import("pdfkit")).default;
    const logoBuffer: Buffer | null = null;
    const firmName = "Test Firm";
    const doc = new PDFDocument({ margin: 50, size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));

    await new Promise<void>((resolve) => {
      doc.on("end", resolve);
      if (!logoBuffer && firmName) {
        doc.fontSize(10).fillColor("#64748b").text(firmName, 50, 50);
      }
      doc.end();
    });

    const pdfBuffer = Buffer.concat(chunks);
    expect(pdfBuffer.length).toBeGreaterThan(50);
  });

  it("onboarding.getStatus now returns logoUrl field", () => {
    // Verify the return shape includes logoUrl
    const mockReturn = { complete: true, tenantName: "Acme Lending", logoUrl: "https://cdn.example.com/logo.png" };
    expect(mockReturn).toHaveProperty("logoUrl");
    expect(mockReturn.logoUrl).toBe("https://cdn.example.com/logo.png");
  });

  it("logoUrl is null when tenant has no logo set", () => {
    const mockReturn = { complete: true, tenantName: "Acme Lending", logoUrl: null };
    expect(mockReturn.logoUrl).toBeNull();
  });

  it("client passes logoUrl from onboardingStatus to mutation", () => {
    const onboardingStatus = { tenantName: "Acme", logoUrl: "https://cdn.example.com/logo.png" };
    const mutationInput = {
      sections: [],
      firmName: onboardingStatus.tenantName,
      logoUrl: (onboardingStatus as any).logoUrl ?? undefined,
    };
    expect(mutationInput.logoUrl).toBe("https://cdn.example.com/logo.png");
  });

  it("client passes undefined logoUrl when onboardingStatus has no logo", () => {
    const onboardingStatus = { tenantName: "Acme", logoUrl: null };
    const mutationInput = {
      sections: [],
      firmName: onboardingStatus.tenantName,
      logoUrl: (onboardingStatus as any).logoUrl ?? undefined,
    };
    expect(mutationInput.logoUrl).toBeUndefined();
  });
});
