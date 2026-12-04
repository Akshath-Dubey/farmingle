const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export function rupees(paise: number): string {
  return inr.format(paise / 100).replace(/\.00$/, "");
}

/** SQLite datetime('now') is UTC without a zone marker. */
export function formatDate(sqlite: string): string {
  return new Date(sqlite.replace(" ", "T") + "Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
