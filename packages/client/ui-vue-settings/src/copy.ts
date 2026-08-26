/**
 * Replace `{name}` tokens in a copy string.
 * @param template - copy with `{token}` placeholders.
 * @param values - replacement map.
 * @returns interpolated text.
 */
export function interpolate(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (whole, token: string) => values[token] ?? whole)
}
