import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import QuizOutlined from "@mui/icons-material/QuizOutlined";
import ReplayRounded from "@mui/icons-material/ReplayRounded";
import TimerOutlined from "@mui/icons-material/TimerOutlined";
import {
  fetchExamDates,
  fetchLeaderboard,
  fetchQuizQuestions,
  fetchRevisionQuestions,
  submitQuizAttempt,
  type QuizAttemptResult,
  type ExamDate,
  type LeaderboardEntry,
  type QuizQuestion,
  type QuizResultItem,
  type RevisionQuestion,
} from "../../api/exams";

const SUBJECTS = [
  ["ALL", "All subjects"],
  ["CSE205", "Data Structures & Algorithms"],
  ["CSE202", "Object Oriented Programming"],
  ["CSE310", "Programming in Java"],
  ["CSE326", "Internet Programming"],
  ["INT108", "Python Programming"],
  ["INT306", "Database Management Systems"],
  ["CSE101", "Computer Programming"],
] as const;

const DEFAULT_EXAM_DATES: ExamDate[] = [
  { id: "ex-mte", title: "Mid-Term Examination (MTE)", code: "ALL", date: "2027-03-10", weightage: "20% · Units 1–3" },
  { id: "ex-ete", title: "End-Term Examination (ETE)", code: "ALL", date: "2027-05-12", weightage: "50% · Units 1–6" },
  { id: "ex-lab", title: "Practical & Viva Assessment", code: "CSE205", date: "2027-04-28", weightage: "Live Trace & Coding" },
];

const FORMULA_SHEETS = [
  {
    code: "CSE205",
    title: "Sorting & graph complexities",
    items: [
      "QuickSort: average O(n log n), worst O(n²); in-place.",
      "MergeSort: O(n log n) in all cases; stable, O(n) auxiliary space.",
      "HeapSort: O(n log n) in all cases; in-place, not stable.",
      "BFS / DFS: O(V + E) with an adjacency list.",
      "Dijkstra with a min-heap: O((V + E) log V), non-negative weights.",
    ],
  },
  {
    code: "INT306",
    title: "Database normalization & keys",
    items: [
      "1NF: every attribute contains atomic values.",
      "2NF: no partial dependency on part of a candidate key.",
      "3NF: no transitive dependency on a key.",
      "BCNF: every non-trivial determinant is a superkey.",
      "Logical query order: FROM / JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY.",
    ],
  },
  {
    code: "CSE202 · CSE310",
    title: "OOP, dispatch & exceptions",
    items: [
      "Virtual dispatch selects an override using the runtime object type.",
      "A virtual C++ base destructor enables correct derived destruction.",
      "Java HashMap is average O(1); TreeMap operations are O(log n).",
      "Java checked exceptions are enforced at compile time; RuntimeException is unchecked.",
    ],
  },
  {
    code: "CSE101 · INT108 · CSE326",
    title: "Memory, Python & event loop",
    items: [
      "C malloc returns uninitialized storage; calloc zero-initializes allocated bytes.",
      "Python list / dict / set are mutable; tuple / str are immutable.",
      "JavaScript scheduling: current stack → microtasks → next task queue turn.",
    ],
  },
];

type ExamStage = "setup" | "attempt" | "results";
type ExamTab = "schedule" | "practice" | "revision" | "leaderboard" | "formula";

function daysUntil(date: string): number | null {
  const timestamp = Date.parse(date);
  if (!Number.isFinite(timestamp)) return null;
  return Math.ceil((timestamp - Date.now()) / 86400000);
}

interface ExamCenterProps {
  accessToken: string | null;
  signedIn: boolean;
  authLoading: boolean;
  onSignIn(): void;
  onAttemptSubmitted(): Promise<void>;
}

function shuffleQuestions(questions: QuizQuestion[]): QuizQuestion[] {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remaining = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remaining}`;
}

export default function ExamCenter({
  accessToken,
  signedIn,
  authLoading,
  onSignIn,
  onAttemptSubmitted,
}: ExamCenterProps) {
  const [subjectCode, setSubjectCode] = useState("ALL");
  const [activeTab, setActiveTab] = useState<ExamTab>("schedule");
  const [requestedCount, setRequestedCount] = useState(10);
  const [questionStatus, setQuestionStatus] = useState<"loading" | "ready" | "error">("loading");
  const [questionError, setQuestionError] = useState("");
  const [bank, setBank] = useState<QuizQuestion[]>([]);
  const [stage, setStage] = useState<ExamStage>("setup");
  const [attemptQuestions, setAttemptQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [result, setResult] = useState<QuizAttemptResult | null>(null);
  const [submissionBusy, setSubmissionBusy] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const submissionLock = useRef(false);
  const timedSubmissionStarted = useRef(false);
  const [examDates, setExamDates] = useState<ExamDate[]>(DEFAULT_EXAM_DATES);
  const [scheduleStatus, setScheduleStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [scheduleError, setScheduleError] = useState("");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardStatus, setLeaderboardStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [leaderboardError, setLeaderboardError] = useState("");
  const [revisionQuestions, setRevisionQuestions] = useState<RevisionQuestion[]>([]);
  const [revisionStatus, setRevisionStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [revisionError, setRevisionError] = useState("");
  const [revisionAnswers, setRevisionAnswers] = useState<Record<string, number>>({});
  const [revisionResults, setRevisionResults] = useState<Record<string, QuizResultItem>>({});
  const [revisionBusyId, setRevisionBusyId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setQuestionStatus("loading");
    setQuestionError("");
    setBank([]);
    fetchQuizQuestions(subjectCode, controller.signal)
      .then((questions) => {
        setBank(questions);
        setQuestionStatus("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setQuestionError(
          cause instanceof Error
            ? cause.message
            : "The quiz bank could not be loaded.",
        );
        setQuestionStatus("error");
      });
    return () => controller.abort();
  }, [subjectCode]);

  useEffect(() => {
    const controller = new AbortController();
    setScheduleStatus("loading");
    setScheduleError("");
    fetchExamDates(controller.signal)
      .then((dates) => {
        setExamDates(dates);
        setScheduleStatus("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setExamDates(DEFAULT_EXAM_DATES);
        setScheduleStatus("fallback");
        setScheduleError(
          cause instanceof Error
            ? `Showing the built-in schedule because live settings could not load: ${cause.message}`
            : "Showing the built-in schedule because live settings could not load.",
        );
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (activeTab !== "leaderboard") return;
    const controller = new AbortController();
    setLeaderboardStatus("loading");
    setLeaderboardError("");
    fetchLeaderboard(controller.signal)
      .then((entries) => {
        setLeaderboard(entries);
        setLeaderboardStatus("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setLeaderboardError(
          cause instanceof Error ? cause.message : "Leaderboard could not be loaded.",
        );
        setLeaderboardStatus("error");
      });
    return () => controller.abort();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "revision") return;
    if (!accessToken) {
      setRevisionStatus("ready");
      setRevisionQuestions([]);
      setRevisionError("");
      return;
    }

    const controller = new AbortController();
    setRevisionStatus("loading");
    setRevisionError("");
    fetchRevisionQuestions(accessToken, controller.signal)
      .then((questions) => {
        setRevisionQuestions(questions);
        setRevisionAnswers({});
        setRevisionResults({});
        setRevisionStatus("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setRevisionError(
          cause instanceof Error ? cause.message : "Revision queue could not be loaded.",
        );
        setRevisionStatus("error");
      });
    return () => controller.abort();
  }, [accessToken, activeTab]);

  const finishAttempt = useCallback(async () => {
    if (!accessToken) {
      setSubmissionError("Your sign-in session is unavailable. Sign in again to submit this exam.");
      return;
    }
    if (submissionLock.current || attemptQuestions.length === 0) return;
    submissionLock.current = true;
    setSubmissionBusy(true);
    setSubmissionError("");
    try {
      const submittedAnswers = attemptQuestions.map((question) => ({
        questionId: question.id,
        selectedIndex: answers[question.id] ?? -1,
      }));
      const submittedResult = await submitQuizAttempt(accessToken, subjectCode, submittedAnswers);
      setResult(submittedResult);
      setStage("results");
      void onAttemptSubmitted();
    } catch (cause) {
      submissionLock.current = false;
      setSubmissionError(
        cause instanceof Error ? cause.message : "The exam could not be submitted.",
      );
    } finally {
      setSubmissionBusy(false);
    }
  }, [accessToken, answers, attemptQuestions, onAttemptSubmitted, subjectCode]);

  const submitRevisionAnswer = useCallback(async (question: RevisionQuestion) => {
    if (!accessToken) {
      onSignIn();
      return;
    }
    const selectedIndex = revisionAnswers[question.id];
    if (
      selectedIndex === undefined ||
      revisionResults[question.id] ||
      revisionBusyId !== null
    ) return;

    setRevisionBusyId(question.id);
    setRevisionError("");
    try {
      const attempt = await submitQuizAttempt(accessToken, question.subjectCode, [{
        questionId: question.id,
        selectedIndex,
      }]);
      const reviewed = attempt.results.find((item) => item.questionId === question.id);
      if (!reviewed) throw new Error("Revision answer could not be graded.");
      setRevisionResults((current) => ({ ...current, [question.id]: reviewed }));
      void onAttemptSubmitted();
    } catch (cause) {
      setRevisionError(
        cause instanceof Error ? cause.message : "Revision answer could not be submitted.",
      );
    } finally {
      setRevisionBusyId(null);
    }
  }, [
    accessToken,
    onAttemptSubmitted,
    onSignIn,
    revisionAnswers,
    revisionBusyId,
    revisionResults,
  ]);

  useEffect(() => {
    if (stage !== "attempt" || submissionBusy) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, submissionBusy]);

  useEffect(() => {
    if (
      stage === "attempt" &&
      remainingSeconds === 0 &&
      attemptQuestions.length &&
      !timedSubmissionStarted.current
    ) {
      timedSubmissionStarted.current = true;
      void finishAttempt();
    }
  }, [attemptQuestions.length, finishAttempt, remainingSeconds, stage]);

  const resultByQuestion = useMemo(
    () => new Map((result?.results || []).map((item) => [item.questionId, item])),
    [result],
  );
  const currentQuestion = attemptQuestions[currentIndex];
  const answeredCount = attemptQuestions.filter(
    (question) => answers[question.id] !== undefined,
  ).length;

  const startAttempt = () => {
    if (!signedIn || !accessToken) {
      onSignIn();
      return;
    }
    const selectedQuestions = shuffleQuestions(bank).slice(
      0,
      Math.min(requestedCount, bank.length),
    );
    if (!selectedQuestions.length) return;
    submissionLock.current = false;
    timedSubmissionStarted.current = false;
    setAttemptQuestions(selectedQuestions);
    setAnswers({});
    setCurrentIndex(0);
    setResult(null);
    setSubmissionError("");
    const durationMinutes =
      selectedQuestions.length <= 5 ? 5 : selectedQuestions.length <= 10 ? 12 : 22;
    setRemainingSeconds(durationMinutes * 60);
    setStage("attempt");
  };

  const resetAttempt = () => {
    setStage("setup");
    setResult(null);
    setAttemptQuestions([]);
    setAnswers({});
    setCurrentIndex(0);
    setRemainingSeconds(0);
    setSubmissionError("");
    submissionLock.current = false;
  };

  return (
    <Box className="exam-center">
      <Box className="exam-heading">
        <Box>
          <Typography className="eyebrow">PRACTICE · REVIEW · IMPROVE</Typography>
          <Typography component="h1" variant="h1" className="page-title">Exam Center</Typography>
          <Typography color="text.secondary" className="page-intro">
            Take a timed MCQ drill. Answers are graded by the TraceLab server, with explanations after submission.
          </Typography>
        </Box>
        <Chip
          icon={<QuizOutlined />}
          label={questionStatus === "loading" ? "Loading quiz bank" : `${bank.length} questions available`}
          variant="outlined"
        />
      </Box>

      {!signedIn && (
        <Alert
          severity="info"
          action={<Button color="inherit" onClick={onSignIn}>Sign in</Button>}
          className="exam-auth-alert"
        >
          You can browse the question bank, but you need to sign in to submit an attempt and save your score.
        </Alert>
      )}

      <Tabs
        value={activeTab}
        onChange={(_, value: ExamTab) => setActiveTab(value)}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Exam Center sections"
        className="exam-tabs"
      >
        <Tab value="schedule" label="Schedule" />
        <Tab value="practice" label="Timed practice" />
        <Tab value="revision" label="Weak-topic revision" />
        <Tab value="leaderboard" label="Leaderboard" />
        <Tab value="formula" label="Formula sheets" />
      </Tabs>

      {activeTab === "schedule" && (
        <Box className="exam-schedule">
          <Box className="dashboard-section-heading">
            <Box>
              <Typography className="eyebrow">PLAN YOUR STUDY SPRINT</Typography>
              <Typography variant="h2">Exam schedule</Typography>
            </Box>
            {scheduleStatus === "loading" && <CircularProgress size={20} />}
          </Box>
          {scheduleError && <Alert severity="info">{scheduleError}</Alert>}
          {examDates.length === 0 ? (
            <Paper className="exam-empty" elevation={0}>
              <Typography variant="h3">No exams scheduled</Typography>
              <Typography color="text.secondary">
                Exam dates will appear here when the schedule is published.
              </Typography>
            </Paper>
          ) : (
            <Box className="exam-schedule-grid">
              {examDates.map((exam) => {
                const remaining = daysUntil(exam.date);
                const dateLabel = Number.isFinite(Date.parse(exam.date))
                  ? new Date(`${exam.date}T00:00:00`).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })
                  : "Date to be announced";
                const countdown =
                  remaining === null
                    ? "Date pending"
                    : remaining < 0
                      ? "Completed"
                      : remaining === 0
                        ? "Today"
                        : `${remaining} days left`;
                return (
                  <Paper className="exam-date-card" elevation={0} key={exam.id}>
                    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                      <Chip label={exam.code} size="small" variant="outlined" />
                      <Typography variant="caption" color={remaining !== null && remaining < 0 ? "text.secondary" : "primary"}>
                        {countdown}
                      </Typography>
                    </Stack>
                    <Typography variant="h3">{exam.title}</Typography>
                    <Typography variant="body2" color="text.secondary">{dateLabel}</Typography>
                    {exam.weightage && (
                      <Typography variant="body2" className="exam-weightage">{exam.weightage}</Typography>
                    )}
                    <Box className="exam-plan">
                      <Typography variant="caption" className="eyebrow">SUGGESTED PREP</Typography>
                      <Typography variant="body2">1. Review key concepts and definitions</Typography>
                      <Typography variant="body2">2. Work through examples without notes</Typography>
                      <Typography variant="body2">3. Take a timed practice session</Typography>
                    </Box>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setSubjectCode(exam.code === "ALL" ? "ALL" : exam.code);
                        setStage("setup");
                        setActiveTab("practice");
                      }}
                    >
                      Practice this exam
                    </Button>
                  </Paper>
                );
              })}
            </Box>
          )}
        </Box>
      )}

      {activeTab === "leaderboard" && (
        <Box className="exam-leaderboard">
          <Box className="dashboard-section-heading">
            <Box>
              <Typography className="eyebrow">COMMUNITY SCOREBOARD</Typography>
              <Typography variant="h2">Top scholars</Typography>
            </Box>
            {leaderboardStatus === "loading" && <CircularProgress size={20} />}
          </Box>
          {leaderboardStatus === "error" && (
            <Alert severity="error">{leaderboardError}</Alert>
          )}
          {leaderboardStatus === "ready" && leaderboard.length === 0 && (
            <Paper className="exam-empty" elevation={0}>
              <Typography variant="h3">No public scores yet</Typography>
              <Typography color="text.secondary">
                Learners who opt in to the leaderboard will appear here.
              </Typography>
            </Paper>
          )}
          {leaderboardStatus === "ready" && leaderboard.length > 0 && (
            <Paper className="exam-leaderboard-list" elevation={0}>
              {leaderboard.map((entry, index) => (
                <Box className="leaderboard-row" key={`${entry.displayName}-${index}`}>
                  <Chip label={`#${index + 1}`} size="small" color={index === 0 ? "primary" : "default"} />
                  <Typography className="leaderboard-name">{entry.displayName}</Typography>
                  <Typography variant="body2">{entry.points} XP</Typography>
                  <Typography variant="body2" color="text.secondary">{entry.streakDays} day streak</Typography>
                </Box>
              ))}
            </Paper>
          )}
        </Box>
      )}

      {activeTab === "revision" && (
        <Box className="exam-revision">
          <Box className="dashboard-section-heading">
            <Box>
              <Typography className="eyebrow">SPACED REPETITION</Typography>
              <Typography variant="h2">Weak-topic review</Typography>
              <Typography variant="body2" color="text.secondary">
                Questions answered incorrectly return on a spaced schedule until mastered.
              </Typography>
            </Box>
            {revisionStatus === "loading" && <CircularProgress size={20} />}
          </Box>
          {!signedIn && (
            <Alert severity="info" action={<Button color="inherit" onClick={onSignIn}>Sign in</Button>}>
              Sign in to load your personal revision queue.
            </Alert>
          )}
          {revisionError && <Alert severity="error">{revisionError}</Alert>}
          {revisionStatus === "ready" && signedIn && revisionQuestions.length === 0 && (
            <Paper className="exam-empty" elevation={0}>
              <Typography variant="h3">You’re caught up</Typography>
              <Typography color="text.secondary">
                No weak-topic questions are due. Missed questions return after 1, 3, 7, or 14 days.
              </Typography>
            </Paper>
          )}
          {revisionStatus === "ready" && signedIn && revisionQuestions.length > 0 && (
            <Box className="revision-question-list">
              {revisionQuestions.map((question) => {
                const reviewed = revisionResults[question.id];
                return (
                  <Paper className="revision-question-card" elevation={0} key={question.id}>
                    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                      <Chip label={question.subjectCode} size="small" variant="outlined" />
                      <Typography variant="caption" color="text.secondary">
                        Missed {question.wrongCount} time{question.wrongCount === 1 ? "" : "s"}
                      </Typography>
                    </Stack>
                    <Typography variant="h3">{question.question}</Typography>
                    <Stack spacing={1}>
                      {question.options.map((option, index) => (
                        <Button
                          key={`${question.id}-${index}`}
                          variant={revisionAnswers[question.id] === index ? "contained" : "outlined"}
                          className="exam-option"
                          disabled={Boolean(reviewed) || revisionBusyId !== null}
                          onClick={() =>
                            setRevisionAnswers((current) => ({ ...current, [question.id]: index }))
                          }
                        >
                          <span className="exam-option-letter">{String.fromCharCode(65 + index)}</span>
                          <span>{option}</span>
                        </Button>
                      ))}
                    </Stack>
                    {reviewed && (
                      <Alert severity={reviewed.correct ? "success" : "info"}>
                        {reviewed.correct ? "Correct. This question is marked mastered. " : "Not quite. It will return for review. "}
                        {reviewed.explanation}
                      </Alert>
                    )}
                    <Button
                      variant="contained"
                      disabled={
                        revisionAnswers[question.id] === undefined ||
                        Boolean(reviewed) ||
                        revisionBusyId !== null
                      }
                      onClick={() => void submitRevisionAnswer(question)}
                    >
                      {revisionBusyId === question.id ? "Checking…" : reviewed ? "Reviewed" : "Check answer"}
                    </Button>
                  </Paper>
                );
              })}
            </Box>
          )}
        </Box>
      )}

      {activeTab === "formula" && (
        <Box className="exam-formula">
          <Box className="dashboard-section-heading">
            <Box>
              <Typography className="eyebrow">QUICK REFERENCE</Typography>
              <Typography variant="h2">Rapid formula sheets</Typography>
            </Box>
            <Button variant="outlined" onClick={() => window.print()}>Print sheets</Button>
          </Box>
          <Box className="formula-sheet-grid">
            {FORMULA_SHEETS.map((sheet) => (
              <Paper className="formula-sheet-card" elevation={0} key={sheet.code}>
                <Chip label={sheet.code} size="small" variant="outlined" />
                <Typography variant="h3">{sheet.title}</Typography>
                <Box component="ul">
                  {sheet.items.map((item) => <li key={item}>{item}</li>)}
                </Box>
              </Paper>
            ))}
          </Box>
        </Box>
      )}

      {activeTab === "practice" && questionStatus === "loading" && (
        <Box className="loading-state" role="status" aria-label="Loading quiz questions">
          <CircularProgress size={26} />
          <Typography color="text.secondary">Loading the question bank…</Typography>
        </Box>
      )}

      {activeTab === "practice" && questionStatus === "error" && (
        <Alert severity="error" className="exam-error">
          {questionError}. For local testing, point <code>VITE_API_PROXY_TARGET</code> at a TraceLab Worker;
          the local Node adapter only serves the course catalog.
        </Alert>
      )}

      {activeTab === "practice" && questionStatus === "ready" && bank.length === 0 && (
        <Paper className="exam-empty" elevation={0}>
          <QuizOutlined />
          <Typography variant="h2">No questions published yet</Typography>
          <Typography color="text.secondary">
            An administrator needs to add questions to the quiz bank before practice exams can be started.
          </Typography>
        </Paper>
      )}

      {activeTab === "practice" && questionStatus === "ready" && bank.length > 0 && stage === "setup" && (
        <Paper className="exam-setup-card" elevation={0}>
          <Chip label="TIMED PRACTICE" size="small" className="exam-kicker" />
          <Typography variant="h2">Build a practice session</Typography>
          <Typography color="text.secondary">
            Questions are shuffled for each attempt. Unanswered questions count as incorrect.
          </Typography>
          <Box className="exam-setup-fields">
            <FormControl fullWidth>
              <InputLabel id="exam-subject-label">Subject</InputLabel>
              <Select
                labelId="exam-subject-label"
                label="Subject"
                value={subjectCode}
                onChange={(event) => {
                  setSubjectCode(event.target.value);
                  setStage("setup");
                }}
              >
                {SUBJECTS.map(([code, title]) => (
                  <MenuItem value={code} key={code}>{title}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel id="exam-count-label">Question count</InputLabel>
              <Select
                labelId="exam-count-label"
                label="Question count"
                value={requestedCount}
                onChange={(event) => setRequestedCount(Number(event.target.value))}
              >
                <MenuItem value={5}>Quick drill · 5 questions · 5 minutes</MenuItem>
                <MenuItem value={10}>Timed practice · 10 questions · 12 minutes</MenuItem>
                <MenuItem value={20}>Full mock · 20 questions · 22 minutes</MenuItem>
              </Select>
            </FormControl>
          </Box>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
            <Button
              variant="contained"
              onClick={startAttempt}
              disabled={authLoading || bank.length === 0}
              startIcon={<QuizOutlined />}
            >
              {signedIn ? "Start practice" : "Sign in to start"}
            </Button>
            <Typography variant="body2" color="text.secondary">
              {Math.min(requestedCount, bank.length)} question{Math.min(requestedCount, bank.length) === 1 ? "" : "s"} available
            </Typography>
          </Stack>
        </Paper>
      )}

      {activeTab === "practice" && stage === "attempt" && currentQuestion && (
        <Box className="exam-attempt">
          <Paper className="exam-attempt-header" elevation={0}>
            <Box>
              <Typography className="eyebrow">{subjectCode === "ALL" ? "MIXED SUBJECTS" : subjectCode}</Typography>
              <Typography variant="h2">Question {currentIndex + 1} of {attemptQuestions.length}</Typography>
            </Box>
            <Chip
              icon={<TimerOutlined />}
              label={formatTime(remainingSeconds)}
              color={remainingSeconds < 60 ? "error" : "default"}
              className="exam-timer"
            />
          </Paper>
          <LinearProgress
            variant="determinate"
            value={((currentIndex + 1) / attemptQuestions.length) * 100}
            className="exam-progress"
            aria-label="Exam progress"
          />
          <Box className="exam-attempt-grid">
            <Card className="exam-question-card">
              <Box className="exam-question-content">
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Chip label={currentQuestion.subjectCode} size="small" variant="outlined" />
                  <Typography variant="caption" color="text.secondary">
                    Unit {currentQuestion.unitIndex + 1} · {currentQuestion.points} points
                  </Typography>
                </Stack>
                <Typography variant="h2" className="exam-question-title">
                  {currentQuestion.question}
                </Typography>
                <Stack spacing={1.2} className="exam-options">
                  {currentQuestion.options.map((option, index) => {
                    const selected = answers[currentQuestion.id] === index;
                    return (
                      <Button
                        key={`${currentQuestion.id}-${index}`}
                        variant={selected ? "contained" : "outlined"}
                        className={`exam-option ${selected ? "is-selected" : ""}`}
                        onClick={() =>
                          setAnswers((current) => ({ ...current, [currentQuestion.id]: index }))
                        }
                        disabled={submissionBusy}
                        fullWidth
                      >
                        <span className="exam-option-letter">{String.fromCharCode(65 + index)}</span>
                        <span>{option}</span>
                      </Button>
                    );
                  })}
                </Stack>
                <Stack direction="row" sx={{ justifyContent: "space-between", gap: 1 }}>
                  <Button
                    disabled={currentIndex === 0 || submissionBusy}
                    onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}
                  >
                    Previous
                  </Button>
                  {currentIndex < attemptQuestions.length - 1 ? (
                    <Button
                      variant="contained"
                      onClick={() => setCurrentIndex((index) => Math.min(attemptQuestions.length - 1, index + 1))}
                    >
                      Next question
                    </Button>
                  ) : (
                    <Button
                      variant="contained"
                      onClick={() => void finishAttempt()}
                      disabled={submissionBusy}
                    >
                      {submissionBusy ? "Submitting…" : "Submit exam"}
                    </Button>
                  )}
                </Stack>
                {submissionError && <Alert severity="error">{submissionError}</Alert>}
              </Box>
            </Card>
            <Paper className="exam-palette" elevation={0}>
              <Typography variant="h3">Question palette</Typography>
              <Typography variant="body2" color="text.secondary">
                {answeredCount} of {attemptQuestions.length} answered
              </Typography>
              <Box className="exam-palette-grid">
                {attemptQuestions.map((question, index) => (
                  <Button
                    key={question.id}
                    variant={index === currentIndex ? "contained" : "outlined"}
                    color={answers[question.id] !== undefined ? "success" : "inherit"}
                    onClick={() => setCurrentIndex(index)}
                    aria-label={`Go to question ${index + 1}${answers[question.id] !== undefined ? ", answered" : ", unanswered"}`}
                  >
                    {index + 1}
                  </Button>
                ))}
              </Box>
              <Button
                color="error"
                onClick={() => void finishAttempt()}
                disabled={submissionBusy}
                fullWidth
              >
                {submissionBusy ? "Submitting…" : "Finish and grade"}
              </Button>
            </Paper>
          </Box>
        </Box>
      )}

      {activeTab === "practice" && stage === "results" && result && (
        <Box className="exam-results">
          <Paper className="exam-result-summary" elevation={0}>
            <Chip label="EXAM SUBMITTED" color="success" size="small" />
            <Typography variant="h2">You scored {result.score} / {result.total}</Typography>
            <Typography color="text.secondary">
              {result.pointsEarned} points earned · {result.totalPoints} total profile points
            </Typography>
            <LinearProgress
              variant="determinate"
              value={result.total ? (result.score / result.total) * 100 : 0}
              aria-label="Exam score"
            />
            <Button
              variant="contained"
              startIcon={<ReplayRounded />}
              onClick={resetAttempt}
            >
              Take another practice exam
            </Button>
          </Paper>
          <Box className="exam-review-list">
            {attemptQuestions.map((question, index) => {
              const reviewed = resultByQuestion.get(question.id);
              const selectedIndex = answers[question.id];
              return (
                <Paper className="exam-review-card" elevation={0} key={question.id}>
                  <Stack direction="row" sx={{ justifyContent: "space-between", gap: 1 }}>
                    <Typography variant="h3">Question {index + 1}</Typography>
                    <Chip
                      label={reviewed?.correct ? "Correct" : selectedIndex === undefined ? "Unanswered" : "Review"}
                      color={reviewed?.correct ? "success" : "error"}
                      size="small"
                    />
                  </Stack>
                  <Typography>{question.question}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Your answer: {selectedIndex === undefined ? "Not answered" : question.options[selectedIndex]}
                  </Typography>
                  <Typography variant="body2">
                    Correct answer: {reviewed?.correctAnswer || "Unavailable"}
                  </Typography>
                  {reviewed?.explanation && (
                    <Alert severity={reviewed.correct ? "success" : "info"}>
                      {reviewed.explanation}
                    </Alert>
                  )}
                </Paper>
              );
            })}
          </Box>
        </Box>
      )}
    </Box>
  );
}
