/** Only ever redirect inside the partner space (no open redirects). */
export function safeNext(value: string | undefined): string {
  return value && /^\/partner(\/[\w\-/?=&%.]*)?$/.test(value) && !value.startsWith("//") ? value : "/partner";
}
