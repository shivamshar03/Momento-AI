import { formatAmount, type FinanceTransaction } from "./finance";

/** Quote every field, and neutralize values that spreadsheets may interpret as formulas. */
function cell(value: string) {
  const protectedValue = /^[\u0000-\u0020]*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${protectedValue.replaceAll('"', '""')}"`;
}

/** The caller chooses the rows; this function does not read or send additional data. */
export function transactionCsv(rows: FinanceTransaction[]) {
  const lines = [["Date", "Type", "Description", "Category", "Amount", "Currency", "Notes"], ...rows.map((row) => [row.transaction_date, row.kind, row.description, row.category, formatAmount(row.amount_minor), row.currency, row.notes])];
  return `\uFEFF${lines.map((line) => line.map(cell).join(",")).join("\r\n")}\r\n`;
}
