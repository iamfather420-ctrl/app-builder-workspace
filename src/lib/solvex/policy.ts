const RULES: { re: RegExp; reason: string }[] = [
  { re: /\bimport\s*\(/, reason: "dynamic import is not admitted" },
  { re: /\bimport\s+/, reason: "import is not admitted" },
  { re: /\brequire\s*\(/, reason: "require is not admitted" },
  { re: /\bprocess\b/, reason: "process is not admitted" },
  { re: /\bfetch\s*\(/, reason: "network fetch is not admitted" },
  { re: /\bXMLHttpRequest\b/, reason: "network is not admitted" },
  { re: /\bWebSocket\b/, reason: "network is not admitted" },
  { re: /\beval\s*\(/, reason: "eval is not admitted" },
  { re: /\bFunction\s*\(/, reason: "Function constructor is not admitted" },
  { re: /\bconstructor\b/, reason: "constructor escape is not admitted" },
  { re: /\bglobalThis\b/, reason: "globalThis is not admitted" },
  { re: /\bwindow\b/, reason: "window is not admitted" },
  { re: /\bdocument\b/, reason: "document is not admitted" },
  { re: /\blocalStorage\b/, reason: "storage is not admitted" },
  { re: /\bsessionStorage\b/, reason: "storage is not admitted" },
  { re: /\bindexedDB\b/, reason: "storage is not admitted" },
  { re: /\bpostMessage\b/, reason: "messaging is not admitted" },
  { re: /\bimportScripts\b/, reason: "importScripts is not admitted" },
  { re: /\b__proto__\b/, reason: "prototype escape is not admitted" },
  { re: /\bprototype\b/, reason: "prototype escape is not admitted" },
  { re: /\bReflect\b/, reason: "Reflect is not admitted" },
  { re: /\bProxy\b/, reason: "Proxy is not admitted" },
  { re: /\bWebAssembly\b/, reason: "wasm is not admitted" },
  { re: /\bAtomics\b/, reason: "Atomics is not admitted" },
  { re: /\bSharedArrayBuffer\b/, reason: "shared memory is not admitted" },
  { re: /\bMath\s*\.\s*random\b/, reason: "randomness is not admitted in a proof" },
  { re: /\bDate\b/, reason: "Date is not admitted in a proof" },
  { re: /\bperformance\b/, reason: "performance is not admitted" },
  { re: /\bwhile\s*\(\s*true\s*\)/, reason: "unbounded loop is not admitted" },
  { re: /\bwhile\s*\(\s*1\s*\)/, reason: "unbounded loop is not admitted" },
  { re: /\bfor\s*\(\s*;\s*;\s*\)/, reason: "unbounded loop is not admitted" },
];

export const SOURCE_LIMIT = 20000;

export function policyDenial(source: string): string | null {
  if (typeof source !== "string" || source.trim().length === 0) {
    return "JIT source is empty";
  }
  if (source.length > SOURCE_LIMIT) {
    return `JIT module exceeds ${SOURCE_LIMIT} characters`;
  }
  if (!source.includes("function solve")) {
    return "JIT module must declare function solve";
  }
  for (const rule of RULES) {
    if (rule.re.test(source)) return rule.reason;
  }
  return null;
}

export function assertPolicy(source: string): void {
  const denial = policyDenial(source);
  if (denial) throw new Error(`SEAL: ${denial}`);
}
