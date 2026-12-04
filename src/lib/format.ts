const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export function rupees(paise: number): string {
  return inr.format(paise / 100).replace(/\.00$/, "");
}

/** Dates arrive from the data layer as ISO-8601 strings. Shown in Indian time. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}
