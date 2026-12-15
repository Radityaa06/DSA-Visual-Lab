import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardActionArea,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AutoStoriesOutlined from "@mui/icons-material/AutoStoriesOutlined";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import BookmarkBorderRounded from "@mui/icons-material/BookmarkBorderRounded";
import BookmarkRounded from "@mui/icons-material/BookmarkRounded";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import TerminalRounded from "@mui/icons-material/TerminalRounded";
import AutoGraphRounded from "@mui/icons-material/AutoGraphRounded";
import MenuBookOutlined from "@mui/icons-material/MenuBookOutlined";
import QuizOutlined from "@mui/icons-material/QuizOutlined";
import SearchRounded from "@mui/icons-material/SearchRounded";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import SpaceDashboardOutlined from "@mui/icons-material/SpaceDashboardOutlined";
import WidgetsOutlined from "@mui/icons-material/WidgetsOutlined";
import GitHub from "@mui/icons-material/GitHub";
import Google from "@mui/icons-material/Google";
import {
  fetchCourseDetails,
  fetchCourses,
  searchTopics,
  type CourseDetails,
  type CourseSummary,
  type CourseTopic,
  type TopicSearchResult,
} from "./api/courses";
import {
  DEFAULT_WEBSITE_FEATURE_FLAGS,
  fetchWebsiteFeatureFlags,
} from "./api/feature-flags";
import type { WebsiteFeatureFlags } from "./api/feature-flags";
import type {
  AccountProfile,
  LearningState,
  LearningStatePatch,
  TopicReference,
} from "./api/account";
import { useAuth } from "./auth/AuthContext";
import ExamCenter from "./features/exam/ExamCenter";
import CompilerStudio from "./features/compiler/CompilerStudio";
import VisualizerLab from "./features/visualizer/VisualizerLab";
import StudyNotes from "./features/notes/StudyNotes";

type LoadState = "loading" | "ready" | "error";
type WorkspaceView = "library" | "learning" | "exam" | "compiler" | "visualizer" | "notes";
const QUICK_OVERVIEW_STORAGE_KEY = "tracelab.quick-overview.seen.v1";

interface SelectedTopic {
  topic: CourseTopic;
  unitIndex: number;
  unitTitle: string;
}

function topicReference(code: string, selected: SelectedTopic): TopicReference {
  return {
    code,
    i: selected.unitIndex,
    j: selected.topic.topicIndex,
    name: selected.topic.title,
  };
}

function courseProgress(
  progress: Record<string, string[]> | undefined,
  code: string,
  topicCount: number,
): number {
  return Math.min(progress?.[code]?.length || 0, topicCount);
}

export default function App() {
  const auth = useAuth();
  const [activeView, setActiveView] = useState<WorkspaceView>("library");
  const [quickOverviewOpen, setQuickOverviewOpen] = useState(
    () => window.localStorage.getItem(QUICK_OVERVIEW_STORAGE_KEY) !== "true",
  );
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [topicSearchStatus, setTopicSearchStatus] = useState<"idle" | LoadState>("idle");
  const [topicSearchError, setTopicSearchError] = useState("");
  const [topicSearchResults, setTopicSearchResults] = useState<TopicSearchResult[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<CourseSummary | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<SelectedTopic | null>(null);
  const [notesTarget, setNotesTarget] = useState<{
    subjectCode: string;
    unitIndex: number;
    topicKey: string;
    topicTitle: string;
  } | null>(null);
  const [courseMapExpandedCode, setCourseMapExpandedCode] = useState<string | null>(null);
  const [courseMapInitialized, setCourseMapInitialized] = useState(false);
  const [courseMapDetails, setCourseMapDetails] = useState<Record<string, CourseDetails>>({});
  const [courseMapRetryKey, setCourseMapRetryKey] = useState(0);
  const [courseMapLoad, setCourseMapLoad] = useState<{
    code: string;
    status: "loading" | "error";
    error: string;
  } | null>(null);
  const [courseDetails, setCourseDetails] = useState<CourseDetails | null>(null);
  const [detailState, setDetailState] = useState<LoadState>("loading");
  const [detailError, setDetailError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authPasswordConfirm, setAuthPasswordConfirm] = useState("");
  const [authFullName, setAuthFullName] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ message: string; error: boolean } | null>(null);
  const [learningBusy, setLearningBusy] = useState(false);
  const [learningFeedback, setLearningFeedback] = useState<string | null>(null);
  const [featureFlags, setFeatureFlags] = useState<WebsiteFeatureFlags>(
    DEFAULT_WEBSITE_FEATURE_FLAGS,
  );
  const [featureFlagsError, setFeatureFlagsError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchWebsiteFeatureFlags(controller.signal)
      .then((flags) => {
        setFeatureFlags(flags);
        setFeatureFlagsError("");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setFeatureFlagsError(
          cause instanceof Error ? cause.message : "Website feature settings could not be loaded.",
        );
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (quickOverviewOpen) {
      window.localStorage.setItem(QUICK_OVERVIEW_STORAGE_KEY, "true");
    }
  }, [quickOverviewOpen]);

  const closeQuickOverview = () => {
    window.localStorage.setItem(QUICK_OVERVIEW_STORAGE_KEY, "true");
    setQuickOverviewOpen(false);
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoadState("loading");
    setError("");

    fetchCourses(controller.signal)
      .then((items) => {
        setCourses(items);
        setLoadState("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Course catalog could not be loaded.");
        setLoadState("error");
      });

    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    if (loadState !== "ready" || courseMapInitialized) return;
    setCourseMapExpandedCode(courses[0]?.subjectCode || null);
    setCourseMapInitialized(true);
  }, [courseMapInitialized, courses, loadState]);

  const selectedCourseCached = selectedCourse
    ? courseMapDetails[selectedCourse.subjectCode]
    : undefined;

  useEffect(() => {
    if (!selectedCourse) {
      setCourseDetails(null);
      return;
    }

    if (selectedCourseCached) {
      setCourseDetails(selectedCourseCached);
      setDetailState("ready");
      setDetailError("");
      return;
    }

    const controller = new AbortController();
    setDetailState("loading");
    setDetailError("");
    setCourseDetails(null);

    fetchCourseDetails(selectedCourse.subjectCode, controller.signal)
      .then((details) => {
        setCourseDetails(details);
        setCourseMapDetails((current) => ({
          ...current,
          [selectedCourse.subjectCode]: details,
        }));
        setDetailState("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setDetailError(cause instanceof Error ? cause.message : "Course details could not be loaded.");
        setDetailState("error");
      });

    return () => controller.abort();
  }, [selectedCourse, selectedCourseCached]);

  useEffect(() => {
    if (
      activeView !== "library" ||
      !courseMapExpandedCode ||
      courseMapDetails[courseMapExpandedCode]
    ) return;

    const controller = new AbortController();
    const code = courseMapExpandedCode;
    setCourseMapLoad({ code, status: "loading", error: "" });
    fetchCourseDetails(code, controller.signal)
      .then((details) => {
        setCourseMapDetails((current) => ({ ...current, [code]: details }));
        setCourseMapLoad((current) => current?.code === code ? null : current);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setCourseMapLoad({
          code,
          status: "error",
          error: cause instanceof Error ? cause.message : "Course map could not be loaded.",
        });
      });

    return () => controller.abort();
  }, [activeView, courseMapDetails, courseMapExpandedCode, courseMapRetryKey]);

  useEffect(() => {
    const searchQuery = query.trim();
    if (searchQuery.length < 2) {
      setTopicSearchStatus("idle");
      setTopicSearchError("");
      setTopicSearchResults([]);
      return;
    }

    const controller = new AbortController();
    setTopicSearchStatus("loading");
    setTopicSearchError("");
    setTopicSearchResults([]);
    const debounce = window.setTimeout(() => {
      searchTopics(searchQuery, controller.signal)
        .then((results) => {
          setTopicSearchResults(results);
          setTopicSearchStatus("ready");
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted) return;
          setTopicSearchError(
            cause instanceof Error ? cause.message : "Topic search could not be completed.",
          );
          setTopicSearchStatus("error");
        });
    }, 180);

    return () => {
      window.clearTimeout(debounce);
      controller.abort();
    };
  }, [query]);

  const filteredCourses = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return courses;
    return courses.filter((course) =>
      `${course.subjectCode} ${course.displayName}`.toLowerCase().includes(normalizedQuery),
    );
  }, [courses, query]);

  const totals = useMemo(
    () => ({
      units: courses.reduce((sum, course) => sum + course.unitCount, 0),
      topics: courses.reduce((sum, course) => sum + course.topicCount, 0),
    }),
    [courses],
  );
  const canAccessAdminPortal = Boolean(
    auth.user && auth.profile && auth.profile.role !== "student",
  );
  const selectedTopicCompleted = Boolean(
    selectedCourse &&
    selectedTopic &&
    auth.learningState?.progress[selectedCourse.subjectCode]?.includes(
      selectedTopic.topic.topicKey,
    ),
  );
  const selectedTopicBookmarked = Boolean(
    selectedCourse &&
    selectedTopic &&
    auth.learningState?.bookmarks.some(
      (bookmark) =>
        bookmark.code === selectedCourse.subjectCode &&
        bookmark.i === selectedTopic.unitIndex &&
        bookmark.j === selectedTopic.topic.topicIndex,
    ),
  );
  useEffect(() => {
    const available =
      activeView === "exam" ? featureFlags.exams
        : activeView === "compiler" ? featureFlags.compiler
          : activeView === "visualizer" ? featureFlags.labs
            : activeView === "notes" ? featureFlags.notes
              : true;
    if (!available) setActiveView("library");
  }, [activeView, featureFlags]);

  const saveLearningState = async (patch: LearningStatePatch) => {
    if (!auth.user) {
      setLearningFeedback("Sign in to save your learning progress.");
      return;
    }
    if (!auth.learningState) {
      setLearningFeedback("Your learning state is still loading. Try again shortly.");
      return;
    }
    setLearningBusy(true);
    setLearningFeedback(null);
    try {
      await auth.syncLearningState(patch);
    } catch (cause) {
      setLearningFeedback(
        cause instanceof Error ? cause.message : "Learning progress could not be saved.",
      );
    } finally {
      setLearningBusy(false);
    }
  };

  const toggleTopicComplete = async (selected: SelectedTopic) => {
    if (!selectedCourse || !auth.learningState) return;
    const code = selectedCourse.subjectCode;
    const key = selected.topic.topicKey;
    const completed = new Set(auth.learningState.progress[code] || []);
    if (completed.has(key)) completed.delete(key);
    else completed.add(key);
    await saveLearningState({
      progress: { ...auth.learningState.progress, [code]: [...completed] },
    });
  };

  const toggleTopicBookmark = async (selected: SelectedTopic) => {
    if (!selectedCourse || !auth.learningState) return;
    const reference = topicReference(selectedCourse.subjectCode, selected);
    const isBookmarked = auth.learningState.bookmarks.some(
      (bookmark) =>
        bookmark.code === reference.code &&
        bookmark.i === reference.i &&
        bookmark.j === reference.j,
    );
    const bookmarks = isBookmarked
      ? auth.learningState.bookmarks.filter(
          (bookmark) =>
            bookmark.code !== reference.code ||
            bookmark.i !== reference.i ||
            bookmark.j !== reference.j,
        )
      : [...auth.learningState.bookmarks, reference];
    await saveLearningState({ bookmarks });
  };

  const openTopicNotes = (courseCode: string, selected: SelectedTopic) => {
    setNotesTarget({
      subjectCode: courseCode,
      unitIndex: selected.unitIndex,
      topicKey: selected.topic.topicKey,
      topicTitle: selected.topic.title,
    });
    setSelectedCourse(null);
    setSelectedTopic(null);
    setLearningFeedback(null);
    setActiveView("notes");
  };

  const openTopicReference = (reference: TopicReference, unitTitle?: string) => {
    const course = courses.find((item) => item.subjectCode === reference.code);
    if (!course) {
      setAuthFeedback({
        message: `The saved topic ${reference.code} is not available in the current catalog.`,
        error: true,
      });
      setActiveView("library");
      return;
    }

    setActiveView("library");
    setCourseMapExpandedCode(course.subjectCode);
    setSelectedCourse(course);
    setSelectedTopic({
      topic: {
        topicKey: `${reference.i}-${reference.j}`,
        topicIndex: reference.j,
        title: reference.name,
        difficulty: null,
      },
      unitIndex: reference.i,
      unitTitle: unitTitle || `Unit ${reference.i + 1}`,
    });
    setLearningFeedback(null);
  };

  const openSignIn = () => {
    setAuthFeedback(null);
    setAuthDialogOpen(true);
  };

  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthFeedback(null);
    setAuthBusy(true);
    try {
      if (authMode === "signin") {
        await auth.signIn(authEmail.trim(), authPassword);
        setAuthDialogOpen(false);
      } else {
        if (!authFullName.trim()) throw new Error("Enter your full name.");
        if (authPassword !== authPasswordConfirm) {
          throw new Error("The passwords do not match.");
        }
        const needsEmailVerification = await auth.signUp(
          authEmail.trim(),
          authPassword,
          authFullName.trim(),
        );
        if (needsEmailVerification) {
          setAuthFeedback({
            message: "Account created. Check your email to verify it before signing in.",
            error: false,
          });
        } else {
          setAuthDialogOpen(false);
        }
      }
    } catch (cause) {
      setAuthFeedback({
        message: cause instanceof Error ? cause.message : "Authentication request failed.",
        error: true,
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const signInWithGoogle = async () => {
    setAuthFeedback(null);
    try {
      await auth.signInWithGoogle();
    } catch (cause) {
      setAuthFeedback({
        message: cause instanceof Error ? cause.message : "Google sign-in could not be started.",
        error: true,
      });
    }
  };

  const signInWithGitHub = async () => {
    setAuthFeedback(null);
    try {
      await auth.signInWithGitHub();
    } catch (cause) {
      setAuthFeedback({
        message: cause instanceof Error ? cause.message : "GitHub sign-in could not be started.",
        error: true,
      });
    }
  };

  const signOut = async () => {
    try {
      await auth.signOut();
    } catch (cause) {
      setAuthFeedback({
        message: cause instanceof Error ? cause.message : "Sign-out failed.",
        error: true,
      });
    }
  };

  const openMappedTopic = (
    course: CourseSummary,
    unit: CourseDetails["units"][number],
    topic: CourseTopic,
  ) => {
    setActiveView("library");
    setCourseMapExpandedCode(course.subjectCode);
    setSelectedCourse(course);
    setSelectedTopic({ topic, unitIndex: unit.unitIndex, unitTitle: unit.title });
    setLearningFeedback(null);
  };

  const renderSubjectSelector = () => (
    <TextField
      className="course-map-subject-select"
      select
      fullWidth
      size="medium"
      label="Choose a course"
      value={courseMapExpandedCode || ""}
      disabled={loadState !== "ready" || courses.length === 0}
      slotProps={{
        select: {
          renderValue: (value: unknown) => {
            const course = courses.find((item) => item.subjectCode === String(value));
            return course ? (
              <Box component="span" className="course-map-selected-value">
                <Typography component="span" className="course-map-selected-code">
                  {course.subjectCode}
                </Typography>
                <Typography component="span" className="course-map-selected-name">
                  {course.displayName}
                </Typography>
              </Box>
            ) : "";
          },
          MenuProps: {
            slotProps: {
              paper: { className: "course-map-select-menu" },
            },
          },
        },
      }}
      onChange={(event) => {
        setActiveView("library");
        setCourseMapLoad(null);
        setCourseMapExpandedCode(event.target.value);
      }}
    >
      {courses.map((course) => (
        <MenuItem key={course.subjectCode} value={course.subjectCode}>
          <Box component="span" className="course-map-option">
            <Typography component="span" className="course-map-option-code">
              {course.subjectCode}
            </Typography>
            <Typography component="span" className="course-map-option-name">
              {course.displayName}
            </Typography>
          </Box>
          {course.subjectCode === courseMapExpandedCode && (
            <CheckCircleRounded className="course-map-option-check" aria-hidden="true" />
          )}
        </MenuItem>
      ))}
    </TextField>
  );

  const renderCourseMap = () => {
    const course = courses.find((item) => item.subjectCode === courseMapExpandedCode);
    const details = course ? courseMapDetails[course.subjectCode] : null;
    const loading = Boolean(
      course && courseMapLoad?.code === course.subjectCode &&
      courseMapLoad.status === "loading",
    );
    const mapError = course && courseMapLoad?.code === course.subjectCode &&
      courseMapLoad.status === "error"
      ? courseMapLoad.error
      : "";

    return (
    <Box className="course-map" aria-label="Course map">
      <Box className="course-map-heading">
        <Typography className="rail-label">COURSE MAP · UNITS & TOPICS</Typography>
        <Typography variant="caption" color="text.secondary">
          {course ? `${course.subjectCode} · ${course.displayName}` : "Select a course to view its units"}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Open a unit to browse its topics.
        </Typography>
      </Box>
      <Box className="course-map-list">
        {loadState === "loading" && (
          <Box className="course-map-loading" role="status">
            <CircularProgress size={18} />
            <Typography variant="caption">Loading courses…</Typography>
          </Box>
        )}
        {course && (
          <Box className="course-map-branch">
                  {loading && (
                    <Box className="course-map-loading" role="status">
                      <CircularProgress size={16} />
                      <Typography variant="caption">Loading syllabus…</Typography>
                    </Box>
                  )}
                  {mapError && (
                    <Box className="course-map-error">
                      <Typography variant="caption" color="error">{mapError}</Typography>
                      <Button
                        size="small"
                        onClick={() => setCourseMapRetryKey((key) => key + 1)}
                      >
                        Retry
                      </Button>
                    </Box>
                  )}
                  {details?.units.map((unit) => (
                    <Accordion
                      className="course-map-unit"
                      key={unit.unitIndex}
                      defaultExpanded={unit.unitIndex === 0}
                      disableGutters
                    >
                      <AccordionSummary expandIcon={<ExpandMoreRounded fontSize="small" />}>
                        <Typography className="course-map-unit-title">
                          Unit {unit.unitIndex + 1} · {unit.title}
                        </Typography>
                      </AccordionSummary>
                      <AccordionDetails>
                        <List dense disablePadding>
                          {unit.topics.map((topic) => {
                            const completed = auth.learningState?.progress[course.subjectCode]
                              ?.includes(topic.topicKey) || false;
                            const selected =
                              selectedCourse?.subjectCode === course.subjectCode &&
                              selectedTopic?.topic.topicKey === topic.topicKey;
                            return (
                              <ListItem key={topic.topicKey} disablePadding>
                                <ListItemButton
                                  className="course-map-topic"
                                  selected={selected}
                                  onClick={() => openMappedTopic(course, unit, topic)}
                                  aria-label={`Open ${topic.title} in ${course.subjectCode}, unit ${unit.unitIndex + 1}`}
                                >
                                  <Typography variant="body2">{topic.title}</Typography>
                                  {completed && (
                                    <CheckCircleRounded
                                      className="course-map-complete"
                                      fontSize="small"
                                      aria-label="Completed"
                                    />
                                  )}
                                </ListItemButton>
                              </ListItem>
                            );
                          })}
                        </List>
                      </AccordionDetails>
                    </Accordion>
                  ))}
          </Box>
        )}
      </Box>
    </Box>
    );
  };
  const workspaceNavClass = (view: WorkspaceView) =>
    `workspace-nav-button ${activeView === view ? "is-active" : ""}`;

  return (
    <Box className="app-shell">
      <Box component="aside" className="side-rail">
        <Box className="brand-lockup">
          <Avatar className="brand-mark">
            <WidgetsOutlined />
          </Avatar>
          <Box>
            <Typography className="brand-name">TraceLab</Typography>
            <Typography className="brand-caption">LEARNING STUDIO</Typography>
          </Box>
        </Box>
        {activeView === "library" && (
          <>
            {renderSubjectSelector()}
            {renderCourseMap()}
          </>
        )}
      </Box>

      <Box component="main" className="main-panel">
        <Box component="header" className="top-bar">
          <Stack direction="row" spacing={0.5} className="workspace-nav">
            <Button
              size="small"
              className={workspaceNavClass("library")}
              aria-current={activeView === "library" ? "page" : undefined}
              startIcon={<MenuBookOutlined fontSize="small" />}
              onClick={() => setActiveView("library")}
            >
              Library
            </Button>
            <Button
              size="small"
              className={workspaceNavClass("learning")}
              aria-current={activeView === "learning" ? "page" : undefined}
              startIcon={<SpaceDashboardOutlined fontSize="small" />}
              onClick={() => setActiveView("learning")}
            >
              My learning
            </Button>
            {featureFlags.exams && (
              <Button size="small" className={workspaceNavClass("exam")} aria-current={activeView === "exam" ? "page" : undefined} startIcon={<QuizOutlined fontSize="small" />} onClick={() => setActiveView("exam")}>
                Exam center
              </Button>
            )}
            {featureFlags.compiler && (
              <Button size="small" className={workspaceNavClass("compiler")} aria-current={activeView === "compiler" ? "page" : undefined} startIcon={<TerminalRounded fontSize="small" />} onClick={() => setActiveView("compiler")}>
                Code
              </Button>
            )}
            {featureFlags.labs && (
              <Button size="small" className={workspaceNavClass("visualizer")} aria-current={activeView === "visualizer" ? "page" : undefined} startIcon={<AutoGraphRounded fontSize="small" />} onClick={() => setActiveView("visualizer")}>
                Visualizer
              </Button>
            )}
            {featureFlags.notes && (
              <Button size="small" className={workspaceNavClass("notes")} aria-current={activeView === "notes" ? "page" : undefined} startIcon={<AutoStoriesOutlined fontSize="small" />} onClick={() => { setNotesTarget(null); setActiveView("notes"); }}>
                Notes
              </Button>
            )}
            {canAccessAdminPortal && (
              <Button size="small" className="workspace-nav-admin" component="a" href="/admin.html">
                Admin
              </Button>
            )}
          </Stack>
          <Stack direction="row" spacing={1.5} className="top-bar-actions" sx={{ alignItems: "center" }}>
            {auth.user ? (
              <>
                <Avatar className="profile-avatar" aria-label="Signed-in account">
                  TL
                </Avatar>
                <Typography variant="body2" className="profile-label">
                  Signed in
                </Typography>
                <Button size="small" onClick={signOut}>Sign out</Button>
              </>
            ) : (
              <Button
                variant="outlined"
                size="small"
                disabled={auth.loading}
                onClick={openSignIn}
              >
                Sign in
              </Button>
            )}
          </Stack>
        </Box>

        {auth.session && auth.error && (
          <Container maxWidth="xl" sx={{ pt: 2 }}>
            <Alert severity="error" onClose={() => auth.clearError()}>{auth.error}</Alert>
          </Container>
        )}
        {!authDialogOpen && authFeedback?.error && (
          <Container maxWidth="xl" sx={{ pt: 2 }}>
            <Alert severity="error" onClose={() => setAuthFeedback(null)}>
              {authFeedback.message}
            </Alert>
          </Container>
        )}

        <Container maxWidth={false} className="page-content">
          {featureFlagsError && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {featureFlagsError} All website sections remain available until settings can be loaded.
            </Alert>
          )}
          {activeView === "library" && (
            <>
          <Box className="welcome-row">
            <Box>
              <Typography className="eyebrow">LEARN · PRACTICE · MASTER</Typography>
              <Typography component="h1" variant="h1" className="page-title">
                Make room for a little progress.
              </Typography>
              <Typography color="text.secondary" className="page-intro">
                Explore your computer science courses and choose what you want to work on next.
              </Typography>
            </Box>
            <Button
              variant="contained"
              startIcon={<AutoStoriesOutlined />}
              sx={{ flexShrink: 0, whiteSpace: "nowrap" }}
              onClick={() => {
                const course = courses.find((item) => item.subjectCode === courseMapExpandedCode);
                if (course) setSelectedCourse(course);
                else document.getElementById("course-library")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Browse units & topics
            </Button>
          </Box>

          <Paper className="mobile-course-map" elevation={0}>
            {renderSubjectSelector()}
            {renderCourseMap()}
          </Paper>

          <Paper className="welcome-card" elevation={0}>
            <Box className="welcome-card-copy">
              <Chip label="YOUR STUDY DESK" className="welcome-chip" size="small" />
              <Typography variant="h2">Small steps. Strong foundations.</Typography>
              <Typography>
                Browse a course, open a topic, and turn complex ideas into something you can see.
              </Typography>
            </Box>
            <Box className="welcome-orbit" aria-hidden="true">
              <span className="orbit-ring orbit-ring-outer" />
              <span className="orbit-ring orbit-ring-inner" />
              <Avatar className="orbit-core"><WidgetsOutlined /></Avatar>
            </Box>
          </Paper>

          <Box className="stat-grid" aria-label="Course catalog summary">
            <StatCard label="Courses" value={courses.length} icon={<SchoolOutlined />} />
            <StatCard label="Learning units" value={totals.units} icon={<MenuBookOutlined />} />
            <StatCard label="Topics to explore" value={totals.topics} icon={<AutoStoriesOutlined />} />
          </Box>

          <Box id="course-library" className="library-heading">
            <Box>
              <Typography className="eyebrow">THE LIBRARY</Typography>
              <Typography variant="h2">Choose a course</Typography>
              <Typography color="text.secondary">
                Select a course to open its full unit map and topics.
              </Typography>
            </Box>
            <TextField
              className="course-search"
              size="small"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search courses"
              aria-label="Search courses"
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

          {loadState === "loading" && (
            <Box className="loading-state" role="status" aria-label="Loading courses">
              <CircularProgress size={28} />
              <Typography color="text.secondary">Loading your course library…</Typography>
            </Box>
          )}

          {loadState === "error" && (
            <Alert
              severity="error"
              action={<Button color="inherit" onClick={() => setReloadKey((key) => key + 1)}>Retry</Button>}
              className="catalog-error"
            >
              {error}
            </Alert>
          )}

          {loadState === "ready" && filteredCourses.length > 0 && (
            <Box className="course-grid">
              {filteredCourses.map((course, index) => (
                <Card
                  className="course-card"
                  key={course.subjectCode}
                  style={{ animationDelay: `${index * 65}ms` }}
                >
                  <CardActionArea
                    className="course-card-action"
                    onClick={() => setSelectedCourse(course)}
                    aria-label={`View units and topics for ${course.subjectCode} ${course.displayName}`}
                  >
                    <Box className={`course-art course-art-${index % 4}`} aria-hidden="true">
                      <Typography className="course-art-code">{course.subjectCode}</Typography>
                      <AutoStoriesOutlined />
                    </Box>
                    <Box className="course-card-content">
                      <Chip label={course.subjectCode} size="small" variant="outlined" />
                      <Typography variant="h3" className="course-name">{course.displayName}</Typography>
                      <Stack direction="row" spacing={2} className="course-facts">
                        <Typography variant="body2">{course.unitCount} units</Typography>
                        <Divider orientation="vertical" flexItem />
                        <Typography variant="body2">{course.topicCount} topics</Typography>
                      </Stack>
                      <Box className="course-progress">
                        {auth.user ? (
                          <>
                            <Stack
                              direction="row"
                              spacing={1}
                              sx={{ justifyContent: "space-between" }}
                            >
                              <Typography variant="caption">Course progress</Typography>
                              <Typography variant="caption">
                                {courseProgress(
                                  auth.learningState?.progress,
                                  course.subjectCode,
                                  course.topicCount,
                                )}{" "}
                                / {course.topicCount}
                              </Typography>
                            </Stack>
                            <LinearProgress
                              variant="determinate"
                              value={
                                course.topicCount
                                  ? (courseProgress(
                                      auth.learningState?.progress,
                                      course.subjectCode,
                                      course.topicCount,
                                    ) /
                                      course.topicCount) *
                                    100
                                  : 0
                              }
                              aria-label={`${course.subjectCode} completion`}
                            />
                          </>
                        ) : (
                          <Typography variant="caption">Sign in to track progress</Typography>
                        )}
                      </Box>
                      <Typography className="course-open">View units & topics <span aria-hidden="true">→</span></Typography>
                    </Box>
                  </CardActionArea>
                </Card>
              ))}
            </Box>
          )}

          {query.trim().length >= 2 && (
            <Box className="topic-search-results" aria-live="polite">
              <Box className="dashboard-section-heading">
                <Box>
                  <Typography className="eyebrow">TOPIC MATCHES</Typography>
                  <Typography variant="h2">Search across all courses</Typography>
                </Box>
                {topicSearchStatus === "ready" && (
                  <Typography variant="body2" color="text.secondary">
                    {topicSearchResults.length} result{topicSearchResults.length === 1 ? "" : "s"}
                  </Typography>
                )}
              </Box>
              {topicSearchStatus === "loading" && (
                <Box className="topic-search-loading" role="status">
                  <CircularProgress size={20} />
                  <Typography variant="body2" color="text.secondary">Searching topics…</Typography>
                </Box>
              )}
              {topicSearchStatus === "error" && (
                <Alert severity="error">{topicSearchError}</Alert>
              )}
              {topicSearchStatus === "ready" && topicSearchResults.length > 0 && (
                <Box className="topic-search-grid">
                  {topicSearchResults.map((result) => (
                    <Card className="topic-search-card" key={`${result.subjectCode}-${result.unitIndex}-${result.topicIndex}`}>
                      <CardActionArea
                        onClick={() =>
                          openTopicReference(
                            {
                              code: result.subjectCode,
                              i: result.unitIndex,
                              j: result.topicIndex,
                              name: result.topicName,
                            },
                            result.unitTitle,
                          )
                        }
                        aria-label={`Open ${result.topicName} in ${result.subjectCode}`}
                      >
                        <Box className="topic-search-card-content">
                          <Chip label={result.subjectCode} size="small" variant="outlined" />
                          <Typography variant="h3">{result.topicName}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {result.displayName} · {result.unitTitle}
                          </Typography>
                          <Typography className="topic-search-open">Open topic →</Typography>
                        </Box>
                      </CardActionArea>
                    </Card>
                  ))}
                </Box>
              )}
              {topicSearchStatus === "ready" && topicSearchResults.length === 0 && (
                <Paper className="topic-search-empty" elevation={0}>
                  <Typography variant="body2" color="text.secondary">
                    No topics match “{query.trim()}”. Try a course name, unit, or topic keyword.
                  </Typography>
                </Paper>
              )}
            </Box>
          )}

          {loadState === "ready" &&
            filteredCourses.length === 0 &&
            (query.trim().length < 2 || topicSearchStatus === "error") && (
            <Paper className="empty-state" elevation={0}>
              <SearchRounded />
              <Typography variant="h3">No matching courses</Typography>
              <Typography color="text.secondary">Try a different course code or subject name.</Typography>
            </Paper>
          )}
            </>
          )}
          {activeView === "learning" && (
            <LearningDashboard
              loading={auth.loading}
              userSignedIn={Boolean(auth.user)}
              profile={auth.profile}
              learningState={auth.learningState}
              error={auth.error}
              courses={courses}
              onSignIn={openSignIn}
              onBrowseCourses={() => setActiveView("library")}
              onOpenCourse={setSelectedCourse}
              onOpenTopic={openTopicReference}
            />
          )}
          {activeView === "compiler" && featureFlags.compiler && (
            <CompilerStudio
              accessToken={auth.session?.access_token || null}
              authLoading={auth.loading}
              onSignIn={openSignIn}
            />
          )}
          {activeView === "visualizer" && featureFlags.labs && (
            <VisualizerLab
              initialSubjectCode={courseMapExpandedCode || undefined}
              initialTopicKey={
                selectedCourse?.subjectCode === courseMapExpandedCode && selectedTopic
                  ? `${selectedTopic.unitIndex}:${selectedTopic.topic.topicKey}`
                  : undefined
              }
            />
          )}
          {activeView === "notes" && featureFlags.notes && (
            <StudyNotes
              courses={courses}
              initialSubjectCode={notesTarget?.subjectCode}
              initialUnitIndex={notesTarget?.unitIndex}
              initialTopicKey={notesTarget?.topicKey}
              initialTopicTitle={notesTarget?.topicTitle}
            />
          )}
          {activeView === "exam" && featureFlags.exams && (
            <ExamCenter
              accessToken={auth.session?.access_token || null}
              signedIn={Boolean(auth.user)}
              authLoading={auth.loading}
              onSignIn={openSignIn}
              onAttemptSubmitted={auth.refreshAccount}
            />
          )}
        </Container>
      </Box>

      <Dialog
        open={quickOverviewOpen}
        onClose={closeQuickOverview}
        fullWidth
        maxWidth="md"
        className="first-visit-overview"
      >
        <DialogTitle className="first-visit-title" component="div">
          <Box className="first-visit-mark" aria-hidden="true">
            <WidgetsOutlined />
          </Box>
          <Typography className="eyebrow">QUICK OVERVIEW · WELCOME TO TRACELAB</Typography>
          <Typography component="h2" variant="h2">Your learning workspace, at a glance.</Typography>
          <Typography color="text.secondary">
            Explore courses, visualize algorithms, and build understanding one topic at a time.
          </Typography>
        </DialogTitle>
        <DialogContent>
          <Box className="overview-feature-grid">
            {[
              ["Library", "Follow your course map and open syllabus topics."],
              ["Visualizer", "Explore algorithms through interactive, step-by-step traces."],
              ["Notes", "Choose Basic or Advanced notes for the depth you need."],
              ["Practice", "Use the compiler and exam center to apply what you learn."],
            ].map(([title, description], index) => (
              <Paper
                className="overview-feature-card"
                elevation={0}
                key={title}
                style={{ animationDelay: `${index * 90}ms` }}
              >
                <Typography className="eyebrow">0{index + 1}</Typography>
                <Typography variant="h3">{title}</Typography>
                <Typography variant="body2" color="text.secondary">{description}</Typography>
              </Paper>
            ))}
          </Box>
        </DialogContent>
        <DialogActions className="first-visit-actions">
          <Button component="a" href="/admin.html" variant="outlined">
            Admin panel
          </Button>
          <Button onClick={closeQuickOverview}>
            Skip overview
          </Button>
          <Button variant="contained" onClick={closeQuickOverview}>
            Explore TraceLab
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        className={selectedTopic ? "topic-detail-dialog" : undefined}
        open={selectedCourse !== null}
        onClose={() => {
          setSelectedCourse(null);
          setSelectedTopic(null);
          setLearningFeedback(null);
        }}
        fullWidth
        maxWidth="sm"
      >
        {selectedCourse && (
          <>
            <DialogTitle
              className={selectedTopic ? "topic-detail-title" : undefined}
              sx={{ pb: 1 }}
            >
              {selectedTopic ? (
                <Box className="topic-detail-header">
                  <Button
                    className="topic-detail-back"
                    size="medium"
                    startIcon={<ArrowBackRounded />}
                    onClick={() => {
                      setSelectedTopic(null);
                      setLearningFeedback(null);
                    }}
                  >
                    Back to syllabus
                  </Button>
                  <Box className="topic-detail-heading">
                    <Typography className="eyebrow">TOPIC GUIDE</Typography>
                    <Typography variant="h2" component="h2" className="topic-detail-name">
                      {selectedTopic.topic.title}
                    </Typography>
                    <Typography className="topic-detail-unit" color="text.secondary">
                      {selectedTopic.unitTitle}
                    </Typography>
                    <Chip
                      className="topic-detail-chip"
                      label={`${selectedCourse.subjectCode} · ${selectedTopic.topic.difficulty || "Topic"}`}
                      variant="outlined"
                      size="small"
                    />
                  </Box>
                </Box>
              ) : (
                selectedCourse.displayName
              )}
            </DialogTitle>
            <DialogContent
              className={selectedTopic ? "topic-detail-body" : undefined}
              dividers
              sx={{ maxHeight: "65vh" }}
            >
              <Stack spacing={2} sx={{ pt: 1 }}>
                {selectedTopic ? (
                  <>
                    <Box className="topic-detail-lead">
                      <Typography className="eyebrow">CHOOSE YOUR NEXT STEP</Typography>
                      <Typography color="text.secondary">
                        Study this concept, or save it to your learning list.
                      </Typography>
                    </Box>
                    {learningFeedback && (
                      <Alert severity={auth.user ? "error" : "info"}>{learningFeedback}</Alert>
                    )}
                    {auth.user && !auth.learningState && (
                      <Alert severity={auth.error ? "error" : "info"}>
                        {auth.error || "Loading your learning state…"}
                      </Alert>
                    )}
                    <Box className="topic-action-grid">
                      {featureFlags.notes && (
                        <Button
                          className="topic-action-button topic-action-notes"
                          variant="contained"
                          fullWidth
                          startIcon={<AutoStoriesOutlined />}
                          onClick={() => openTopicNotes(selectedCourse.subjectCode, selectedTopic)}
                        >
                          <Box component="span" className="topic-action-copy">
                            <Typography component="span" className="topic-action-title">
                              Open in Notes
                            </Typography>
                            <Typography component="span" className="topic-action-description">
                              Choose the Basic or Advanced study track
                            </Typography>
                          </Box>
                        </Button>
                      )}
                      <Box className="topic-personal-actions">
                        <Button
                          className="topic-action-button topic-action-secondary"
                          variant="outlined"
                          fullWidth
                          startIcon={
                            selectedTopicCompleted
                              ? <CheckCircleRounded />
                              : <CheckCircleOutlineRounded />
                          }
                          disabled={learningBusy || auth.loading || (!!auth.user && !auth.learningState)}
                          onClick={() => {
                            if (!auth.user) {
                              setLearningFeedback("Sign in to save your learning progress.");
                              setAuthFeedback(null);
                              setAuthDialogOpen(true);
                              return;
                            }
                            void toggleTopicComplete(selectedTopic);
                          }}
                        >
                          <Box component="span" className="topic-action-copy">
                            <Typography component="span" className="topic-action-title">
                              {auth.user
                                ? selectedTopicCompleted
                                  ? "Mark as not complete"
                                  : "Mark complete"
                                : "Sign in to track"}
                            </Typography>
                            <Typography component="span" className="topic-action-description">
                              Save your progress in My learning
                            </Typography>
                          </Box>
                        </Button>
                        <Button
                          className="topic-action-button topic-action-secondary"
                          variant="outlined"
                          fullWidth
                          startIcon={
                            selectedTopicBookmarked
                              ? <BookmarkRounded />
                              : <BookmarkBorderRounded />
                          }
                          disabled={learningBusy || auth.loading || (!!auth.user && !auth.learningState)}
                          onClick={() => {
                            if (!auth.user) {
                              setLearningFeedback("Sign in to bookmark this topic.");
                              setAuthFeedback(null);
                              setAuthDialogOpen(true);
                              return;
                            }
                            void toggleTopicBookmark(selectedTopic);
                          }}
                        >
                          <Box component="span" className="topic-action-copy">
                            <Typography component="span" className="topic-action-title">
                              {auth.user
                                ? selectedTopicBookmarked
                                  ? "Remove bookmark"
                                  : "Bookmark topic"
                                : "Sign in to bookmark"}
                            </Typography>
                            <Typography component="span" className="topic-action-description">
                              Keep this topic close at hand
                            </Typography>
                          </Box>
                        </Button>
                      </Box>
                    </Box>
                    {learningBusy && <LinearProgress aria-label="Saving learning state" />}
                  </>
                ) : (
                  <>
                <Chip
                  label={`${selectedCourse.subjectCode} · ${selectedCourse.unitCount} units · ${selectedCourse.topicCount} topics`}
                  color="primary"
                  variant="outlined"
                  sx={{ alignSelf: "flex-start" }}
                />
                <Typography color="text.secondary">
                  Course map: open a unit below, then choose a topic to continue.
                </Typography>
                {detailState === "loading" && (
                  <Box className="loading-state" role="status" aria-label="Loading course details">
                    <CircularProgress size={24} />
                    <Typography color="text.secondary">Loading syllabus…</Typography>
                  </Box>
                )}
                {detailState === "error" && <Alert severity="error">{detailError}</Alert>}
                {detailState === "ready" && courseDetails?.units.map((unit) => (
                  <Accordion key={unit.unitIndex} disableGutters>
                    <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Typography sx={{ fontWeight: 650 }}>{unit.title}</Typography>
                        <Chip size="small" label={`${unit.topicCount} topics`} />
                      </Stack>
                    </AccordionSummary>
                    <AccordionDetails sx={{ pt: 0 }}>
                      <List dense disablePadding>
                        {unit.topics.map((topic) => {
                          const isComplete =
                            auth.learningState?.progress[selectedCourse.subjectCode]?.includes(
                              topic.topicKey,
                            ) || false;
                          return (
                            <ListItem key={topic.topicKey} disablePadding>
                              <ListItemButton
                                onClick={() => {
                                  setSelectedTopic({
                                    topic,
                                    unitIndex: unit.unitIndex,
                                    unitTitle: unit.title,
                                  });
                                  setLearningFeedback(null);
                                }}
                                aria-label={`Open topic ${topic.title}`}
                              >
                                <ListItemText
                                  primary={topic.title}
                                  secondary={topic.difficulty || undefined}
                                  slotProps={{ primary: { variant: "body2" } }}
                                />
                                {isComplete && (
                                  <CheckCircleRounded color="success" fontSize="small" />
                                )}
                                {auth.learningState?.bookmarks.some(
                                  (bookmark) =>
                                    bookmark.code === selectedCourse.subjectCode &&
                                    bookmark.i === unit.unitIndex &&
                                    bookmark.j === topic.topicIndex,
                                ) && (
                                  <BookmarkRounded color="primary" fontSize="small" sx={{ ml: 1 }} />
                                )}
                              </ListItemButton>
                            </ListItem>
                          );
                        })}
                      </List>
                    </AccordionDetails>
                  </Accordion>
                ))}
                  </>
                )}
              </Stack>
            </DialogContent>
            <DialogActions
              sx={{
                px: 3,
                pb: 2,
                justifyContent: selectedTopic ? "space-between" : "flex-end",
              }}
            >
              {selectedTopic && featureFlags.notes && (
                <Button
                  endIcon={<ArrowForwardRounded />}
                  onClick={() => openTopicNotes(selectedCourse.subjectCode, selectedTopic)}
                >
                  Skip to topic
                </Button>
              )}
              <Button
                onClick={() => {
                  setSelectedCourse(null);
                  setSelectedTopic(null);
                  setLearningFeedback(null);
                }}
              >
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Dialog
        open={authDialogOpen}
        onClose={() => !authBusy && setAuthDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <Box component="form" onSubmit={submitAuth}>
          <DialogTitle>{authMode === "signin" ? "Welcome back" : "Create your account"}</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {!auth.configured && <Alert severity="info">{auth.configurationMessage}</Alert>}
              {authFeedback && (
                <Alert severity={authFeedback.error ? "error" : "success"}>
                  {authFeedback.message}
                </Alert>
              )}
              {authMode === "signup" && (
                <TextField
                  label="Full name"
                  autoComplete="name"
                  value={authFullName}
                  onChange={(event) => setAuthFullName(event.target.value)}
                  required
                  disabled={!auth.configured || authBusy}
                />
              )}
              <TextField
                label="Email"
                type="email"
                autoComplete="email"
                value={authEmail}
                onChange={(event) => setAuthEmail(event.target.value)}
                required
                disabled={!auth.configured || authBusy}
              />
              <TextField
                label="Password"
                type="password"
                autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
                slotProps={{ htmlInput: { minLength: 6 } }}
                required
                disabled={!auth.configured || authBusy}
              />
              {authMode === "signup" && (
                <TextField
                  label="Confirm password"
                  type="password"
                  autoComplete="new-password"
                  value={authPasswordConfirm}
                  onChange={(event) => setAuthPasswordConfirm(event.target.value)}
                  slotProps={{ htmlInput: { minLength: 6 } }}
                  required
                  disabled={!auth.configured || authBusy}
                />
              )}
              {authMode === "signin" && (
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                  <Button
                    type="button"
                    variant="outlined"
                    startIcon={<Google />}
                    onClick={signInWithGoogle}
                    disabled={!auth.configured || authBusy}
                    fullWidth
                  >
                    Google
                  </Button>
                  <Button
                    type="button"
                    variant="outlined"
                    startIcon={<GitHub />}
                    onClick={signInWithGitHub}
                    disabled={!auth.configured || authBusy}
                    fullWidth
                  >
                    GitHub
                  </Button>
                </Stack>
              )}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ flexWrap: "wrap", justifyContent: "space-between", px: 3, py: 2 }}>
            <Button
              type="button"
              onClick={() => {
                setAuthMode(authMode === "signin" ? "signup" : "signin");
                setAuthFeedback(null);
              }}
              disabled={authBusy}
            >
              {authMode === "signin" ? "Create account" : "I have an account"}
            </Button>
            <Stack direction="row" spacing={1}>
              <Button type="button" onClick={() => setAuthDialogOpen(false)} disabled={authBusy}>Cancel</Button>
              <Button type="submit" variant="contained" disabled={!auth.configured || authBusy}>
                {authBusy ? "Please wait…" : authMode === "signin" ? "Sign in" : "Create account"}
              </Button>
            </Stack>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}

interface LearningDashboardProps {
  loading: boolean;
  userSignedIn: boolean;
  profile: AccountProfile | null;
  learningState: LearningState | null;
  error: string | null;
  courses: CourseSummary[];
  onSignIn(): void;
  onBrowseCourses(): void;
  onOpenCourse(course: CourseSummary): void;
  onOpenTopic(reference: TopicReference): void;
}

function LearningDashboard({
  loading,
  userSignedIn,
  profile,
  learningState,
  error,
  courses,
  onSignIn,
  onBrowseCourses,
  onOpenCourse,
  onOpenTopic,
}: LearningDashboardProps) {
  const completedTopics = courses.reduce(
    (sum, course) =>
      sum + courseProgress(learningState?.progress, course.subjectCode, course.topicCount),
    0,
  );
  const totalTopics = courses.reduce((sum, course) => sum + course.topicCount, 0);
  const bookmarks = learningState?.bookmarks || [];
  const progressPercent = totalTopics
    ? Math.round((completedTopics / totalTopics) * 100)
    : 0;

  return (
    <Box className="learning-dashboard">
      <Box className="dashboard-heading">
        <Box>
          <Typography className="eyebrow">YOUR STUDY DESK</Typography>
          <Typography component="h1" variant="h1" className="page-title">
            My learning
          </Typography>
          <Typography color="text.secondary" className="page-intro">
            Pick up where you left off and keep the topics you want close.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<MenuBookOutlined />}
          onClick={onBrowseCourses}
        >
          Browse courses
        </Button>
      </Box>

      {loading && (
        <Box className="loading-state" role="status" aria-label="Loading learning dashboard">
          <CircularProgress size={26} />
          <Typography color="text.secondary">Loading your learning space…</Typography>
        </Box>
      )}

      {!loading && !userSignedIn && (
        <Paper className="dashboard-gate" elevation={0}>
          <Avatar className="dashboard-gate-icon"><SpaceDashboardOutlined /></Avatar>
          <Typography variant="h2">Your progress, all in one place.</Typography>
          <Typography color="text.secondary">
            Sign in to view completed topics, saved bookmarks, and your learning streak.
          </Typography>
          <Button variant="contained" onClick={onSignIn}>Sign in to continue</Button>
        </Paper>
      )}

      {userSignedIn && error && <Alert severity="error">{error}</Alert>}

      {userSignedIn && !loading && !learningState && !error && (
        <Alert severity="warning">Your learning data is not available right now.</Alert>
      )}

      {userSignedIn && learningState && (
        <>
          <Box className="dashboard-stat-grid">
            <StatCard
              label="Topics completed"
              value={completedTopics}
              icon={<CheckCircleRounded />}
            />
            <StatCard
              label="Saved topics"
              value={bookmarks.length}
              icon={<BookmarkRounded />}
            />
            <StatCard
              label="Points"
              value={profile?.points || 0}
              icon={<SchoolOutlined />}
            />
            <StatCard
              label="Day streak"
              value={profile?.streakDays || 0}
              icon={<SpaceDashboardOutlined />}
            />
          </Box>

          <Paper className="overall-progress" elevation={0}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}
            >
              <Box>
                <Typography variant="h3">Overall course progress</Typography>
                <Typography variant="body2" color="text.secondary">
                  {completedTopics} of {totalTopics} catalog topics completed
                </Typography>
              </Box>
              <Typography className="progress-percent">{progressPercent}%</Typography>
            </Stack>
            <LinearProgress variant="determinate" value={progressPercent} />
          </Paper>

          <Box className="dashboard-section">
            <Box className="dashboard-section-heading">
              <Box>
                <Typography className="eyebrow">YOUR LIBRARY</Typography>
                <Typography variant="h2">Bookmarked topics</Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">
                {bookmarks.length} saved
              </Typography>
            </Box>
            {bookmarks.length ? (
              <Box className="saved-topic-grid">
                {bookmarks.map((bookmark) => (
                  <Card className="saved-topic-card" key={`${bookmark.code}-${bookmark.i}-${bookmark.j}`}>
                    <CardActionArea
                      onClick={() => onOpenTopic(bookmark)}
                      aria-label={`Open bookmarked topic ${bookmark.name}`}
                    >
                      <Box className="saved-topic-content">
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                          <Chip label={bookmark.code} size="small" variant="outlined" />
                          <BookmarkRounded color="primary" fontSize="small" />
                        </Stack>
                        <Typography variant="h3">{bookmark.name}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          Unit {bookmark.i + 1} · Open topic
                        </Typography>
                      </Box>
                    </CardActionArea>
                  </Card>
                ))}
              </Box>
            ) : (
              <Paper className="empty-state dashboard-empty" elevation={0}>
                <BookmarkBorderRounded />
                <Typography variant="h3">No saved topics yet</Typography>
                <Typography color="text.secondary">
                  Bookmark topics from a course syllabus and they’ll show up here.
                </Typography>
                <Button onClick={onBrowseCourses}>Explore the course library</Button>
              </Paper>
            )}
          </Box>

          <Box className="dashboard-section">
            <Box className="dashboard-section-heading">
              <Box>
                <Typography className="eyebrow">KEEP GOING</Typography>
                <Typography variant="h2">Your courses</Typography>
              </Box>
            </Box>
            <Box className="dashboard-course-grid">
              {courses.map((course) => {
                const completed = courseProgress(
                  learningState.progress,
                  course.subjectCode,
                  course.topicCount,
                );
                const percent = course.topicCount
                  ? Math.round((completed / course.topicCount) * 100)
                  : 0;
                return (
                  <Card className="dashboard-course-card" key={course.subjectCode}>
                    <CardActionArea onClick={() => onOpenCourse(course)}>
                      <Box className="dashboard-course-content">
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                          <Chip label={course.subjectCode} size="small" variant="outlined" />
                          <Typography variant="caption">{percent}%</Typography>
                        </Stack>
                        <Typography variant="h3">{course.displayName}</Typography>
                        <LinearProgress variant="determinate" value={percent} />
                        <Typography variant="body2" color="text.secondary">
                          {completed} of {course.topicCount} topics complete
                        </Typography>
                      </Box>
                    </CardActionArea>
                  </Card>
                );
              })}
            </Box>
          </Box>
        </>
      )}
    </Box>
  );
}

function StatCard({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <Paper className="stat-card" elevation={0}>
      <Avatar className="stat-icon">{icon}</Avatar>
      <Box>
        <Typography variant="h2">{value}</Typography>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
      </Box>
    </Paper>
  );
}
