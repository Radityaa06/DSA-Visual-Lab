import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AutoFixHighRounded from "@mui/icons-material/AutoFixHighRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import ReplayRounded from "@mui/icons-material/ReplayRounded";
import {
  askCodeAssistant,
  compileCode,
  FALLBACK_COMPILER_LANGUAGES,
  fetchCompilerConfig,
  type AiAssistResult,
  type CompileResult,
  type CompilerConfig,
  type CompilerLanguageId,
} from "../../api/compiler";

type ConfigState =
  | { status: "loading"; data: null; error: "" }
  | { status: "ready"; data: CompilerConfig; error: "" }
  | { status: "error"; data: null; error: string };

interface CompilerStudioProps {
  accessToken: string | null;
  authLoading: boolean;
  onSignIn(): void;
}

function providerLabel(provider: string): string {
  if (provider === "gemini-2.5-flash") return "Gemini";
  if (provider === "cloudflare-workers-ai") return "Cloudflare Workers AI";
  if (provider === "tracelab-built-in-analyzer") return "TraceLab static analyzer";
  return provider;
}

function outputText(value: string): string {
  return value.trim() ? value : "No output.";
}

export default function CompilerStudio({
  accessToken,
  authLoading,
  onSignIn,
}: CompilerStudioProps) {
  const [config, setConfig] = useState<ConfigState>({
    status: "loading",
    data: null,
    error: "",
  });
  const [languageId, setLanguageId] = useState<CompilerLanguageId>("cpp");
  const [code, setCode] = useState(FALLBACK_COMPILER_LANGUAGES[0].starterCode);
  const [stdin, setStdin] = useState("");
  const [prompt, setPrompt] = useState("Explain this code and suggest edge cases.");
  const [busy, setBusy] = useState<"compile" | "assistant" | null>(null);
  const [compileResult, setCompileResult] = useState<CompileResult | null>(null);
  const [assistantResult, setAssistantResult] = useState<AiAssistResult | null>(null);
  const [compileError, setCompileError] = useState("");
  const [assistantError, setAssistantError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchCompilerConfig(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setConfig({ status: "ready", data, error: "" });
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setConfig({
            status: "error",
            data: null,
            error: cause instanceof Error ? cause.message : "Compiler configuration could not be loaded.",
          });
        }
      });
    return () => controller.abort();
  }, []);

  const languages = useMemo(
    () =>
      config.status === "ready"
        ? config.data.languages
        : FALLBACK_COMPILER_LANGUAGES,
    [config],
  );
  const currentLanguage =
    languages.find((language) => language.id === languageId) || languages[0] || null;

  useEffect(() => {
    if (!currentLanguage || currentLanguage.id === languageId) return;
    setLanguageId(currentLanguage.id);
    setCode(currentLanguage.starterCode);
  }, [currentLanguage, languageId]);

  const compilerEnabled =
    config.status !== "ready" || config.data.compilerEnabled;
  const assistantEnabled =
    config.status !== "ready" || config.data.aiEnabled;
  const controlsLoading = config.status === "loading";

  const resetLanguage = () => {
    if (!currentLanguage) return;
    setCode(currentLanguage.starterCode);
    setStdin("");
    setCompileResult(null);
    setAssistantResult(null);
    setCompileError("");
    setAssistantError("");
  };

  const handleCompile = async () => {
    if (!accessToken) {
      onSignIn();
      return;
    }
    if (!currentLanguage) return;
    setBusy("compile");
    setCompileResult(null);
    setCompileError("");
    setAssistantResult(null);
    setAssistantError("");
    try {
      const result = await compileCode(
        accessToken,
        currentLanguage.compiler,
        code,
        stdin,
      );
      setCompileResult(result);
    } catch (cause) {
      setCompileError(cause instanceof Error ? cause.message : "Compilation failed.");
    } finally {
      setBusy(null);
    }
  };

  const handleAssistant = async () => {
    if (!accessToken) {
      onSignIn();
      return;
    }
    if (!currentLanguage) return;
    setBusy("assistant");
    setAssistantResult(null);
    setAssistantError("");
    try {
      const stderr = [compileResult?.compilerError, compileResult?.programError]
        .filter(Boolean)
        .join("\n");
      const result = await askCodeAssistant(
        accessToken,
        currentLanguage.id,
        code,
        prompt,
        stderr,
      );
      setAssistantResult(result);
    } catch (cause) {
      setAssistantError(cause instanceof Error ? cause.message : "AI assistance failed.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Box className="compiler-studio">
      <Box className="dashboard-heading">
        <Box>
          <Typography className="eyebrow">WRITE · RUN · UNDERSTAND</Typography>
          <Typography component="h1" variant="h1" className="page-title">
            Compiler &amp; AI
          </Typography>
          <Typography color="text.secondary" className="page-intro">
            Run a small program, inspect the output, and ask for help with the code in your editor.
          </Typography>
        </Box>
        <Chip label="Capped code execution" color="primary" variant="outlined" />
      </Box>

      <Alert severity="info">
        When you submit, code and input go to the configured compiler service; AI requests go to the configured AI provider. Avoid credentials and private data. Requests require sign-in and are rate-limited.
      </Alert>
      {config.status === "loading" && (
        <Alert severity="info" icon={<CircularProgress size={18} />}>
          Loading compiler settings…
        </Alert>
      )}
      {config.status === "error" && (
        <Alert severity="warning">
          {config.error} Showing built-in language presets; live execution still needs a TraceLab Worker API target.
        </Alert>
      )}
      {config.status === "ready" && !config.data.compilerEnabled && (
        <Alert severity="warning">The compiler has been disabled by an administrator.</Alert>
      )}
      {config.status === "ready" && !config.data.aiEnabled && (
        <Alert severity="warning">The AI assistant has been disabled by an administrator.</Alert>
      )}
      {languages.length === 0 && (
        <Alert severity="warning">No languages are currently enabled for the compiler.</Alert>
      )}

      <Paper className="compiler-editor" elevation={0}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}
        >
          <TextField
            select
            size="small"
            label="Language"
            value={currentLanguage?.id || ""}
            disabled={controlsLoading || languages.length === 0}
            onChange={(event) => {
              const next = languages.find((item) => item.id === event.target.value);
              if (!next) return;
              setLanguageId(next.id);
              setCode(next.starterCode);
              setCompileResult(null);
              setAssistantResult(null);
              setCompileError("");
              setAssistantError("");
            }}
            sx={{ minWidth: 180 }}
          >
            {languages.map((language) => (
              <MenuItem key={language.id} value={language.id}>{language.label}</MenuItem>
            ))}
          </TextField>
          <Stack direction="row" spacing={1}>
            <Button
              startIcon={<ReplayRounded />}
              onClick={resetLanguage}
              disabled={!currentLanguage || busy !== null}
            >
              Reset starter code
            </Button>
            <Button
              variant="contained"
              startIcon={busy === "compile" ? <CircularProgress size={16} color="inherit" /> : <PlayArrowRounded />}
              onClick={() => void handleCompile()}
              disabled={
                authLoading ||
                busy !== null ||
                controlsLoading ||
                !compilerEnabled ||
                !currentLanguage ||
                code.length === 0
              }
            >
              {busy === "compile" ? "Running…" : accessToken ? "Run code" : "Sign in to run"}
            </Button>
          </Stack>
        </Stack>

        <TextField
          className="compiler-code-input"
          multiline
          minRows={16}
          maxRows={32}
          fullWidth
          label="Code"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setCompileResult(null);
            setAssistantResult(null);
            setCompileError("");
            setAssistantError("");
          }}
          slotProps={{ htmlInput: { maxLength: 24_000, spellCheck: false } }}
          sx={{ mt: 2, "& textarea": { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13, lineHeight: 1.65 } }}
        />
        <TextField
          multiline
          minRows={3}
          maxRows={8}
          fullWidth
          label="Standard input (optional)"
          value={stdin}
          onChange={(event) => {
            setStdin(event.target.value);
            setCompileResult(null);
            setCompileError("");
          }}
          slotProps={{ htmlInput: { maxLength: 16_384, spellCheck: false } }}
          sx={{ mt: 2, "& textarea": { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13 } }}
        />

        {compileError && <Alert severity="error">{compileError}</Alert>}
        {compileResult && (
          <Paper className="compiler-output" elevation={0}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
              <Typography variant="h3">Run result</Typography>
              <Chip
                size="small"
                color={
                  compileResult.status === "0" &&
                  !compileResult.compilerError &&
                  !compileResult.programError
                    ? "success"
                    : "warning"
                }
                label={compileResult.status === "0" ? "Finished" : `Status ${compileResult.status ?? "unknown"}`}
              />
              {compileResult.signal && <Chip size="small" label={`Signal ${compileResult.signal}`} />}
            </Stack>
            {compileResult.compilerOutput && (
              <OutputBlock label="Compiler output" value={compileResult.compilerOutput} />
            )}
            {compileResult.compilerError && (
              <OutputBlock label="Compiler errors" value={compileResult.compilerError} error />
            )}
            <OutputBlock label="Program output" value={outputText(compileResult.programOutput)} />
            {compileResult.programError && (
              <OutputBlock label="Program errors" value={compileResult.programError} error />
            )}
          </Paper>
        )}

        <Divider />
        <Box className="assistant-panel">
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between" }}>
            <Box>
              <Typography className="eyebrow">CODE TUTOR</Typography>
              <Typography variant="h2">Ask the assistant</Typography>
            </Box>
            <Button
              variant="outlined"
              startIcon={busy === "assistant" ? <CircularProgress size={16} /> : <AutoFixHighRounded />}
              onClick={() => void handleAssistant()}
              disabled={
                authLoading ||
                busy !== null ||
                controlsLoading ||
                !assistantEnabled ||
                !currentLanguage ||
                code.length === 0 ||
                !prompt.trim()
              }
            >
              {busy === "assistant" ? "Thinking…" : accessToken ? "Explain my code" : "Sign in to ask"}
            </Button>
          </Stack>
          <TextField
            fullWidth
            label="What should the assistant focus on?"
            value={prompt}
            onChange={(event) => {
              setPrompt(event.target.value);
              setAssistantResult(null);
              setAssistantError("");
            }}
            helperText={`${prompt.length}/2000 characters`}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
          />
          {assistantError && <Alert severity="error">{assistantError}</Alert>}
          {assistantResult && (
            <Paper className="assistant-result" elevation={0}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Typography variant="h3">Code review</Typography>
                <Chip size="small" label={providerLabel(assistantResult.provider)} variant="outlined" />
              </Stack>
              <Typography className="assistant-reply">{assistantResult.reply}</Typography>
              <Typography variant="caption" color="text.secondary">
                Review generated suggestions and verify them with your own tests.
              </Typography>
            </Paper>
          )}
        </Box>
      </Paper>
    </Box>
  );
}

function OutputBlock({
  label,
  value,
  error = false,
}: {
  label: string;
  value: string;
  error?: boolean;
}) {
  return (
    <Box className={`compiler-output-block ${error ? "is-error" : ""}`}>
      <Typography variant="subtitle2">{label}</Typography>
      <Box component="pre">{value}</Box>
    </Box>
  );
}
