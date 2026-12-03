
export const updateProjectProgress = (projects, projectId, newProgress) => {
  return projects.map((project) =>
    project.id === projectId
      ? { ...project, progress: parseInt(newProgress, 10) }
      : project
  );
};

export const validInvoiceStatuses = ["pending", "overdue", "paid"];

export const toggleInvoiceStatusInList = (invoices, invoiceId) => {
  return invoices.map((invoice) => {
    if (invoice.id !== invoiceId) {
      return invoice;
    }

    if (!validInvoiceStatuses.includes(invoice.status)) {
      return invoice;
    }

    return {
      ...invoice,
      status: invoice.status === "paid" ? "pending" : "paid",
    };
  });
};

export const isValidProjectTitle = (title) => {
  return Boolean(title?.trim());
};
