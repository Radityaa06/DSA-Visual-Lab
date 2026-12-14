import { useEffect, useMemo, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import CodeRounded from "@mui/icons-material/CodeRounded";
import ContentCopyRounded from "@mui/icons-material/ContentCopyRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import LocalFireDepartmentRounded from "@mui/icons-material/LocalFireDepartmentRounded";
import QuizRounded from "@mui/icons-material/QuizRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import {
  claimDailyCheckin,
  claimDailyGem,
  fetchCheckinState,
  fetchDailyGem,
  fetchDailyProblem,
  fetchInterviewQuestions,
  fetchPromptTemplates,
  submitDailyProblem,
  type CheckinState,
  type DailyGemState,
  type DailyProblemState,
  type InterviewQuestion,
  type ProblemSubmissionResult,
  type PromptTemplate,
} from "../../api/daily-learning";

type ResourceStatus = "loading" | "ready" | "error";
interface Resource<T> {
  status: ResourceStatus;
  data: T | null;
  error: string;
}

function initialResource<T>(): Resource<T> {
  return { status: "loading", data: null, error: "" };
}

function loadResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  setter: (resource: Resource<T>) => void,
  signal: AbortSignal,
) {
  setter(initialResource<T>());
  loader(signal)
    .then((data) => {
      if (!signal.aborted) setter({ status: "ready", data, error: "" });
    })
    .catch((cause: unknown) => {
      if (signal.aborted) return;
      setter({
        status: "error",
        data: null,
        error: cause instanceof Error ? cause.message : "The request could not be completed.",
      });
    });
}

interface DailyLearningHubProps {
  accessToken: string | null;
  signedIn: boolean;
  authLoading: boolean;
  points: number;
  streakDays: number;
  dailyEnabled: boolean;
  interviewEnabled: boolean;
  vaultEnabled: boolean;
  onSignIn(): void;
  onAccountRefresh(): Promise<void>;
}

export default function DailyLearningHub({
  accessToken,
  signedIn,
  authLoading,
  points,
  streakDays,
  dailyEnabled,
  interviewEnabled,
  vaultEnabled,
  onSignIn,
  onAccountRefresh,
}: DailyLearningHubProps) {
  const [section, setSection] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [checkins, setCheckins] = useState<Resource<CheckinState>>({
    status: "ready",
    data: null,
    error: "",
  });
  const [problem, setProblem] = useState<Resource<DailyProblemState>>(initialResource);
  const [gem, setGem] = useState<Resource<DailyGemState>>(initialResource);
  const [interviews, setInterviews] = useState<Resource<InterviewQuestion[]>>(initialResource);
  const [prompts, setPrompts] = useState<Resource<PromptTemplate[]>>(initialResource);
  const [busyAction, setBusyAction] = useState<"checkin" | "gem" | "problem" | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [problemCode, setProblemCode] = useState("");
  const [language, setLanguage] = useState("cpp");
  const [problemResult, setProblemResult] = useState<ProblemSubmissionResult | null>(null);
  const [interviewQuery, setInterviewQuery] = useState("");
  const [promptQuery, setPromptQuery] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  const availableSections = useMemo(
    () =>
      [
        { id: 0, label: "Daily practice", enabled: dailyEnabled },
        { id: 1, label: "Interview prep", enabled: interviewEnabled },
        { id: 2, label: "Prompt vault", enabled: vaultEnabled },
      ].filter((item) => item.enabled),
    [dailyEnabled, interviewEnabled, vaultEnabled],
  );

  useEffect(() => {
    const controller = new AbortController();
    if (dailyEnabled) {
      loadResource(fetchDailyProblem, setProblem, controller.signal);
      loadResource(fetchDailyGem, setGem, controller.signal);
    } else {
      setProblem({ status: "ready", data: null, error: "" });
      setGem({ status: "ready", data: null, error: "" });
    }
    if (interviewEnabled) {
      loadResource(fetchInterviewQuestions, setInterviews, controller.signal);
    } else {
      setInterviews({ status: "ready", data: [], error: "" });
    }
    if (vaultEnabled) {
      loadResource(fetchPromptTemplates, setPrompts, controller.signal);
    } else {
      setPrompts({ status: "ready", data: [], error: "" });
    }
    return () => controller.abort();
  }, [dailyEnabled, interviewEnabled, reloadKey, vaultEnabled]);

  useEffect(() => {
    if (!dailyEnabled || !accessToken) {
      setCheckins({ status: "ready", data: null, error: "" });
      return;
    }
    const controller = new AbortController();
    loadResource(
      (signal) => fetchCheckinState(accessToken, signal),
      setCheckins,
      controller.signal,
    );
    return () => controller.abort();
  }, [accessToken, dailyEnabled, reloadKey]);

  useEffect(() => {
    if (!availableSections.some((item) => item.id === section)) {
      setSection(availableSections[0]?.id ?? 0);
    }
  }, [availableSections, section]);

  useEffect(() => {
    setProblemCode(problem.data?.problem?.starterCode || "");
    setProblemResult(null);
  }, [problem.data?.problem?.id]);

  const filteredInterviews = useMemo(() => {
    const normalized = interviewQuery.trim().toLowerCase();
    if (!normalized) return interviews.data || [];
    return (interviews.data || []).filter((item) =>
      `${item.subjectCode} ${item.difficulty} ${item.question} ${item.answer} ${item.tags}`
        .toLowerCase()
        .includes(normalized),
    );
  }, [interviewQuery, interviews.data]);

  const filteredPrompts = useMemo(() => {
    const normalized = promptQuery.trim().toLowerCase();
    if (!normalized) return prompts.data || [];
    return (prompts.data || []).filter((item) =>
      `${item.category} ${item.kind} ${item.subjectCode || ""} ${item.title} ${item.description} ${item.content} ${item.tags}`
        .toLowerCase()
        .includes(normalized),
    );
  }, [promptQuery, prompts.data]);

  const handleCheckin = async () => {
    if (!accessToken) {
      onSignIn();
      return;
    }
    setBusyAction("checkin");
    setActionError("");
    setActionMessage("");
    try {
      const result = await claimDailyCheckin(accessToken);
      setCheckins((current) => {
        const history = (current.data?.history || []).filter(
          (entry) => entry.date !== result.today,
        );
        if (!result.alreadyCheckedIn) {
          history.unshift({
            date: result.today,
            pointsAwarded: result.pointsEarned,
            streakDay: result.streakDays,
          });
        }
        return {
          status: "ready",
          error: "",
          data: {
            today: result.today,
            checkedToday: true,
            points: result.points,
            streakDays: result.streakDays,
            history: history.slice(0, 14),
          },
        };
      });
      setActionMessage(
        result.alreadyCheckedIn
          ? "Today's check-in is already recorded."
          : `Check-in complete. You earned ${result.pointsEarned} points.`,
      );
      await onAccountRefresh();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Check-in could not be saved.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleGemClaim = async () => {
    if (!accessToken) {
      onSignIn();
      return;
    }
    if (!gem.data?.gem) return;
    setBusyAction("gem");
    setActionError("");
    setActionMessage("");
    try {
      const result = await claimDailyGem(accessToken, gem.data.gem.id);
      setGem((current) =>
        current.data
          ? {
              status: "ready",
              error: "",
              data: {
                ...current.data,
                claimed: true,
                totalClaims: current.data.totalClaims + (result.alreadyClaimed ? 0 : 1),
              },
            }
          : current,
      );
      setActionMessage(
        result.alreadyClaimed
          ? "Today's gem has already been claimed."
          : `Gem claimed. You earned ${result.pointsEarned} points.`,
      );
      await onAccountRefresh();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "The gem could not be claimed.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleProblemSubmit = async () => {
    if (!accessToken) {
      onSignIn();
      return;
    }
    const activeProblem = problem.data?.problem;
    if (!activeProblem) return;
    setBusyAction("problem");
    setActionError("");
    setActionMessage("");
    setProblemResult(null);
    try {
      const result = await submitDailyProblem(
        accessToken,
        activeProblem.id,
        language,
        problemCode,
      );
      setProblemResult(result);
      if (result.passed) {
        setProblem((current) =>
          current.data
            ? {
                status: "ready",
                error: "",
                data: { ...current.data, solved: true },
              }
            : current,
        );
        setActionMessage(
          result.alreadySolved
            ? "This challenge is already on your solved list."
            : `All tests passed. You earned ${result.pointsEarned} points.`,
        );
        await onAccountRefresh();
      }
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Your solution could not be checked.");
    } finally {
      setBusyAction(null);
    }
  };

  const copyPrompt = async (prompt: PromptTemplate) => {
    setCopyMessage("");
    try {
      await navigator.clipboard.writeText(prompt.content);
      setCopyMessage(`Copied “${prompt.title}”.`);
    } catch {
      setCopyMessage("Clipboard access is unavailable. Select and copy the prompt text instead.");
    }
  };

  const retryData = () => setReloadKey((key) => key + 1);

  return (
    <Box className="daily-hub">
      <Box className="dashboard-heading">
        <Box>
          <Typography className="eyebrow">SHOW UP · SOLVE · GROW</Typography>
          <Typography component="h1" variant="h1" className="page-title">
            Daily learning
          </Typography>
          <Typography color="text.secondary" className="page-intro">
            Build a steady practice with focused learning tools and reusable resources.
          </Typography>
        </Box>
        {dailyEnabled && (
          <Stack direction="row" spacing={1}>
            <Chip
              icon={<LocalFireDepartmentRounded />}
              label={`${checkins.data?.streakDays ?? streakDays} day streak`}
              color="warning"
              variant="outlined"
            />
            <Chip label={`${checkins.data?.points ?? points} points`} color="primary" variant="outlined" />
          </Stack>
        )}
      </Box>

      {actionError && <Alert severity="error" onClose={() => setActionError("")}>{actionError}</Alert>}
      {actionMessage && <Alert severity="success" onClose={() => setActionMessage("")}>{actionMessage}</Alert>}
      {!signedIn && !authLoading && (
        <Alert
          severity="info"
          action={<Button color="inherit" size="small" onClick={onSignIn}>Sign in</Button>}
        >
          Browse daily content without an account. Sign in to check in, submit solutions, and claim points.
        </Alert>
      )}

      <Paper className="daily-tabs" elevation={0}>
        <Tabs
          value={section}
          onChange={(_event, value: number) => setSection(value)}
          aria-label="Daily learning sections"
          variant="scrollable"
          scrollButtons="auto"
        >
          {availableSections.map((item) => (
            <Tab
              key={item.id}
              value={item.id}
              label={item.label}
              id={`daily-tab-${item.id}`}
              aria-controls={`daily-panel-${item.id}`}
            />
          ))}
        </Tabs>
      </Paper>

      {section === 0 && dailyEnabled && (
        <Box role="tabpanel" id="daily-panel-0" aria-labelledby="daily-tab-0" className="daily-panel">
          <Box className="daily-feature-grid">
            <Card className="daily-feature-card">
              <CardContent>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                  <Avatar className="daily-feature-icon"><LocalFireDepartmentRounded /></Avatar>
                  <Box>
                    <Typography className="eyebrow">DAILY CHECK-IN</Typography>
                    <Typography variant="h3">Keep your streak alive</Typography>
                  </Box>
                </Stack>
                <Typography color="text.secondary" sx={{ mt: 2 }}>
                  Check in once a day to earn points. Your streak bonus grows with consecutive days.
                </Typography>
                {checkins.status === "loading" && <CircularProgress size={22} sx={{ mt: 2 }} />}
                {checkins.status === "error" && (
                  <Alert
                    severity="warning"
                    action={<Button color="inherit" size="small" onClick={retryData}>Retry</Button>}
                    sx={{ mt: 2 }}
                  >
                    {checkins.error}
                  </Alert>
                )}
                {checkins.data && (
                  <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: "wrap" }}>
                    <Chip size="small" label={`${checkins.data.streakDays} day streak`} />
                    <Chip size="small" label={`${checkins.data.history.length} recent check-ins`} />
                  </Stack>
                )}
                <Button
                  variant={checkins.data?.checkedToday ? "outlined" : "contained"}
                  startIcon={checkins.data?.checkedToday ? <CheckCircleRounded /> : <LocalFireDepartmentRounded />}
                  disabled={authLoading || busyAction !== null || checkins.status === "loading" || checkins.data?.checkedToday}
                  onClick={() => void handleCheckin()}
                  sx={{ mt: 2 }}
                >
                  {checkins.data?.checkedToday
                    ? "Checked in today"
                    : busyAction === "checkin"
                      ? "Saving…"
                      : signedIn
                        ? "Check in"
                        : "Sign in to check in"}
                </Button>
              </CardContent>
            </Card>

            <Card className="daily-feature-card">
              <CardContent>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                  <Avatar className="daily-feature-icon daily-gem-icon"><AutoAwesomeRounded /></Avatar>
                  <Box>
                    <Typography className="eyebrow">TODAY’S GEM</Typography>
                    <Typography variant="h3">One useful idea</Typography>
                  </Box>
                </Stack>
                {gem.status === "loading" && <CircularProgress size={22} sx={{ mt: 2 }} />}
                {gem.status === "error" && (
                  <Alert
                    severity="warning"
                    action={<Button color="inherit" size="small" onClick={retryData}>Retry</Button>}
                    sx={{ mt: 2 }}
                  >
                    {gem.error}
                  </Alert>
                )}
                {gem.status === "ready" && !gem.data?.gem && (
                  <Typography color="text.secondary" sx={{ mt: 2 }}>
                    No gem has been published for today yet.
                  </Typography>
                )}
                {gem.data?.gem && (
                  <>
                    <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                      <Chip size="small" label={gem.data.gem.category} />
                      <Chip size="small" label={`${gem.data.gem.points} points`} variant="outlined" />
                    </Stack>
                    <Typography variant="h3" sx={{ mt: 2 }}>{gem.data.gem.title}</Typography>
                    <Typography color="text.secondary" sx={{ mt: 1, whiteSpace: "pre-wrap" }}>
                      {gem.data.gem.summary}
                    </Typography>
                    {gem.data.gem.codeSnippet && (
                      <Box component="pre" className="daily-code">{gem.data.gem.codeSnippet}</Box>
                    )}
                    <Button
                      variant={gem.data.claimed ? "outlined" : "contained"}
                      startIcon={gem.data.claimed ? <CheckCircleRounded /> : <AutoAwesomeRounded />}
                      disabled={authLoading || busyAction !== null || gem.data.claimed}
                      onClick={() => void handleGemClaim()}
                      sx={{ mt: 2 }}
                    >
                      {gem.data.claimed
                        ? "Gem claimed"
                        : busyAction === "gem"
                          ? "Claiming…"
                          : signedIn
                            ? "Claim daily gem"
                            : "Sign in to claim"}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="daily-feature-card daily-problem-card">
              <CardContent>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between" }}>
                  <Box>
                    <Typography className="eyebrow">DAILY CODING CHALLENGE</Typography>
                    <Typography variant="h2">Solve a little today</Typography>
                  </Box>
                  {problem.data?.problem && (
                    <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
                      <Chip size="small" label={problem.data.problem.subjectCode} variant="outlined" />
                      <Chip size="small" label={problem.data.problem.difficulty} />
                      <Chip size="small" label={`${problem.data.problem.points} points`} color="primary" variant="outlined" />
                    </Stack>
                  )}
                </Stack>
                {problem.status === "loading" && <CircularProgress size={22} sx={{ mt: 2 }} />}
                {problem.status === "error" && (
                  <Alert
                    severity="warning"
                    action={<Button color="inherit" size="small" onClick={retryData}>Retry</Button>}
                    sx={{ mt: 2 }}
                  >
                    {problem.error}
                  </Alert>
                )}
                {problem.status === "ready" && !problem.data?.problem && (
                  <Paper className="daily-empty" elevation={0}>
                    <CodeRounded />
                    <Typography variant="h3">No challenge published today</Typography>
                    <Typography color="text.secondary">
                      Check back later for a new programming problem.
                    </Typography>
                  </Paper>
                )}
                {problem.data?.problem && (
                  <>
                    <Typography variant="h3" sx={{ mt: 2 }}>{problem.data.problem.title}</Typography>
                    <Typography className="daily-problem-statement" color="text.secondary">
                      {problem.data.problem.statement}
                    </Typography>
                    {problem.data.problem.sampleIO && (
                      <Box>
                        <Typography variant="subtitle2">Sample input / output</Typography>
                        <Box component="pre" className="daily-code">{problem.data.problem.sampleIO}</Box>
                      </Box>
                    )}
                    {problem.data.problem.hints.length > 0 && (
                      <Accordion className="daily-hints" disableGutters>
                        <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                          <Typography>Hints ({problem.data.problem.hints.length})</Typography>
                        </AccordionSummary>
                        <AccordionDetails>
                          <Stack spacing={1}>
                            {problem.data.problem.hints.map((hint, index) => (
                              <Typography key={`${index}-${hint}`} color="text.secondary">
                                {index + 1}. {hint}
                              </Typography>
                            ))}
                          </Stack>
                        </AccordionDetails>
                      </Accordion>
                    )}
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2 }}>
                      <TextField
                        select
                        size="small"
                        label="Language"
                        value={language}
                        onChange={(event) => setLanguage(event.target.value)}
                        sx={{ minWidth: 160 }}
                      >
                        <MenuItem value="cpp">C++</MenuItem>
                        <MenuItem value="c">C</MenuItem>
                        <MenuItem value="java">Java</MenuItem>
                        <MenuItem value="python">Python</MenuItem>
                        <MenuItem value="javascript">JavaScript</MenuItem>
                      </TextField>
                      {problem.data.solved && <Chip icon={<CheckCircleRounded />} label="Solved today" color="success" />}
                    </Stack>
                    <TextField
                      multiline
                      minRows={9}
                      maxRows={24}
                      fullWidth
                      label="Your solution"
                      value={problemCode}
                      onChange={(event) => setProblemCode(event.target.value)}
                      slotProps={{ htmlInput: { maxLength: 64 * 1024, spellCheck: false } }}
                      sx={{ mt: 2, "& textarea": { fontFamily: "monospace", fontSize: 13 } }}
                    />
                    {problemResult && (
                      <Alert severity={problemResult.passed ? "success" : "error"} sx={{ mt: 2 }}>
                        {problemResult.passed
                          ? "All hidden test cases passed."
                          : `${problemResult.testResults.filter((test) => test.passed).length} of ${problemResult.testResults.length} test cases passed.`}
                      </Alert>
                    )}
                    <Button
                      variant="contained"
                      startIcon={<CodeRounded />}
                      disabled={authLoading || busyAction !== null || !problemCode.trim() || problem.data.solved}
                      onClick={() => void handleProblemSubmit()}
                      sx={{ mt: 2 }}
                    >
                      {busyAction === "problem"
                        ? "Running tests…"
                        : problem.data.solved
                          ? "Challenge solved"
                          : signedIn
                            ? "Run hidden tests"
                            : "Sign in to submit"}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </Box>
        </Box>
      )}

      {section === 1 && interviewEnabled && (
        <Box role="tabpanel" id="daily-panel-1" aria-labelledby="daily-tab-1" className="daily-panel">
          <Box className="dashboard-section-heading">
            <Box>
              <Typography className="eyebrow">INTERVIEW PREPARATION</Typography>
              <Typography variant="h2">Practice explaining the why</Typography>
            </Box>
            <TextField
              size="small"
              value={interviewQuery}
              onChange={(event) => setInterviewQuery(event.target.value)}
              placeholder="Search questions"
              aria-label="Search interview questions"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRounded fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Box>
          {interviews.status === "loading" && <CircularProgress size={24} />}
          {interviews.status === "error" && (
            <Alert severity="warning" action={<Button color="inherit" onClick={retryData}>Retry</Button>}>
              {interviews.error}
            </Alert>
          )}
          {interviews.status === "ready" && filteredInterviews.length === 0 && (
            <Paper className="daily-empty" elevation={0}>
              <QuizRounded />
              <Typography variant="h3">No matching interview questions</Typography>
              <Typography color="text.secondary">Try a different keyword or check back when questions are published.</Typography>
            </Paper>
          )}
          {filteredInterviews.map((item) => (
            <Accordion key={item.id} className="interview-question" disableGutters>
              <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                <Box>
                  <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                    <Chip size="small" label={item.subjectCode} variant="outlined" />
                    <Chip size="small" label={item.difficulty} />
                  </Stack>
                  <Typography>{item.question}</Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Typography color="text.secondary" sx={{ whiteSpace: "pre-wrap" }}>
                  {item.answer}
                </Typography>
                {item.tags && <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>{item.tags}</Typography>}
              </AccordionDetails>
            </Accordion>
          ))}
        </Box>
      )}

      {section === 2 && vaultEnabled && (
        <Box role="tabpanel" id="daily-panel-2" aria-labelledby="daily-tab-2" className="daily-panel">
          <Box className="dashboard-section-heading">
            <Box>
              <Typography className="eyebrow">PROMPT VAULT</Typography>
              <Typography variant="h2">Reusable learning prompts</Typography>
              <Typography color="text.secondary">
                Search curated prompts and copy one into your learning workflow.
              </Typography>
            </Box>
            <TextField
              size="small"
              value={promptQuery}
              onChange={(event) => setPromptQuery(event.target.value)}
              placeholder="Search prompts"
              aria-label="Search prompt vault"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRounded fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Box>
          {copyMessage && <Alert severity="info" onClose={() => setCopyMessage("")}>{copyMessage}</Alert>}
          {prompts.status === "loading" && <CircularProgress size={24} />}
          {prompts.status === "error" && (
            <Alert severity="warning" action={<Button color="inherit" onClick={retryData}>Retry</Button>}>
              {prompts.error}
            </Alert>
          )}
          {prompts.status === "ready" && filteredPrompts.length === 0 && (
            <Paper className="daily-empty" elevation={0}>
              <ContentCopyRounded />
              <Typography variant="h3">No matching prompts</Typography>
              <Typography color="text.secondary">Try a different search or check back when prompts are published.</Typography>
            </Paper>
          )}
          <Box className="prompt-grid">
            {filteredPrompts.map((prompt) => (
              <Card className="prompt-card" key={prompt.id}>
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                    <Chip size="small" label={prompt.category} />
                    <Chip size="small" label={prompt.kind} variant="outlined" />
                    {prompt.featured && <Chip size="small" label="Featured" color="primary" />}
                    {prompt.subjectCode && <Chip size="small" label={prompt.subjectCode} variant="outlined" />}
                  </Stack>
                  <Typography variant="h3" sx={{ mt: 1.5 }}>{prompt.title}</Typography>
                  {prompt.description && <Typography color="text.secondary">{prompt.description}</Typography>}
                  <Box component="pre" className="daily-code prompt-content">{prompt.content}</Box>
                  {prompt.tags && <Typography variant="caption" color="text.secondary">{prompt.tags}</Typography>}
                  <Button
                    size="small"
                    startIcon={<ContentCopyRounded />}
                    onClick={() => void copyPrompt(prompt)}
                    sx={{ display: "flex", mt: 1 }}
                  >
                    Copy prompt
                  </Button>
                </CardContent>
              </Card>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}
