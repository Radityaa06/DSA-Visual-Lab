export type CompilerLanguageId =
  | "cpp"
  | "c"
  | "python"
  | "java"
  | "javascript"
  | "clang";

export interface CompilerLanguage {
  id: CompilerLanguageId;
  label: string;
  compiler: string;
  starterCode: string;
}

export interface CompilerConfig {
  compilerEnabled: boolean;
  aiEnabled: boolean;
  languages: CompilerLanguage[];
}

export interface CompileResult {
  status: string | null;
  signal: string;
  compilerOutput: string;
  compilerError: string;
  programOutput: string;
  programError: string;
}

export interface AiAssistResult {
  reply: string;
  provider: string;
}

const compilerIds: Record<CompilerLanguageId, string> = {
  cpp: "g++-head",
  c: "gcc-head_c",
  python: "python-3.12.0",
  java: "java-jdk-21",
  javascript: "nodejs-head",
  clang: "clang-head",
};

export const FALLBACK_COMPILER_LANGUAGES: CompilerLanguage[] = [
  {
    id: "cpp",
    label: "C++ 17",
    compiler: compilerIds.cpp,
    starterCode: '#include <iostream>\nint main() {\n    std::cout << "Hello TraceLab\\n";\n    return 0;\n}',
  },
  {
    id: "c",
    label: "C",
    compiler: compilerIds.c,
    starterCode: '#include <stdio.h>\nint main(void) {\n    printf("Hello TraceLab\\n");\n    return 0;\n}',
  },
  {
    id: "python",
    label: "Python 3",
    compiler: compilerIds.python,
    starterCode: 'print("Hello TraceLab")\n',
  },
  {
    id: "java",
    label: "Java 17",
    compiler: compilerIds.java,
    starterCode: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello TraceLab");\n    }\n}\n',
  },
  {
    id: "javascript",
    label: "JavaScript",
    compiler: compilerIds.javascript,
    starterCode: 'console.log("Hello TraceLab");\n',
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isCompilerLanguageId(value: unknown): value is CompilerLanguageId {
  return (
    typeof value === "string" &&
    Object.hasOwn(compilerIds, value)
  );
}

async function requestJson(
  path: string,
  accessToken: string | null,
  init?: RequestInit,
): Promise<unknown> {
  const response = await fetch(path, {
    ...init,
    headers: {
      accept: "application/json",
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      ...init?.headers,
    },
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Compiler service returned an invalid response.");
  }
  if (!response.ok) {
    const error = isRecord(payload) ? payload.error : null;
    const message =
      typeof error === "string"
        ? error === "not_found"
          ? "Compiler service is unavailable on the configured API server."
          : error.replaceAll("_", " ")
        : isRecord(error) && typeof error.message === "string"
          ? error.message
          : isRecord(payload) && typeof payload.message === "string"
            ? payload.message
            : `Compiler request failed (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return payload;
}

export async function fetchCompilerConfig(signal?: AbortSignal): Promise<CompilerConfig> {
  const payload = await requestJson("/v1/compiler-ai/config", null, { signal });
  if (
    !isRecord(payload) ||
    typeof payload.compilerEnabled !== "boolean" ||
    typeof payload.aiEnabled !== "boolean" ||
    !Array.isArray(payload.supportedLanguages)
  ) {
    throw new Error("Compiler configuration returned an unsupported response.");
  }
  const languages = payload.supportedLanguages.map((language): CompilerLanguage => {
    if (
      !isRecord(language) ||
      !isCompilerLanguageId(language.id) ||
      typeof language.label !== "string" ||
      typeof language.starterCode !== "string"
    ) {
      throw new Error("Compiler configuration returned an unsupported language.");
    }
    return {
      id: language.id,
      label: language.label,
      compiler: compilerIds[language.id],
      starterCode: language.starterCode,
    };
  });
  return {
    compilerEnabled: payload.compilerEnabled,
    aiEnabled: payload.aiEnabled,
    languages,
  };
}

export async function compileCode(
  accessToken: string,
  compiler: string,
  code: string,
  stdin: string,
): Promise<CompileResult> {
  const payload = await requestJson("/v1/compile", accessToken, {
    method: "POST",
    body: JSON.stringify({ compiler, code, stdin }),
  });
  if (!isRecord(payload)) throw new Error("Compiler returned an unsupported response.");
  const status =
    typeof payload.status === "string" || typeof payload.status === "number"
      ? String(payload.status)
      : null;
  const stringValue = (key: string) => {
    const value = payload[key];
    return typeof value === "string" ? value : "";
  };
  return {
    status,
    signal: stringValue("signal"),
    compilerOutput: stringValue("compiler_output"),
    compilerError: stringValue("compiler_error"),
    programOutput: stringValue("program_output"),
    programError: stringValue("program_error"),
  };
}

export async function askCodeAssistant(
  accessToken: string,
  language: CompilerLanguageId,
  code: string,
  prompt: string,
  stderr: string,
): Promise<AiAssistResult> {
  const payload = await requestJson("/v1/ai/assist", accessToken, {
    method: "POST",
    body: JSON.stringify({ language, code, prompt, stderr }),
  });
  if (
    !isRecord(payload) ||
    typeof payload.reply !== "string" ||
    typeof payload.provider !== "string"
  ) {
    throw new Error("AI assistant returned an unsupported response.");
  }
  return { reply: payload.reply, provider: payload.provider };
}
