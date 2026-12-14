export interface VisualizerConfig {
  configured: boolean;
  title: string;
  description: string;
  instructions: string;
  exampleInputs: string[];
  defaultValues: Record<string, unknown>;
  stepExplanations: string[];
  walkthrough: string[];
  speedPresets: number[];
  isEnabled: boolean;
  isVisible: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringList(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`Visualizer ${label} returned an unsupported response.`);
  }
  return value;
}

export async function fetchVisualizerConfig(
  subjectCode: string,
  topicKey: string,
  signal?: AbortSignal,
): Promise<VisualizerConfig> {
  const response = await fetch(
    `/v1/visualizers/${encodeURIComponent(subjectCode)}/${encodeURIComponent(topicKey)}`,
    { headers: { accept: "application/json" }, signal },
  );
  if (!response.ok) {
    throw new Error(`Visualizer settings could not be loaded (HTTP ${response.status}).`);
  }
  const payload: unknown = await response.json();
  if (
    !isRecord(payload) ||
    typeof payload.configured !== "boolean" ||
    (payload.title !== undefined && typeof payload.title !== "string") ||
    (payload.description !== undefined && typeof payload.description !== "string") ||
    (payload.instructions !== undefined && typeof payload.instructions !== "string") ||
    (payload.isEnabled !== undefined && typeof payload.isEnabled !== "boolean") ||
    (payload.isVisible !== undefined && typeof payload.isVisible !== "boolean")
  ) {
    throw new Error("Visualizer settings returned an unsupported response.");
  }

  const defaults = payload.defaultValues ?? {};
  const examples = payload.exampleInputs ?? [];
  const speedPresets = payload.speedPresets ?? [0.5, 1, 1.5, 2];
  if (
    !isRecord(defaults) ||
    !Array.isArray(examples) ||
    !examples.every((example) => typeof example === "string") ||
    !Array.isArray(speedPresets) ||
    !speedPresets.every(
      (speed) => typeof speed === "number" && Number.isFinite(speed) && speed > 0 && speed <= 4,
    )
  ) {
    throw new Error("Visualizer settings returned invalid presets.");
  }
  return {
    configured: payload.configured,
    title: typeof payload.title === "string" ? payload.title : "",
    description: typeof payload.description === "string" ? payload.description : "",
    instructions: typeof payload.instructions === "string" ? payload.instructions : "",
    exampleInputs: examples,
    defaultValues: defaults,
    stepExplanations: payload.stepExplanations === undefined
      ? []
      : stringList(payload.stepExplanations, "step explanations"),
    walkthrough: payload.walkthrough === undefined
      ? []
      : stringList(payload.walkthrough, "walkthrough"),
    speedPresets,
    isEnabled: payload.isEnabled !== false,
    isVisible: payload.isVisible !== false,
  };
}
