const formulaPrefix = /^[\s\uFEFF]*[=+\-@]/;
const leadingControl = /^[\s\uFEFF]*[\t\r\n]/;

export function escapeCsvCell(value: string): string {
  const safeValue = formulaPrefix.test(value) || leadingControl.test(value)
    ? `'${value}`
    : value;
  return `"${safeValue.replaceAll('"', '""')}"`;
}
