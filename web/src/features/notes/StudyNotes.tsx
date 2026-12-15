import { useEffect, useMemo, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import PrintOutlined from "@mui/icons-material/PrintOutlined";
import {
  fetchCourseDetails,
  type CourseDetails,
  type CourseSummary,
} from "../../api/courses";
import {
  fetchPublishedTopicNotes,
  type NoteBlock,
  type NoteDocument,
  type PublishedTopicNotes,
} from "../../api/study-notes";

type Track = "basic" | "advanced";
type LoadState = "loading" | "ready" | "error";

const TRACK_TARGETS: Record<Track, { minWords: number; maxWords?: number; label: string }> = {
  basic: { minWords: 2250, maxWords: 2700, label: "Basic" },
  advanced: { minWords: 6750, label: "Advanced" },
};

interface TopicNotes {
  topicTitle: string;
  notes: PublishedTopicNotes;
}

function documentForTrack(notes: PublishedTopicNotes, track: Track): NoteDocument | null {
  if (!notes.published || !notes.content) return null;
  if (track === "advanced") {
    return notes.content.studyTracks?.advanced || notes.content.advanced || null;
  }
  if (notes.content.studyTracks?.basic || notes.content.basic) {
    return notes.content.studyTracks?.basic || notes.content.basic || null;
  }
  const basicDocument = { ...notes.content };
  delete basicDocument.studyTracks;
  delete basicDocument.basic;
  delete basicDocument.advanced;
  return basicDocument;
}

function countDocumentWords(documents: NoteDocument[]): number {
  const excludedKeys = new Set(["code", "syntax", "url", "language", "id", "type"]);
  const text: string[] = [];
  const collect = (value: unknown, key = "") => {
    if (typeof value === "string") {
      if (!excludedKeys.has(key.toLowerCase())) text.push(value);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => collect(item));
      return;
    }
    if (value && typeof value === "object") {
      Object.entries(value).forEach(([childKey, child]) => collect(child, childKey));
    }
  };
  documents.forEach((document) => collect(document));
  return (text.join(" ").match(/\b[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*\b/gu) || []).length;
}

function renderBlock(block: NoteBlock, index: number) {
  const text = typeof block.text === "string" ? block.text : "";
  const title = typeof block.title === "string" ? block.title : "";
  const items = Array.isArray(block.items)
    ? block.items.filter((item): item is string => typeof item === "string")
    : [];
  switch (block.type) {
    case "heading":
      return <Typography key={index} variant="h3" sx={{ mt: 2 }}>{text}</Typography>;
    case "paragraph":
      return <Typography key={index} component="p" sx={{ mb: 2 }}>{text}</Typography>;
    case "list":
    case "exam_tips":
    case "dry_run":
      return (
        <Box key={index} sx={{ my: 1.5 }}>
          {title && <Typography sx={{ fontWeight: 700 }}>{title}</Typography>}
          <Box component={block.type === "dry_run" ? "ol" : "ul"} sx={{ mt: 0.5, pl: 3 }}>
            {items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}
          </Box>
        </Box>
      );
    case "code":
      return typeof block.code === "string" ? (
        <Paper key={index} variant="outlined" sx={{ my: 1.5, p: 1.5, overflowX: "auto" }}>
          {title && <Typography variant="subtitle2" sx={{ mb: 1 }}>{title}</Typography>}
          <Box component="pre" sx={{ m: 0, whiteSpace: "pre-wrap" }}>{block.code}</Box>
        </Paper>
      ) : null;
    case "example":
      return (
        <Paper key={index} variant="outlined" sx={{ my: 1.5, p: 1.5 }}>
          <Typography sx={{ fontWeight: 700 }}>{title || "Worked example"}</Typography>
          {typeof block.explanation === "string" && <Typography sx={{ mt: 0.5 }}>{block.explanation}</Typography>}
          {typeof block.input === "string" && <Typography variant="body2">Input: {block.input}</Typography>}
          {typeof block.output === "string" && <Typography variant="body2">Output: {block.output}</Typography>}
        </Paper>
      );
    case "important_questions":
      return (
        <Box key={index} sx={{ my: 1.5 }}>
          <Typography sx={{ fontWeight: 700 }}>{title || "Review questions"}</Typography>
          {Array.isArray(block.items) && block.items.map((item, itemIndex) => {
            if (!item || typeof item !== "object") return null;
            const question = "question" in item && typeof item.question === "string" ? item.question : "";
            const answer = "answer" in item && typeof item.answer === "string" ? item.answer : "";
            return (
              <Box key={itemIndex} sx={{ mt: 1 }}>
                <Typography>{question}</Typography>
                {answer && <Typography color="text.secondary">{answer}</Typography>}
              </Box>
            );
          })}
        </Box>
      );
    default:
      return null;
  }
}

function NoteArticle({ document }: { document: NoteDocument }) {
  return (
    <Box>
      <Typography variant="h3" component="h3">{document.title}</Typography>
      {document.subtitle && <Typography variant="caption" color="text.secondary">{document.subtitle}</Typography>}
      {document.introduction && <Typography component="p" sx={{ mt: 1, mb: 2 }}>{document.introduction}</Typography>}
      {document.blocks.map(renderBlock)}
      {document.summary && (
        <Paper variant="outlined" sx={{ mt: 2, p: 1.5 }}>
          <Typography sx={{ fontWeight: 700 }}>Summary</Typography>
          <Typography>{document.summary}</Typography>
        </Paper>
      )}
    </Box>
  );
}

function trackDocument(notes: TopicNotes, track: Track) {
  return documentForTrack(notes.notes, track);
}

interface StudyNotesProps {
  courses: CourseSummary[];
  initialSubjectCode?: string;
  initialUnitIndex?: number;
  initialTopicKey?: string;
  initialTopicTitle?: string;
}

export default function StudyNotes({
  courses,
  initialSubjectCode,
  initialUnitIndex,
  initialTopicKey,
  initialTopicTitle,
}: StudyNotesProps) {
  const defaultCourse = courses.find((course) => course.subjectCode === initialSubjectCode)
    || courses.find((course) => course.subjectCode === "CSE205")
    || courses[0];
  const [subjectCode, setSubjectCode] = useState(initialSubjectCode || defaultCourse?.subjectCode || "");
  const [track, setTrack] = useState<Track | null>(null);
  const [details, setDetails] = useState<CourseDetails | null>(null);
  const [unitIndex, setUnitIndex] = useState<number | "">("");
  const [focusedTopicKey, setFocusedTopicKey] = useState(initialTopicKey || "");
  const [detailState, setDetailState] = useState<LoadState>("loading");
  const [notesState, setNotesState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [topicNotes, setTopicNotes] = useState<TopicNotes[]>([]);

  useEffect(() => {
    if (!subjectCode && defaultCourse) setSubjectCode(defaultCourse.subjectCode);
  }, [defaultCourse, subjectCode]);

  useEffect(() => {
    setFocusedTopicKey(initialTopicKey || "");
  }, [initialSubjectCode, initialUnitIndex, initialTopicKey]);

  useEffect(() => {
    if (!subjectCode || !track) return;
    const controller = new AbortController();
    setDetailState("loading");
    setDetails(null);
    setUnitIndex("");
    setError("");
    fetchCourseDetails(subjectCode, controller.signal)
      .then((course) => {
        setDetails(course);
        const preferredUnit = initialSubjectCode === subjectCode
          ? course.units.find((unit) => unit.unitIndex === initialUnitIndex)
          : undefined;
        setUnitIndex(preferredUnit?.unitIndex ?? course.units[0]?.unitIndex ?? "");
        setDetailState("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Course units could not be loaded.");
        setDetailState("error");
      });
    return () => controller.abort();
  }, [subjectCode, track]);

  const selectedUnit = useMemo(
    () => details?.units.find((unit) => unit.unitIndex === unitIndex) || null,
    [details, unitIndex],
  );
  const focusedTopic = useMemo(
    () => selectedUnit?.topics.find((topic) => topic.topicKey === focusedTopicKey) || null,
    [focusedTopicKey, selectedUnit],
  );

  useEffect(() => {
    if (!subjectCode || !selectedUnit || !track) {
      setTopicNotes([]);
      return;
    }
    const controller = new AbortController();
    setNotesState("loading");
    setError("");
    Promise.all(
      selectedUnit.topics.map(async (topic) => ({
        topicTitle: topic.title,
        notes: await fetchPublishedTopicNotes(subjectCode, topic.topicKey, controller.signal),
      })),
    )
      .then((items) => {
        setTopicNotes(items);
        setNotesState("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Unit notes could not be loaded.");
        setNotesState("error");
      });
    return () => controller.abort();
  }, [subjectCode, selectedUnit, track]);

  const documents = useMemo(
    () => track
      ? topicNotes
        .filter((item) => !focusedTopicKey || item.notes.topicKey === focusedTopicKey)
        .map((item) => trackDocument(item, track))
        .filter((doc): doc is NoteDocument => doc !== null)
      : [],
    [focusedTopicKey, topicNotes, track],
  );
  const wordCount = useMemo(() => countDocumentWords(documents), [documents]);
  const target = TRACK_TARGETS[track || "basic"];
  const coverage = focusedTopicKey
    ? "Selected topic"
    : `${documents.length} of ${selectedUnit?.topics.length || 0} topics`;
  const progress = Math.min(100, Math.round((wordCount / target.minWords) * 100));
  const targetMet = wordCount >= target.minWords && (target.maxWords === undefined || wordCount <= target.maxWords);
  const targetStatus = targetMet
    ? "Word target met"
    : target.maxWords !== undefined && wordCount > target.maxWords
      ? `${(wordCount - target.maxWords).toLocaleString()} words above recommended range`
      : `${Math.max(0, target.minWords - wordCount).toLocaleString()} words to minimum`;

  if (!track) {
    return (
      <Box className="study-notes-root notes-level-picker">
        <Box className="welcome-row">
          <Box>
            <Typography className="eyebrow">
              {focusedTopicKey ? "STUDY NOTES · TOPIC" : "STUDY NOTES · CHOOSE YOUR DEPTH"}
            </Typography>
            <Typography component="h1" variant="h1" className="page-title">
              {focusedTopicKey
                ? initialTopicTitle || "Choose a study track"
                : "How deeply would you like to study?"}
            </Typography>
            <Typography color="text.secondary" className="page-intro">
              {focusedTopicKey
                ? "Choose a track to open notes for this topic only."
                : "Start with a clear foundation or explore the concepts in depth."}
            </Typography>
          </Box>
        </Box>
        <Box className="notes-level-grid">
          {([
            {
              id: "basic" as const,
              title: "Basic notes",
              length: focusedTopicKey ? "For this topic" : "5–6 pages per unit",
              description: "Core ideas, simple explanations, key terms, and worked examples.",
            },
            {
              id: "advanced" as const,
              title: "Advanced notes",
              length: focusedTopicKey ? "For this topic" : "15+ pages per unit",
              description: "In-depth concepts, detailed derivations, complexity, and extended examples.",
            },
          ]).map((option, index) => (
            <Card
              className="notes-level-card"
              elevation={0}
              key={option.id}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <CardActionArea onClick={() => setTrack(option.id)} aria-label={`Open ${option.title}`}>
                <Typography className="eyebrow">0{index + 1} · {option.length}</Typography>
                <Typography variant="h2">{option.title}</Typography>
                <Typography color="text.secondary">{option.description}</Typography>
                <Box className="notes-level-action">
                  Open {option.title} <ArrowForwardRounded fontSize="small" />
                </Box>
              </CardActionArea>
            </Card>
          ))}
        </Box>
      </Box>
    );
  }

  return (
    <Box className={`study-notes-root notes-section-enter notes-section-${track}`} key={track}>
      <Box className="welcome-row">
        <Box>
          <Typography className="eyebrow">
            {focusedTopicKey ? "STUDY NOTES · TOPIC" : "STUDY NOTES · UNIT BOOKS"}
          </Typography>
          <Typography component="h1" variant="h1" className="page-title">
            {focusedTopic?.title || (track === "basic" ? "Basic notes" : "Advanced notes")}
          </Typography>
          <Typography color="text.secondary" className="page-intro">
            {focusedTopicKey
              ? `${target.label} notes for this topic.`
              : track === "basic"
                ? "Build a clear foundation with concise explanations and worked examples."
                : "Go deeper with extended concepts, derivations, and detailed examples."}
          </Typography>
        </Box>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          {focusedTopicKey && (
            <Button
              variant="outlined"
              onClick={() => setFocusedTopicKey("")}
            >
              All topics in unit
            </Button>
          )}
          <Button
            variant="outlined"
            startIcon={<ArrowBackRounded />}
            onClick={() => setTrack(null)}
          >
            Note levels
          </Button>
          <Button
            variant="outlined"
            startIcon={<PrintOutlined />}
            disabled={documents.length === 0}
            onClick={() => window.print()}
            className="study-notes-controls"
          >
            {focusedTopicKey ? "Print topic" : "Print unit"}
          </Button>
        </Stack>
      </Box>

      <Paper className="study-notes-controls" elevation={0} sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ alignItems: { md: "center" } }}>
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel id="notes-course-label">Course</InputLabel>
            <Select
              labelId="notes-course-label"
              value={subjectCode}
              label="Course"
              onChange={(event) => {
                setFocusedTopicKey("");
                setSubjectCode(event.target.value);
              }}
            >
              {courses.map((course) => (
                <MenuItem key={course.subjectCode} value={course.subjectCode}>
                  {course.subjectCode} · {course.displayName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 220 }} disabled={detailState !== "ready"}>
            <InputLabel id="notes-unit-label">Unit</InputLabel>
            <Select
              labelId="notes-unit-label"
              value={unitIndex}
              label="Unit"
              onChange={(event) => {
                setFocusedTopicKey("");
                setUnitIndex(Number(event.target.value));
              }}
            >
              {details?.units.map((unit) => (
                <MenuItem key={unit.unitIndex} value={unit.unitIndex}>
                  Unit {unit.unitIndex + 1} · {unit.title}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Paper>

      {detailState === "loading" && (
        <Box className="loading-state" role="status"><CircularProgress size={24} /><Typography>Loading course units…</Typography></Box>
      )}
      {detailState === "error" && <Alert severity="error">{error}</Alert>}
      {detailState === "ready" && selectedUnit && (
        <Box className="study-notes-print-root">
          {!focusedTopicKey ? (
            <Paper className="study-notes-progress" elevation={0} sx={{ p: 2, mb: 2 }}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "space-between" }}>
                <Box>
                  <Typography className="eyebrow">{details?.subjectCode} · {selectedUnit.title}</Typography>
                  <Typography variant="h2">{target.label} unit book</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {coverage} · {wordCount.toLocaleString()} words · approximately {(wordCount / 450).toFixed(1)} A4 pages
                  </Typography>
                </Box>
                <Chip
                  color={targetMet ? "success" : "warning"}
                  label={targetStatus}
                  sx={{ alignSelf: { sm: "center" } }}
                />
              </Stack>
              <LinearProgress variant="determinate" value={progress} sx={{ mt: 1.5 }} />
              <Typography variant="caption" color="text.secondary">
                Target: {target.maxWords ? "2,250–2,700" : "at least 6,750"} words. Page estimate uses 450 words per page; actual print pagination varies.
              </Typography>
            </Paper>
          ) : (
            <Paper className="study-notes-progress" elevation={0} sx={{ p: 2, mb: 2 }}>
              <Typography className="eyebrow">
                {details?.subjectCode} · {selectedUnit.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {target.label} topic notes
              </Typography>
            </Paper>
          )}

          {notesState === "loading" && (
            <Box className="loading-state" role="status">
              <CircularProgress size={24} />
              <Typography>Loading published {focusedTopicKey ? "topic" : "unit"} notes…</Typography>
            </Box>
          )}
          {notesState === "error" && <Alert severity="error">{error}</Alert>}
          {notesState === "ready" && focusedTopicKey && !focusedTopic && (
            <Alert severity="error">
              This topic is not available in the selected unit. Choose a different unit or return to all topics.
            </Alert>
          )}
          {notesState === "ready" && focusedTopicKey && focusedTopic && documents.length === 0 && (
            <Alert severity="info">
              No published {track === "basic" ? "Basic" : "Advanced"} notes are available for {focusedTopic.title} yet.
            </Alert>
          )}
          {notesState === "ready" && !focusedTopicKey && documents.length === 0 && (
            <Alert severity="info">
              No published {track === "basic" ? "Basic" : "Advanced"} notes are available for this unit yet.
              {track === "advanced" && " Advanced material is never substituted with Basic notes."}
            </Alert>
          )}
          {notesState === "ready" && focusedTopicKey && focusedTopic && documents.length > 0 && (
            <Paper className="study-notes-topic" elevation={0} sx={{ p: 2 }}>
              <NoteArticle document={documents[0]} />
            </Paper>
          )}
          {notesState === "ready" && !focusedTopicKey && documents.length > 0 && (
            <Stack spacing={1} className="study-notes-book">
              {topicNotes.map((item) => {
                const document = trackDocument(item, track);
                return (
                  <Accordion
                    key={item.notes.topicKey}
                    className="study-notes-topic"
                    defaultExpanded={
                      initialSubjectCode === subjectCode
                      && initialUnitIndex === unitIndex
                      && item.notes.topicKey === initialTopicKey
                    }
                  >
                    <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <Typography sx={{ fontWeight: 650 }}>{item.topicTitle}</Typography>
                        {document ? <Chip size="small" color="success" label="Published" /> : <Chip size="small" label="Not published" />}
                      </Stack>
                    </AccordionSummary>
                    <AccordionDetails>
                      {document
                        ? <NoteArticle document={document} />
                        : <Typography color="text.secondary">
                            No published {track === "basic" ? "Basic" : "Advanced"} notes for this topic yet.
                          </Typography>}
                    </AccordionDetails>
                  </Accordion>
                );
              })}
            </Stack>
          )}
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>
            Page counts are estimates, not guaranteed pagination. Print settings, font size, and diagrams affect the final page count.
          </Typography>
        </Box>
      )}
    </Box>
  );
}
