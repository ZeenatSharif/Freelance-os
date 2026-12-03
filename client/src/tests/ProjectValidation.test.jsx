
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

import {
  updateProjectProgress,
  toggleInvoiceStatusInList,
} from "../utils/projectUtils";

import {
  safeGetJSON,
  safeSetJSON,
} from "../utils/storageUtils";
import { isValidProjectTitle } from "../utils/projectUtils";

describe("Project Validation Tests", () => {
  const projects = [
    { id: 1, name: "Project A", progress: 20 },
    { id: 2, name: "Project B", progress: 50 },
  ];

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("should update progress of an existing project", () => {
    const updatedProjects = updateProjectProgress(projects, 1, "80");

    expect(updatedProjects[0].progress).toBe(80);
    expect(updatedProjects[1].progress).toBe(50);
  });

  it("should not update any project when project ID is missing", () => {
    const updatedProjects = updateProjectProgress(projects, 999, "80");

    expect(updatedProjects).toEqual(projects);
  });

  it("should not update an invoice with an invalid status", () => {
    const invoices = [
      { id: 1, client: "Client A", status: "invalid" },
      { id: 2, client: "Client B", status: "pending" },
    ];

    const updatedInvoices = toggleInvoiceStatusInList(invoices, 1);

    expect(updatedInvoices[0].status).toBe("invalid");
    expect(updatedInvoices[1].status).toBe("pending");
  });

  it("should return fallback when localStorage read fails", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Storage read error");
    });

    expect(safeGetJSON("test_key", [])).toEqual([]);
  });

  it("should return fallback when stored JSON is invalid", () => {
    localStorage.setItem("test_key", "{invalid json}");

    expect(safeGetJSON("test_key", [])).toEqual([]);
  });

  it("should return false when localStorage write fails", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage write error");
    });

    expect(safeSetJSON("test_key", { name: "Test" })).toBe(false);
  });

  it("should save data successfully to localStorage", () => {
    const data = { name: "Test Project" };

    expect(safeSetJSON("test_key", data)).toBe(true);
    expect(safeGetJSON("test_key", null)).toEqual(data);
  });
  it("should reject project titles containing only spaces", () => {
  expect(isValidProjectTitle("   ")).toBe(false);
});
});

