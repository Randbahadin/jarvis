export function isModelKey(key: string) {
  return key.startsWith("sk-") && key.length >= 20 && key.length <= 220 && /^[\x21-\x7e]+$/.test(key)
}
