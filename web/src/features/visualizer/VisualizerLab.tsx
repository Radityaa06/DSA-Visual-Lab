import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Slider,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import PauseRounded from "@mui/icons-material/PauseRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import RestartAltRounded from "@mui/icons-material/RestartAltRounded";
import SkipNextRounded from "@mui/icons-material/SkipNextRounded";
import SkipPreviousRounded from "@mui/icons-material/SkipPreviousRounded";
import { fetchCourseDetails, fetchCourses, type CourseDetails, type CourseSummary } from "../../api/courses";
import { fetchVisualizerConfig, type VisualizerConfig } from "../../api/visualizers";

type LoadState = "loading" | "ready" | "error";
type Engine =
  | "bubble-sort"
  | "merge-sort"
  | "selection-sort"
  | "insertion-sort"
  | "binary-search"
  | "linear-search"
  | "stack"
  | "queue"
  | "circular-queue"
  | "linked-list"
  | "doubly-linked-list"
  | "binary-search-tree"
  | "graph-bfs"
  | "graph-dfs"
  | "factorial"
  | "fibonacci"
  | "unsupported";
type VisualizationCategory = "Sorting" | "Searching" | "Data structures" | "Graphs" | "Recursion";

interface VisualizerModel {
  id: Exclude<Engine, "unsupported">;
  title: string;
  category: VisualizationCategory;
  description: string;
  defaultInput: string;
}

const VISUALIZER_MODELS: VisualizerModel[] = [
  { id: "bubble-sort", title: "Bubble sort", category: "Sorting", description: "Compare adjacent values and watch swaps move larger values right.", defaultInput: "5, 1, 4, 2" },
  { id: "selection-sort", title: "Selection sort", category: "Sorting", description: "Find the smallest remaining value and place it in order.", defaultInput: "8, 3, 6, 2, 7" },
  { id: "insertion-sort", title: "Insertion sort", category: "Sorting", description: "Grow a sorted prefix by inserting each next value into place.", defaultInput: "7, 3, 5, 2, 6" },
  { id: "merge-sort", title: "Merge sort", category: "Sorting", description: "Merge progressively larger sorted ranges into one ordered array.", defaultInput: "8, 3, 6, 2, 7, 1" },
  { id: "linear-search", title: "Linear search", category: "Searching", description: "Inspect each value from left to right until the target is found.", defaultInput: "8, 3, 6, 2, 7" },
  { id: "binary-search", title: "Binary search", category: "Searching", description: "Halve a sorted range repeatedly to locate a target.", defaultInput: "1, 3, 5, 7, 9" },
  { id: "stack", title: "Stack · LIFO", category: "Data structures", description: "Push values onto the top, then pop the most recent value.", defaultInput: "4, 8, 2, 6" },
  { id: "queue", title: "Queue · FIFO", category: "Data structures", description: "Enqueue at the rear and dequeue from the front.", defaultInput: "4, 8, 2, 6" },
  { id: "circular-queue", title: "Circular queue", category: "Data structures", description: "Reuse a freed queue slot by wrapping the rear pointer.", defaultInput: "4, 8, 2, 6" },
  { id: "linked-list", title: "Linked list", category: "Data structures", description: "Append nodes, follow next pointers, and search the chain.", defaultInput: "4, 8, 2, 6" },
  { id: "doubly-linked-list", title: "Doubly linked list", category: "Data structures", description: "Trace a node chain with both next and previous links.", defaultInput: "4, 8, 2, 6" },
  { id: "binary-search-tree", title: "Binary search tree", category: "Data structures", description: "Insert values by comparing each node and following left or right.", defaultInput: "8, 3, 10, 1, 6, 14" },
  { id: "graph-bfs", title: "Breadth-first search", category: "Graphs", description: "Explore a graph one distance layer at a time with a queue.", defaultInput: "1, 2, 3, 4, 5, 6" },
  { id: "graph-dfs", title: "Depth-first search", category: "Graphs", description: "Follow a path deeply before backtracking to another branch.", defaultInput: "1, 2, 3, 4, 5, 6" },
  { id: "factorial", title: "Factorial recursion", category: "Recursion", description: "Follow recursive calls down to the base case and unwind the results.", defaultInput: "5" },
  { id: "fibonacci", title: "Fibonacci sequence", category: "Recursion", description: "Build each term from the two preceding values.", defaultInput: "8" },
];

interface TraceFrame {
  label: string;
  note: string;
  values: number[];
  activeIndices: number[];
  activeIndex?: number;
  visualization?: "array" | "linked-list" | "tree" | "graph" | "call-stack" | "circular-queue";
  activeValues?: number[];
  treeNodes?: Array<{ value: number; x: number; depth: number }>;
  treeEdges?: Array<{ fromX: number; fromDepth: number; toX: number; toDepth: number }>;
  graphNodes?: number[];
  graphEdges?: Array<[number, number]>;
  graphVisited?: number[];
  graphFrontier?: number[];
  circularSlots?: Array<number | null>;
  frontSlot?: number;
  rearSlot?: number;
}

const VISUALIZER_CATEGORIES = ["All", "Sorting", "Searching", "Data structures", "Graphs", "Recursion"] as const;

interface ConfigState {
  status: LoadState;
  data: VisualizerConfig | null;
  error: string;
}

interface VisualizerLabProps {
  initialSubjectCode?: string;
  initialTopicKey?: string;
}

function chooseEngine(title: string): Engine {
  const topic = title.toLowerCase();
  if (topic.includes("merge sort")) return "merge-sort";
  if (topic.includes("selection sort")) return "selection-sort";
  if (topic.includes("insertion sort")) return "insertion-sort";
  if (topic.includes("binary search tree") || topic === "bst") return "binary-search-tree";
  if (topic.includes("sort")) return "bubble-sort";
  if (topic.includes("binary search")) return "binary-search";
  if (topic.includes("search")) return "linear-search";
  if (topic.includes("circular queue")) return "circular-queue";
  if (topic.includes("doubly linked")) return "doubly-linked-list";
  if (topic.includes("linked list")) return "linked-list";
  if (topic.includes("breadth-first") || topic.includes("bfs")) return "graph-bfs";
  if (topic.includes("depth-first") || topic.includes("dfs")) return "graph-dfs";
  if (topic.includes("graph")) return "graph-bfs";
  if (topic.includes("factorial")) return "factorial";
  if (topic.includes("fibonacci")) return "fibonacci";
  if (topic.includes("recursion")) return "factorial";
  if (topic.includes("stack") || topic.includes("push") || topic.includes("pop")) return "stack";
  if (topic.includes("queue") || topic.includes("enqueue") || topic.includes("dequeue")) return "queue";
  return "unsupported";
}

function getTopicModels(title: string, engine: Engine): VisualizerModel[] {
  const topic = title.toLowerCase();
  const modelFor = (id: Engine) => VISUALIZER_MODELS.filter((model) => model.id === id);
  const modelsInCategory = (category: VisualizationCategory) =>
    VISUALIZER_MODELS.filter((model) => model.category === category);

  if (topic.includes("sort") && topic.includes("search")) {
    return [...modelsInCategory("Sorting"), ...modelsInCategory("Searching")];
  }
  if (topic.includes("stack") && topic.includes("queue")) {
    return modelsInCategory("Data structures").filter((model) =>
      model.id === "stack" || model.id === "queue" || model.id === "circular-queue",
    );
  }
  if (topic.includes("sort")) {
    const specificSort = ["merge sort", "selection sort", "insertion sort", "bubble sort"]
      .find((name) => topic.includes(name));
    return specificSort
      ? modelFor(chooseEngine(specificSort))
      : modelsInCategory("Sorting");
  }
  if (topic.includes("search")) {
    if (topic.includes("binary search tree")) return modelFor("binary-search-tree");
    const specificSearch = ["binary search", "linear search"]
      .find((name) => topic.includes(name));
    return specificSearch
      ? modelFor(chooseEngine(specificSearch))
      : modelsInCategory("Searching");
  }
  if (topic.includes("circular queue")) return modelFor("circular-queue");
  if (topic.includes("linked list")) {
    return topic.includes("doubly linked")
      ? modelFor("doubly-linked-list")
      : modelsInCategory("Data structures").filter((model) =>
        model.id === "linked-list" || model.id === "doubly-linked-list",
      );
  }
  if (topic.includes("breadth-first") || /\bbfs\b/.test(topic)) return modelFor("graph-bfs");
  if (topic.includes("depth-first") || /\bdfs\b/.test(topic)) return modelFor("graph-dfs");
  if (topic.includes("graph")) return modelsInCategory("Graphs");
  if (topic.includes("factorial")) return modelFor("factorial");
  if (topic.includes("fibonacci")) return modelFor("fibonacci");
  if (topic.includes("recursion")) return modelsInCategory("Recursion");
  if (topic.includes("stack") || topic.includes("push") || topic.includes("pop")) {
    return modelFor("stack");
  }
  if (topic.includes("queue") || topic.includes("enqueue") || topic.includes("dequeue")) {
    return modelFor("queue");
  }
  return engine === "unsupported" ? [] : modelFor(engine);
}

function parseValues(input: string, allowSingle = false): number[] {
  const parts = input.split(",").map((part) => part.trim());
  if (
    (allowSingle ? parts.length !== 1 : parts.length < 2) ||
    parts.length > 12 ||
    parts.some((part) => part === "" || !/^-?\d+$/.test(part))
  ) {
    throw new Error(allowSingle
      ? "Enter one whole number from 0 to 12."
      : "Enter between 2 and 12 whole numbers, separated by commas.");
  }
  const values = parts.map(Number);
  if (values.some((value) => !Number.isSafeInteger(value))) {
    throw new Error("Each value must be a safe whole number.");
  }
  return values;
}

interface BinaryNode {
  value: number;
  left: BinaryNode | null;
  right: BinaryNode | null;
}

function layoutTree(root: BinaryNode | null): Pick<TraceFrame, "treeNodes" | "treeEdges"> {
  const orderedNodes: Array<{ node: BinaryNode; depth: number }> = [];
  const collectInOrder = (node: BinaryNode | null, depth: number) => {
    if (!node) return;
    collectInOrder(node.left, depth + 1);
    orderedNodes.push({ node, depth });
    collectInOrder(node.right, depth + 1);
  };
  collectInOrder(root, 0);
  const positions = new Map(
    orderedNodes.map(({ node }, index) => [
      node,
      0.06 + ((index + 0.5) / Math.max(orderedNodes.length, 1)) * 0.88,
    ]),
  );
  const treeNodes: NonNullable<TraceFrame["treeNodes"]> = orderedNodes.map(({ node, depth }) => ({
    value: node.value,
    x: positions.get(node) || 0.5,
    depth,
  }));
  const treeEdges: NonNullable<TraceFrame["treeEdges"]> = [];
  const visitEdges = (node: BinaryNode | null, depth: number) => {
    if (!node) return;
    for (const child of [node.left, node.right]) {
      if (child) {
        treeEdges.push({
          fromX: positions.get(node) || 0.5,
          fromDepth: depth,
          toX: positions.get(child) || 0.5,
          toDepth: depth + 1,
        });
      }
    }
    visitEdges(node.left, depth + 1);
    visitEdges(node.right, depth + 1);
  };
  visitEdges(root, 0);
  return { treeNodes, treeEdges };
}

function parseGraphEdges(input: string, nodes: number[]): Array<[number, number]> {
  const available = new Set(nodes);
  const edges: Array<[number, number]> = [];
  const seen = new Set<string>();
  const parts = input.split(",").map((part) => part.trim()).filter(Boolean);
  if (!parts.length) throw new Error("Add graph edges in the form 1-2, 1-3.");
  for (const part of parts) {
    const match = part.match(/^(-?\d+)\s*-\s*(-?\d+)$/);
    if (!match) throw new Error(`Invalid edge "${part}". Use pairs such as 1-2.`);
    const from = Number(match[1]);
    const to = Number(match[2]);
    if (!available.has(from) || !available.has(to)) {
      throw new Error(`Edge ${from}-${to} refers to a node not listed in the nodes field.`);
    }
    if (from === to) throw new Error("Self-loops are not supported in this graph trace.");
    const key = from < to ? `${from}-${to}` : `${to}-${from}`;
    if (!seen.has(key)) {
      seen.add(key);
      edges.push([from, to]);
    }
  }
  return edges;
}

function graphPosition(index: number, total: number) {
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / Math.max(total, 1);
  return { x: 50 + 36 * Math.cos(angle), y: 50 + 36 * Math.sin(angle) };
}

function createFrames(
  engine: Engine,
  inputValues: number[],
  target: number,
  graphInput: string,
): TraceFrame[] {
  const start = (note: string): TraceFrame => ({
    label: "Start",
    note,
    values: [...inputValues],
    activeIndices: [],
    visualization: "array",
  });
  if (
    engine === "bubble-sort" ||
    engine === "selection-sort" ||
    engine === "insertion-sort" ||
    engine === "merge-sort"
  ) {
    const values = [...inputValues];
    const model = VISUALIZER_MODELS.find((item) => item.id === engine);
    const frames: TraceFrame[] = [start(`${model?.title || "Sort"} begins with the entered values.`)];
    if (engine === "bubble-sort") {
      for (let pass = 0; pass < values.length - 1; pass += 1) {
        let swapped = false;
        for (let index = 0; index < values.length - pass - 1; index += 1) {
          const left = values[index];
          const right = values[index + 1];
          frames.push({
            label: `Compare ${left} and ${right}`,
            note: left <= right
              ? `${left} is already before ${right}; leave the pair in place.`
              : `${left} is greater than ${right}; swap the adjacent values.`,
            values: [...values],
            activeIndices: [index, index + 1],
          });
          if (left > right) {
            values[index] = right;
            values[index + 1] = left;
            swapped = true;
            frames.push({
              label: "Swap adjacent values",
              note: `The array is now ${values.join(", ")}.`,
              values: [...values],
              activeIndices: [index, index + 1],
            });
          }
        }
        if (!swapped) break;
      }
    } else if (engine === "selection-sort") {
      for (let index = 0; index < values.length - 1; index += 1) {
        let minimum = index;
        for (let candidate = index + 1; candidate < values.length; candidate += 1) {
          frames.push({
            label: `Compare ${values[candidate]} with current minimum`,
            note: values[candidate] < values[minimum]
              ? `${values[candidate]} becomes the smallest value in the unsorted range.`
              : `${values[minimum]} remains the smallest value seen in this range.`,
            values: [...values],
            activeIndices: [minimum, candidate],
          });
          if (values[candidate] < values[minimum]) minimum = candidate;
        }
        if (minimum !== index) {
          [values[index], values[minimum]] = [values[minimum], values[index]];
          frames.push({
            label: `Place ${values[index]} at index ${index}`,
            note: `Swap the selected minimum into the next sorted position.`,
            values: [...values],
            activeIndices: [index, minimum],
          });
        }
      }
    } else if (engine === "insertion-sort") {
      for (let index = 1; index < values.length; index += 1) {
        const key = values[index];
        let cursor = index - 1;
        while (cursor >= 0 && values[cursor] > key) {
          frames.push({
            label: `Compare ${values[cursor]} with ${key}`,
            note: `${values[cursor]} is larger, so shift it one place to the right.`,
            values: [...values],
            activeIndices: [cursor, cursor + 1],
          });
          values[cursor + 1] = values[cursor];
          cursor -= 1;
          frames.push({
            label: "Shift value",
            note: `Make room for ${key} in the sorted prefix.`,
            values: [...values],
            activeIndices: [cursor + 1, cursor + 2],
          });
        }
        values[cursor + 1] = key;
        frames.push({
          label: `Insert ${key}`,
          note: `The prefix through index ${index} is now sorted.`,
          values: [...values],
          activeIndices: [cursor + 1],
        });
      }
    } else {
      for (let width = 1; width < values.length; width *= 2) {
        for (let left = 0; left < values.length; left += width * 2) {
          const middle = Math.min(left + width, values.length);
          const right = Math.min(left + width * 2, values.length);
          let leftIndex = left;
          let rightIndex = middle;
          let outputIndex = left;
          while (leftIndex < middle || rightIndex < right) {
            if (leftIndex < middle && rightIndex < right) {
              frames.push({
                label: `Compare ${values[leftIndex]} and ${values[rightIndex]}`,
                note: "Choose the smaller front value from the two sorted ranges.",
                values: [...values],
                activeIndices: [leftIndex, rightIndex],
              });
            }
            const takeLeft =
              rightIndex >= right ||
              (leftIndex < middle && values[leftIndex] <= values[rightIndex]);
            values[outputIndex] = takeLeft ? values[leftIndex++] : values[rightIndex++];
            frames.push({
              label: `Merge value ${values[outputIndex]}`,
              note: `Place the next value into the merged range at index ${outputIndex}.`,
              values: [...values],
              activeIndices: [outputIndex],
            });
            outputIndex += 1;
          }
        }
      }
    }
    frames.push({
      label: "Sorted result",
      note: `The values are in ascending order: ${values.join(", ")}.`,
      values: [...values],
      activeIndices: [],
    });
    return frames;
  }
  if (engine === "binary-search") {
    const frames: TraceFrame[] = [start("Binary search requires ascending, sorted input. The current bounds include every array index.")];
    if (inputValues.some((value, index) => index > 0 && inputValues[index - 1] > value)) {
      return [{
        ...frames[0],
        label: "Sort the input first",
        note: "The entered values are not in ascending order. Binary search is not valid until the input is sorted.",
      }];
    }
    let low = 0;
    let high = inputValues.length - 1;
    let foundIndex = -1;
    while (low <= high) {
      const middle = Math.floor(low + (high - low) / 2);
      const value = inputValues[middle];
      frames.push({
        label: `Inspect index ${middle}`,
        note: `${value} is ${value === target ? "equal to" : value < target ? "less than" : "greater than"} the target ${target}.`,
        values: [...inputValues],
        activeIndices: [middle],
        activeIndex: middle,
      });
      if (value === target) {
        foundIndex = middle;
        break;
      }
      if (value < target) low = middle + 1;
      else high = middle - 1;
    }
    frames.push({
      label: foundIndex >= 0 ? "Target found" : "Target not found",
      note: foundIndex >= 0
        ? `The target ${target} is at index ${foundIndex}.`
        : `The search bounds crossed; ${target} is not in this array.`,
      values: [...inputValues],
      activeIndices: foundIndex >= 0 ? [foundIndex] : [],
      activeIndex: foundIndex >= 0 ? foundIndex : undefined,
    });
    return frames;
  }
  if (engine === "linear-search") {
    const frames: TraceFrame[] = [start("Check each value from left to right until the target is found or the list ends.")];
    const foundIndex = inputValues.indexOf(target);
    for (let index = 0; index < inputValues.length; index += 1) {
      frames.push({
        label: `Inspect index ${index}`,
        note: `${inputValues[index]} ${inputValues[index] === target ? "matches" : "does not match"} target ${target}.`,
        values: [...inputValues],
        activeIndices: [index],
        activeIndex: index,
      });
      if (inputValues[index] === target) break;
    }
    frames.push({
      label: foundIndex >= 0 ? "Target found" : "Target not found",
      note: foundIndex >= 0
        ? `The first matching value is at index ${foundIndex}.`
        : `Every value was checked; ${target} is not in the array.`,
      values: [...inputValues],
      activeIndices: foundIndex >= 0 ? [foundIndex] : [],
      activeIndex: foundIndex >= 0 ? foundIndex : undefined,
    });
    return frames;
  }
  if (engine === "stack" || engine === "queue") {
    const isQueue = engine === "queue";
    const state: number[] = [];
    const frames: TraceFrame[] = [{
      label: "Empty structure",
      note: `Start with an empty ${isQueue ? "queue" : "stack"}.`,
      values: [],
      activeIndices: [],
    }];
    inputValues.forEach((value) => {
      state.push(value);
      frames.push({
        label: `${isQueue ? "Enqueue" : "Push"} ${value}`,
        note: `${value} is added at the ${isQueue ? "rear" : "top"}.`,
        values: [...state],
        activeIndices: [state.length - 1],
      });
    });
    const removed = isQueue ? state.shift() : state.pop();
    frames.push({
      label: `${isQueue ? "Dequeue" : "Pop"} ${removed}`,
      note: `${removed} leaves from the ${isQueue ? "front (FIFO)" : "top (LIFO)"}; ${state.length} value${state.length === 1 ? "" : "s"} remain.`,
      values: [...state],
      activeIndices: [],
    });
    return frames;
  }
  if (engine === "circular-queue") {
    const slots: Array<number | null> = [...inputValues];
    const capacity = slots.length;
    const frames: TraceFrame[] = [{
      label: "Circular queue filled",
      note: `The queue has capacity ${capacity}. Front is at slot 0 and rear is at slot ${capacity - 1}.`,
      values: [...inputValues],
      activeIndices: [],
      visualization: "circular-queue",
      circularSlots: [...slots],
      frontSlot: 0,
      rearSlot: capacity - 1,
    }];
    slots[0] = null;
    const frontSlot = 1 % capacity;
    frames.push({
      label: `Dequeue ${inputValues[0]}`,
      note: `Free slot 0. The front advances to slot ${frontSlot}.`,
      values: slots.filter((value): value is number => value !== null),
      activeIndices: [],
      visualization: "circular-queue",
      circularSlots: [...slots],
      frontSlot,
      rearSlot: capacity - 1,
    });
    const rearSlot = 0;
    slots[rearSlot] = target;
    frames.push({
      label: `Wrap rear and enqueue ${target}`,
      note: `The rear wraps from slot ${capacity - 1} to the freed slot 0; no values need to shift.`,
      values: slots.filter((value): value is number => value !== null),
      activeIndices: [],
      visualization: "circular-queue",
      circularSlots: [...slots],
      frontSlot,
      rearSlot,
    });
    return frames;
  }
  if (engine === "linked-list" || engine === "doubly-linked-list") {
    const visualization = "linked-list" as const;
    const values: number[] = [];
    const frames: TraceFrame[] = [{
      label: "Empty list",
      note: `Start with an empty ${engine === "doubly-linked-list" ? "doubly linked list" : "linked list"}.`,
      values: [],
      activeIndices: [],
      visualization,
    }];
    inputValues.forEach((value, index) => {
      values.push(value);
      frames.push({
        label: `Append node ${value}`,
        note: engine === "doubly-linked-list"
          ? `Connect ${value} after the tail and set both next and previous links.`
          : `Set the previous tail's next pointer to the new node ${value}.`,
        values: [...values],
        activeIndices: [index],
        visualization,
      });
    });
    const foundIndex = inputValues.indexOf(target);
    for (let index = 0; index < inputValues.length; index += 1) {
      frames.push({
        label: `Follow pointer to ${inputValues[index]}`,
        note: inputValues[index] === target
          ? `The node value matches ${target}.`
          : `The node value does not match ${target}; follow its next pointer.`,
        values: [...values],
        activeIndices: [index],
        visualization,
      });
      if (inputValues[index] === target) break;
    }
    frames.push({
      label: foundIndex < 0 ? "End of list" : "Node found",
      note: foundIndex < 0
        ? `${target} is not in the list; traversal ends at null.`
        : `${target} is at node index ${foundIndex}.`,
      values: [...values],
      activeIndices: foundIndex < 0 ? [] : [foundIndex],
      visualization,
    });
    return frames;
  }
  if (engine === "binary-search-tree") {
    if (new Set(inputValues).size !== inputValues.length) {
      throw new Error("Use distinct values to build a binary search tree.");
    }
    let root: BinaryNode | null = null;
    const frames: TraceFrame[] = [{
      label: "Empty binary search tree",
      note: "Insert each value: smaller values go left, larger values go right.",
      values: [],
      activeIndices: [],
      visualization: "tree",
      treeNodes: [],
      treeEdges: [],
    }];
    for (const value of inputValues) {
      if (!root) {
        root = { value, left: null, right: null };
        frames.push({
          label: `Create root ${value}`,
          note: `${value} becomes the root node.`,
          values: [value],
          activeIndices: [],
          visualization: "tree",
          ...layoutTree(root),
        });
        continue;
      }
      let node = root;
      while (true) {
        const direction = value < node.value ? "left" : "right";
        frames.push({
          label: `Compare ${value} with ${node.value}`,
          note: `${value} is ${value < node.value ? "smaller" : "larger"}; follow the ${direction} branch.`,
          values: layoutTree(root).treeNodes?.map((item) => item.value) || [],
          activeIndices: [],
          activeValues: [node.value],
          visualization: "tree",
          ...layoutTree(root),
        });
        if (node[direction]) {
          node = node[direction] as BinaryNode;
          continue;
        }
        node[direction] = { value, left: null, right: null };
        const layout = layoutTree(root);
        frames.push({
          label: `Insert ${value}`,
          note: `${value} is placed as the ${direction} child of ${node.value}.`,
          values: layout.treeNodes?.map((item) => item.value) || [],
          activeIndices: [],
          activeValues: [value],
          visualization: "tree",
          ...layout,
        });
        break;
      }
    }
    let node = root;
    while (node) {
      const layout = layoutTree(root);
      frames.push({
        label: `Search for ${target}`,
        note: target === node.value
          ? `${target} matches this node.`
          : `${target} is ${target < node.value ? "smaller" : "larger"}; move ${target < node.value ? "left" : "right"}.`,
        values: layout.treeNodes?.map((item) => item.value) || [],
        activeIndices: [],
        activeValues: [node.value],
        visualization: "tree",
        ...layout,
      });
      if (target === node.value) break;
      node = target < node.value ? node.left : node.right;
    }
    if (!node) {
      frames.push({
        label: "Value not found",
        note: `${target} is not in the binary search tree.`,
        values: layoutTree(root).treeNodes?.map((item) => item.value) || [],
        activeIndices: [],
        visualization: "tree",
        ...layoutTree(root),
      });
    }
    return frames;
  }
  if (engine === "graph-bfs" || engine === "graph-dfs") {
    if (new Set(inputValues).size !== inputValues.length) {
      throw new Error("Graph node labels must be unique.");
    }
    const edges = parseGraphEdges(graphInput, inputValues);
    const adjacency = new Map(inputValues.map((node) => [node, [] as number[]]));
    edges.forEach(([from, to]) => {
      adjacency.get(from)?.push(to);
      adjacency.get(to)?.push(from);
    });
    adjacency.forEach((neighbors) => neighbors.sort((a, b) => a - b));
    const breadthFirst = engine === "graph-bfs";
    const frontier = [inputValues[0]];
    const visited = new Set<number>();
    const frames: TraceFrame[] = [{
      label: breadthFirst ? "Initialize BFS queue" : "Initialize DFS stack",
      note: `Start at node ${inputValues[0]}. The graph is treated as undirected.`,
      values: [...inputValues],
      activeIndices: [],
      visualization: "graph",
      graphNodes: [...inputValues],
      graphEdges: edges,
      graphVisited: [],
      graphFrontier: [...frontier],
    }];
    while (frontier.length) {
      const node = breadthFirst ? frontier.shift()! : frontier.pop()!;
      if (visited.has(node)) continue;
      visited.add(node);
      frames.push({
        label: `Visit node ${node}`,
        note: breadthFirst
          ? `Remove ${node} from the queue and inspect its neighbors.`
          : `Pop ${node} from the stack and inspect its neighbors.`,
        values: [...inputValues],
        activeIndices: [],
        activeValues: [node],
        visualization: "graph",
        graphNodes: [...inputValues],
        graphEdges: edges,
        graphVisited: [...visited],
        graphFrontier: [...frontier],
      });
      const neighbors = adjacency.get(node) || [];
      const orderedNeighbors = breadthFirst ? neighbors : [...neighbors].reverse();
      for (const neighbor of orderedNeighbors) {
        if (visited.has(neighbor) || frontier.includes(neighbor)) continue;
        frontier.push(neighbor);
        frames.push({
          label: `Add ${neighbor} to the ${breadthFirst ? "queue" : "stack"}`,
          note: `${neighbor} is connected to ${node} and has not been visited.`,
          values: [...inputValues],
          activeIndices: [],
          activeValues: [neighbor],
          visualization: "graph",
          graphNodes: [...inputValues],
          graphEdges: edges,
          graphVisited: [...visited],
          graphFrontier: [...frontier],
        });
      }
    }
    frames.push({
      label: "Traversal complete",
      note: `Visit order: ${[...visited].join(" → ")}.`,
      values: [...inputValues],
      activeIndices: [],
      visualization: "graph",
      graphNodes: [...inputValues],
      graphEdges: edges,
      graphVisited: [...visited],
      graphFrontier: [],
    });
    return frames;
  }
  if (engine === "factorial") {
    const value = inputValues[0];
    const frames: TraceFrame[] = [{
      label: `Call factorial(${value})`,
      note: "Each call waits for factorial(n − 1) before it can return.",
      values: [value],
      activeIndices: [0],
      visualization: "call-stack",
    }];
    const calls: number[] = [];
    for (let current = value; current > 1; current -= 1) {
      calls.push(current);
      frames.push({
        label: `factorial(${current}) calls factorial(${current - 1})`,
        note: `${current} is pushed onto the call stack while the smaller problem runs.`,
        values: [...calls, current - 1],
        activeIndices: [calls.length],
        visualization: "call-stack",
      });
    }
    frames.push({
      label: "Reach the base case",
      note: `factorial(${Math.min(value, 1)}) returns 1.`,
      values: value > 1 ? [...calls, 1] : [value],
      activeIndices: [Math.max(0, calls.length)],
      visualization: "call-stack",
    });
    let result = 1;
    for (let current = 2; current <= value; current += 1) {
      result *= current;
      frames.push({
        label: `Return ${current} × ${result / current} = ${result}`,
        note: `factorial(${current}) returns ${result} to the waiting call.`,
        values: calls.slice(0, Math.max(0, value - current + 1)),
        activeIndices: [],
        visualization: "call-stack",
      });
    }
    frames.push({
      label: `factorial(${value}) = ${result}`,
      note: "Every waiting call has returned and the call stack is empty.",
      values: [],
      activeIndices: [],
      visualization: "call-stack",
    });
    return frames;
  }
  if (engine === "fibonacci") {
    const count = inputValues[0];
    const values = count === 0 ? [0] : [0, 1];
    const frames: TraceFrame[] = [{
      label: "Start Fibonacci sequence",
      note: "F(0) = 0 and F(1) = 1. Each next term is the sum of the previous two.",
      values: values.slice(0, count + 1),
      activeIndices: [],
      visualization: "array",
    }];
    for (let index = 2; index <= count; index += 1) {
      values.push(values[index - 1] + values[index - 2]);
      frames.push({
        label: `Compute F(${index})`,
        note: `F(${index}) = F(${index - 1}) + F(${index - 2}) = ${values[index]}.`,
        values: values.slice(),
        activeIndices: [index - 2, index - 1, index],
      });
    }
    frames.push({
      label: `F(${count}) = ${values[count]}`,
      note: `The sequence through term ${count} is ${values.join(", ")}.`,
      values: values.slice(),
      activeIndices: [count],
      activeIndex: count,
    });
    return frames;
  }
  return [];
}

export default function VisualizerLab({
  initialSubjectCode,
  initialTopicKey,
}: VisualizerLabProps) {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [catalogState, setCatalogState] = useState<LoadState>("loading");
  const [catalogError, setCatalogError] = useState("");
  const [subjectCode, setSubjectCode] = useState(initialSubjectCode || "");
  const [course, setCourse] = useState<CourseDetails | null>(null);
  const [courseState, setCourseState] = useState<LoadState>("loading");
  const [courseError, setCourseError] = useState("");
  const [topicKey, setTopicKey] = useState(initialTopicKey || "");
  const [config, setConfig] = useState<ConfigState>({
    status: "loading",
    data: null,
    error: "",
  });
  const [input, setInput] = useState("5, 1, 4, 2");
  const [targetInput, setTargetInput] = useState("4");
  const [graphInput, setGraphInput] = useState("1-2, 1-3, 2-4, 2-5, 3-6");
  const [engine, setEngine] = useState<Engine>("bubble-sort");
  const engineRef = useRef(engine);
  engineRef.current = engine;
  const [category, setCategory] = useState<(typeof VISUALIZER_CATEGORIES)[number]>("All");
  const [showAllModels, setShowAllModels] = useState(false);
  const [frames, setFrames] = useState<TraceFrame[]>([]);
  const [frameIndex, setFrameIndex] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [inputError, setInputError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchCourses(controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        setCourses(items);
        const selectedCode = initialSubjectCode &&
          items.some((item) => item.subjectCode === initialSubjectCode)
          ? initialSubjectCode
          : items[0]?.subjectCode || "";
        setSubjectCode(selectedCode);
        setCatalogState("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setCatalogError(cause instanceof Error ? cause.message : "Course catalog could not be loaded.");
        setCatalogState("error");
      });
    return () => controller.abort();
  }, [initialSubjectCode]);

  useEffect(() => {
    if (!subjectCode) return;
    const controller = new AbortController();
    setShowAllModels(false);
    setCategory("All");
    setCourseState("loading");
    setCourseError("");
    setCourse(null);
    setTopicKey("");
    fetchCourseDetails(subjectCode, controller.signal)
      .then((details) => {
        if (controller.signal.aborted) return;
        setCourse(details);
        const preferred = details.units.flatMap((unit) =>
          unit.topics.map((topic) => ({
            unit,
            topic,
            value: `${unit.unitIndex}:${topic.topicKey}`,
          })),
        ).find((item) => item.value === initialTopicKey);
        const firstSupportedUnit = details.units.find((unit) =>
          unit.topics.some((topic) => chooseEngine(topic.title) !== "unsupported"),
        );
        const firstUnit = firstSupportedUnit || details.units[0];
        const firstTopic = firstUnit?.topics.find(
          (topic) => chooseEngine(topic.title) !== "unsupported",
        ) || firstUnit?.topics[0];
        const selectedUnit = preferred?.unit || firstUnit;
        const selectedTopic = preferred?.topic || firstTopic;
        setTopicKey(selectedTopic && selectedUnit
          ? `${selectedUnit.unitIndex}:${selectedTopic.topicKey}`
          : "");
        const nextEngine = selectedTopic ? chooseEngine(selectedTopic.title) : "bubble-sort";
        setEngine(nextEngine);
        const model = VISUALIZER_MODELS.find((item) => item.id === nextEngine);
        if (model) setInput(model.defaultInput);
        setCourseState("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setCourseError(cause instanceof Error ? cause.message : "Course syllabus could not be loaded.");
        setCourseState("error");
      });
    return () => controller.abort();
  }, [initialTopicKey, subjectCode]);

  const topicOptions = useMemo(
    () =>
      course?.units.flatMap((unit) =>
        unit.topics.map((topic) => ({
          value: `${unit.unitIndex}:${topic.topicKey}`,
          label: `${unit.title} · ${topic.title}`,
          topic,
        })),
      ) || [],
    [course],
  );
  const selectedTopic = topicOptions.find((item) => item.value === topicKey) || null;
  const selectedTopicEngine = selectedTopic
    ? chooseEngine(selectedTopic.topic.title)
    : "unsupported";
  const topicModels = selectedTopic
    ? getTopicModels(selectedTopic.topic.title, selectedTopicEngine)
    : [];
  const topicModelIds = new Set<Engine>(topicModels.map((model) => model.id));
  const topicConfigApplicable = selectedTopicEngine === engine;
  const activeModel = VISUALIZER_MODELS.find((item) => item.id === engine) || null;
  const visibleModels = VISUALIZER_MODELS.filter(
    (item) =>
      (showAllModels || selectedTopicEngine === "unsupported" || topicModelIds.has(item.id)) &&
      (category === "All" || item.category === category),
  );
  const interactiveTopicCount = topicOptions.filter(
    (item) => chooseEngine(item.topic.title) !== "unsupported",
  ).length;

  useEffect(() => {
    if (!selectedTopic || !subjectCode) return;
    const controller = new AbortController();
    setConfig({ status: "loading", data: null, error: "" });
    fetchVisualizerConfig(subjectCode, selectedTopic.topic.topicKey, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setConfig({ status: "ready", data, error: "" });
        if (chooseEngine(selectedTopic.topic.title) === engineRef.current) {
          const defaultArray = data.defaultValues.array;
          const defaultInput = Array.isArray(defaultArray) &&
            defaultArray.every((value) => typeof value === "number")
            ? defaultArray.join(", ")
            : data.exampleInputs[0];
          if (defaultInput) setInput(defaultInput);
          const configuredSpeed = data.defaultValues.speed;
          if (typeof configuredSpeed === "number" && data.speedPresets.includes(configuredSpeed)) {
            setSpeed(configuredSpeed);
          } else if (data.speedPresets.length > 0) {
            setSpeed(data.speedPresets.includes(1) ? 1 : data.speedPresets[0]);
          }
        }
        setFrames([]);
        setFrameIndex(0);
        setIsPlaying(false);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setConfig({
          status: "error",
          data: null,
          error: cause instanceof Error ? cause.message : "Visualizer configuration could not be loaded.",
        });
        setFrames([]);
        setFrameIndex(0);
      });
    return () => controller.abort();
  }, [selectedTopic, subjectCode]);

  const speedPresets = config.data?.speedPresets.length
    ? config.data.speedPresets
    : [0.5, 1, 1.5, 2];

  useEffect(() => {
    if (!isPlaying || frames.length < 2) return;
    const timer = window.setInterval(() => {
      setFrameIndex((current) => {
        if (current >= frames.length - 1) {
          setIsPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 1400 / speed);
    return () => window.clearInterval(timer);
  }, [frames.length, isPlaying, speed]);

  const currentFrame = frames[frameIndex] || null;
  const graphNodes = currentFrame?.graphNodes || [];
  const graphPositions = new Map(
    graphNodes.map((node, index) => [node, graphPosition(index, graphNodes.length)]),
  );
  const treeHeight = Math.max(
    140,
    ((Math.max(-1, ...(currentFrame?.treeNodes || []).map((node) => node.depth)) + 1) * 78) + 32,
  );

  const selectedCourse = courses.find((item) => item.subjectCode === subjectCode);

  const runVisualizer = () => {
    setInputError("");
    setIsPlaying(false);
    try {
      const scalarModel = engine === "factorial" || engine === "fibonacci";
      const values = parseValues(input, scalarModel);
      if (scalarModel && (values[0] < 0 || values[0] > 12)) {
        throw new Error("Choose a value from 0 to 12 so the trace stays readable.");
      }
      const targetRequired = [
        "binary-search",
        "linear-search",
        "circular-queue",
        "linked-list",
        "doubly-linked-list",
        "binary-search-tree",
      ].includes(engine);
      if (
        targetRequired &&
        (!/^-?\d+$/.test(targetInput.trim()) || !Number.isSafeInteger(Number(targetInput)))
      ) {
        throw new Error("Enter a safe whole number for the target or new value.");
      }
      if (engine === "unsupported") {
        throw new Error("Choose a visualizer model from the catalog to create a trace.");
      }
      const nextFrames = createFrames(engine, values, Number(targetInput), graphInput);
      if (!nextFrames.length) throw new Error("No trace steps could be created for this input.");
      setFrames(nextFrames);
      setFrameIndex(0);
    } catch (cause) {
      setInputError(cause instanceof Error ? cause.message : "Input could not be traced.");
      setFrames([]);
      setFrameIndex(0);
    }
  };

  const applyExample = (example: string) => {
    setInput(example);
    setFrames([]);
    setFrameIndex(0);
    setInputError("");
  };

  const setTopic = (value: string) => {
    setTopicKey(value);
    const topic = topicOptions.find((item) => item.value === value);
    const nextEngine = topic ? chooseEngine(topic.topic.title) : "unsupported";
    setEngine(nextEngine);
    setShowAllModels(false);
    setCategory("All");
    const model = VISUALIZER_MODELS.find((item) => item.id === nextEngine);
    if (model) setInput(model.defaultInput);
    setTargetInput("4");
    setGraphInput("1-2, 1-3, 2-4, 2-5, 3-6");
    setFrames([]);
    setFrameIndex(0);
    setIsPlaying(false);
    setInputError("");
  };

  const handleSequenceKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.closest("input, textarea, button, [role='slider'], [role='combobox']")) {
      return;
    }
    const length = frames.length;
    if (event.key === "ArrowRight" && frameIndex < length - 1) {
      event.preventDefault();
      setFrameIndex((index) => index + 1);
      setIsPlaying(false);
    } else if (event.key === "ArrowLeft" && frameIndex > 0) {
      event.preventDefault();
      setFrameIndex((index) => index - 1);
      setIsPlaying(false);
    }
  };

  const scalarModel = engine === "factorial" || engine === "fibonacci";
  const graphModel = engine === "graph-bfs" || engine === "graph-dfs";
  const targetRequired = [
    "binary-search",
    "linear-search",
    "circular-queue",
    "linked-list",
    "doubly-linked-list",
    "binary-search-tree",
  ].includes(engine);
  const targetLabel = engine === "circular-queue" ? "Value to enqueue" : "Target";
  const inputLabel = scalarModel ? "n" : graphModel ? "Node labels" : "Values";
  const inputHelper = scalarModel
    ? "Choose an integer from 0 to 12"
    : graphModel
      ? "2–12 unique integer node labels"
      : "2–12 comma-separated integers";
  const topicVisualizerDisabled =
    topicConfigApplicable && config.data?.isEnabled === false;

  return (
    <Box className="visualizer-lab">
      <Box className="dashboard-heading">
        <Box>
          <Typography className="eyebrow">INTERACTIVE ALGORITHM LAB</Typography>
          <Typography component="h1" variant="h1" className="page-title">
            Visualizer Lab
          </Typography>
          <Typography color="text.secondary" className="page-intro">
            Pick a visualizer, edit its input, then play, pause, or step through an animated trace.
          </Typography>
        </Box>
        <Chip
          label={`${VISUALIZER_MODELS.length} interactive models · ${interactiveTopicCount} syllabus topics`}
          color="primary"
          variant="outlined"
        />
      </Box>

      {catalogState === "loading" && (
        <Box className="loading-state" role="status"><CircularProgress size={24} /><Typography>Loading courses…</Typography></Box>
      )}
      {catalogState === "error" && <Alert severity="error">{catalogError}</Alert>}
      {courseError && <Alert severity="error">{courseError}</Alert>}
      {config.status === "error" && (
        <Alert severity="warning">
          {config.error} Built-in traces remain available for supported topics.
        </Alert>
      )}

      {catalogState === "ready" && (
        <Paper className="visualizer-picker" elevation={0}>
          <FormControl size="small" fullWidth>
            <InputLabel id="viz-course-label">Course</InputLabel>
            <Select
              labelId="viz-course-label"
              label="Course"
              value={subjectCode}
              onChange={(event) => setSubjectCode(event.target.value)}
            >
              {courses.map((item) => (
                <MenuItem key={item.subjectCode} value={item.subjectCode}>
                  {item.subjectCode} · {item.displayName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" fullWidth disabled={courseState !== "ready" || topicOptions.length === 0}>
            <InputLabel id="viz-topic-label">Topic</InputLabel>
            <Select
              labelId="viz-topic-label"
              label="Topic"
              value={topicKey}
              onChange={(event) => setTopic(event.target.value)}
            >
              {topicOptions.map((item) => (
                <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Paper>
      )}

      {courseState === "loading" && subjectCode && (
        <Box className="loading-state" role="status"><CircularProgress size={24} /><Typography>Loading syllabus…</Typography></Box>
      )}

      {selectedTopic && course && (
        <Paper className="visualizer-topic-heading" elevation={0}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
            <Box>
              <Typography className="eyebrow">
                {selectedCourse?.subjectCode} · {course.units.find((unit) => unit.unitIndex === Number(topicKey.split(":")[0]))?.title}
              </Typography>
              <Typography variant="h2">
                {(topicConfigApplicable && config.data?.title) || selectedTopic.topic.title}
              </Typography>
              <Typography color="text.secondary">
                {(topicConfigApplicable && config.data?.description) || selectedTopic.topic.title}
              </Typography>
            </Box>
            {topicConfigApplicable && config.data?.configured && (
              <Chip label="Admin configured" color="success" variant="outlined" />
            )}
          </Stack>
          {topicConfigApplicable && config.data?.instructions && (
            <Alert severity="info" sx={{ mt: 2 }}>{config.data.instructions}</Alert>
          )}
          {topicConfigApplicable && config.data?.isVisible === false && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              This visualizer is hidden from the normal topic tabs. You opened it directly from the lab.
            </Alert>
          )}
          {selectedTopicEngine !== "unsupported" && !topicModelIds.has(engine) && (
            <Alert severity="info" sx={{ mt: 2 }}>
              This model is not mapped to the selected syllabus topic. Choose “Show topic match” to return to its recommended visualizer.
            </Alert>
          )}
          {selectedTopicEngine === "unsupported" && (
            <Alert severity="info" sx={{ mt: 2 }}>
              No built-in visualizer is mapped directly to this topic. Browse the library below to explore available models.
            </Alert>
          )}
        </Paper>
      )}

      <Paper className="visualizer-catalog" elevation={0}>
        <Box className="visualizer-catalog-heading">
          <Box>
            <Typography className="eyebrow">VISUALIZER LIBRARY</Typography>
            <Typography variant="h2">
              {selectedTopic && selectedTopicEngine !== "unsupported" && !showAllModels
                ? `For ${selectedTopic.topic.title}`
                : "Choose a model"}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Typography variant="body2" color="text.secondary">
              Safe, step-by-step simulations — no source code is executed.
            </Typography>
            {selectedTopic && selectedTopicEngine !== "unsupported" && (
              <Button
                size="small"
                onClick={() => {
                  if (showAllModels) {
                    setTopic(topicKey);
                  } else {
                    setShowAllModels(true);
                    setCategory("All");
                  }
                }}
              >
                {showAllModels ? "Show topic match" : "Browse all"}
              </Button>
            )}
          </Stack>
        </Box>
        {(showAllModels || selectedTopicEngine === "unsupported") && (
          <Stack direction="row" spacing={1} className="visualizer-category-filters">
          {VISUALIZER_CATEGORIES.map((item) => (
            <Chip
              key={item}
              label={item}
              clickable
              color={category === item ? "primary" : "default"}
              variant={category === item ? "filled" : "outlined"}
              onClick={() => setCategory(item)}
            />
          ))}
          </Stack>
        )}
        <Box className="visualizer-model-grid">
          {visibleModels.map((model) => (
            <Card
              className={`visualizer-model-card ${engine === model.id ? "is-selected" : ""}`}
              key={model.id}
              elevation={0}
            >
              <CardActionArea
                aria-pressed={engine === model.id}
                onClick={() => {
                  const matchingTopic = topicOptions.find(
                    (item) => chooseEngine(item.topic.title) === model.id,
                  );
                  if (matchingTopic) {
                    setTopic(matchingTopic.value);
                  } else {
                    setEngine(model.id);
                    setShowAllModels(!topicModelIds.has(model.id));
                    setCategory("All");
                    setInput(model.defaultInput);
                    setGraphInput("1-2, 1-3, 2-4, 2-5, 3-6");
                    setTargetInput("4");
                    setFrames([]);
                    setFrameIndex(0);
                    setIsPlaying(false);
                    setInputError("");
                  }
                }}
              >
                <Chip size="small" label={model.category} variant="outlined" />
                <Typography variant="h3">{model.title}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {model.description}
                </Typography>
              </CardActionArea>
            </Card>
          ))}
        </Box>
        {!visibleModels.length && (
          <Alert severity="info">
            No model in this category matches the selected topic. Choose “All” or browse all visualizers.
          </Alert>
        )}
      </Paper>

      <Paper className="interactive-lab-panel" elevation={0} tabIndex={0} onKeyDown={handleSequenceKeyDown}>
              <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { md: "flex-start" } }}>
                <Box>
                  <Typography className="eyebrow">SAFE DOMAIN SIMULATION</Typography>
                  <Typography variant="h2">{activeModel?.title || "Interactive trace"}</Typography>
                  <Typography color="text.secondary">
                    {activeModel?.description || "Choose a model to create an interactive trace."}
                  </Typography>
                </Box>
                {topicVisualizerDisabled && <Chip label="Disabled by administrator" color="warning" />}
              </Stack>
              {engine === "unsupported" ? (
                <Alert severity="info">
                  There is no interactive model for this topic yet. Choose a topic with an available model from the topic list.
                </Alert>
              ) : (
                <>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} className="visualizer-inputs">
                    <TextField
                      label={inputLabel}
                      value={input}
                      onChange={(event) => {
                        setInput(event.target.value);
                        setFrames([]);
                        setFrameIndex(0);
                      }}
                      helperText={inputHelper}
                      fullWidth
                    />
                    {targetRequired && (
                      <TextField
                        label={targetLabel}
                        type="number"
                        value={targetInput}
                        onChange={(event) => setTargetInput(event.target.value)}
                        sx={{ minWidth: { sm: 150 } }}
                      />
                    )}
                    {graphModel && (
                      <TextField
                        label="Undirected edges"
                        value={graphInput}
                        onChange={(event) => setGraphInput(event.target.value)}
                        helperText="Comma-separated pairs, for example 1-2, 1-3"
                        fullWidth
                      />
                    )}
                    <Button
                      variant="contained"
                      onClick={runVisualizer}
                      disabled={topicVisualizerDisabled || (topicConfigApplicable && config.status === "loading")}
                      sx={{ minWidth: 140 }}
                    >
                      Run visualization
                    </Button>
                  </Stack>
                  {topicConfigApplicable && !!config.data?.exampleInputs.length && (
                    <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", alignItems: "center" }}>
                      <Typography variant="caption" color="text.secondary">Examples:</Typography>
                      {config.data.exampleInputs.map((example, index) => (
                        <Chip
                          key={`${index}-${example}`}
                          label={example}
                          size="small"
                          variant="outlined"
                          onClick={() => applyExample(example)}
                        />
                      ))}
                    </Stack>
                  )}
                  {inputError && <Alert severity="error">{inputError}</Alert>}
                  {frames.length > 0 && currentFrame && (
                    <Box className="trace-view">
                      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
                        <Box>
                          <Typography className="eyebrow">TRACE STEP {frameIndex + 1} / {frames.length}</Typography>
                          <Typography variant="h3">{currentFrame.label}</Typography>
                        </Box>
                        <Stack direction="row" spacing={1} className="trace-controls">
                          <Button
                            size="small"
                            startIcon={<SkipPreviousRounded />}
                            disabled={frameIndex === 0}
                            onClick={() => setFrameIndex((index) => Math.max(0, index - 1))}
                          >
                            Back
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={isPlaying ? <PauseRounded /> : <PlayArrowRounded />}
                            onClick={() => {
                              if (frameIndex >= frames.length - 1) setFrameIndex(0);
                              setIsPlaying((playing) => !playing);
                            }}
                          >
                            {isPlaying ? "Pause" : "Play"}
                          </Button>
                          <Button
                            size="small"
                            endIcon={<SkipNextRounded />}
                            disabled={frameIndex >= frames.length - 1}
                            onClick={() => setFrameIndex((index) => Math.min(frames.length - 1, index + 1))}
                          >
                            Next
                          </Button>
                          <Button
                            size="small"
                            startIcon={<RestartAltRounded />}
                            onClick={() => {
                              setIsPlaying(false);
                              setFrameIndex(0);
                            }}
                          >
                            Reset
                          </Button>
                          <FormControl size="small" sx={{ minWidth: 130 }}>
                            <InputLabel id="trace-speed-label">Speed</InputLabel>
                            <Select
                              labelId="trace-speed-label"
                              label="Speed"
                              value={speed}
                              onChange={(event) => setSpeed(Number(event.target.value))}
                            >
                              {speedPresets.map((preset) => (
                                <MenuItem key={preset} value={preset}>{preset}×</MenuItem>
                              ))}
                            </Select>
                          </FormControl>
                        </Stack>
                      </Stack>
                      {currentFrame.visualization === "linked-list" && (
                        <Box className="trace-linked-list" aria-label={`List values: ${currentFrame.values.join(", ") || "empty"}`}>
                          {currentFrame.values.length === 0 && <Typography color="text.secondary">Head → null</Typography>}
                          {currentFrame.values.map((value, index) => (
                            <Box className="trace-linked-list-item" key={`${frameIndex}-${index}`}>
                              <Box className={`trace-link-node ${currentFrame.activeIndices.includes(index) ? "is-active" : ""}`}>
                                <small>{index === 0 ? "HEAD" : `NODE ${index}`}</small>
                                <strong>{value}</strong>
                              </Box>
                              {index < currentFrame.values.length - 1 && (
                                <Typography className="trace-link-arrow">
                                  {engine === "doubly-linked-list" ? "⇄" : "→"}
                                </Typography>
                              )}
                            </Box>
                          ))}
                          {currentFrame.values.length > 0 && <Typography className="trace-null">→ null</Typography>}
                        </Box>
                      )}
                      {currentFrame.visualization === "tree" && (
                        <Box className="trace-tree-scroll">
                          <Box
                            className="trace-tree"
                            aria-label={`Binary search tree nodes: ${currentFrame.treeNodes?.map((node) => node.value).join(", ") || "empty"}`}
                            style={{
                              height: treeHeight,
                              minWidth: `${(currentFrame.treeNodes?.length || 0) * 52}px`,
                            }}
                          >
                            <svg viewBox={`0 0 1000 ${treeHeight}`} preserveAspectRatio="none" aria-hidden="true">
                              {(currentFrame.treeEdges || []).map((edge, index) => (
                                <line
                                  key={`${frameIndex}-edge-${index}`}
                                  x1={edge.fromX * 1000}
                                  y1={edge.fromDepth * 78 + 38}
                                  x2={edge.toX * 1000}
                                  y2={edge.toDepth * 78 + 10}
                                />
                              ))}
                            </svg>
                            {(currentFrame.treeNodes || []).map((node) => (
                              <Box
                                className={`trace-tree-node ${currentFrame.activeValues?.includes(node.value) ? "is-active" : ""}`}
                                key={`${frameIndex}-node-${node.value}`}
                                style={{ left: `${node.x * 100}%`, top: node.depth * 78 }}
                              >
                                {node.value}
                              </Box>
                            ))}
                          </Box>
                        </Box>
                      )}
                      {currentFrame.visualization === "graph" && (
                        <Box className="trace-graph" aria-label="Graph traversal state">
                          <svg viewBox="0 0 100 100" aria-hidden="true">
                            {(currentFrame.graphEdges || []).map(([from, to], index) => {
                              const fromPosition = graphPositions.get(from);
                              const toPosition = graphPositions.get(to);
                              if (!fromPosition || !toPosition) return null;
                              return (
                                <line
                                  key={`${frameIndex}-edge-${index}`}
                                  x1={fromPosition.x}
                                  y1={fromPosition.y}
                                  x2={toPosition.x}
                                  y2={toPosition.y}
                                />
                              );
                            })}
                          </svg>
                          {graphNodes.map((node, index) => {
                            const position = graphPositions.get(node) || graphPosition(index, graphNodes.length);
                            const visited = currentFrame.graphVisited?.includes(node);
                            const frontier = currentFrame.graphFrontier?.includes(node);
                            const active = currentFrame.activeValues?.includes(node);
                            return (
                              <Box
                                className={`trace-graph-node ${visited ? "is-visited" : ""} ${frontier ? "is-frontier" : ""} ${active ? "is-active" : ""}`}
                                key={`${frameIndex}-graph-${node}`}
                                style={{ left: `${position.x}%`, top: `${position.y}%` }}
                              >
                                {node}
                              </Box>
                            );
                          })}
                          <Stack direction="row" spacing={1} className="trace-graph-legend">
                            <Chip size="small" label={`Visited ${currentFrame.graphVisited?.length || 0}`} color="success" variant="outlined" />
                            <Chip size="small" label={`${engine === "graph-bfs" ? "Queue" : "Stack"}: ${currentFrame.graphFrontier?.join(", ") || "empty"}`} variant="outlined" />
                          </Stack>
                        </Box>
                      )}
                      {currentFrame.visualization === "circular-queue" && (
                        <Box className="trace-circular-queue" aria-label="Circular queue slots">
                          {(currentFrame.circularSlots || []).map((value, index) => (
                            <Box className="trace-circular-slot" key={`${frameIndex}-slot-${index}`}>
                              <small>slot {index}</small>
                              <strong>{value ?? "—"}</strong>
                              <span>
                                {currentFrame.frontSlot === index ? "FRONT" : ""}
                                {currentFrame.frontSlot === index && currentFrame.rearSlot === index ? " · " : ""}
                                {currentFrame.rearSlot === index ? "REAR" : ""}
                              </span>
                            </Box>
                          ))}
                        </Box>
                      )}
                      {currentFrame.visualization === "call-stack" && (
                        <Box className="trace-call-stack" aria-label={`Call stack: ${currentFrame.values.join(", ") || "empty"}`}>
                          {currentFrame.values.length === 0 && <Typography color="text.secondary">Call stack is empty.</Typography>}
                          {[...currentFrame.values].reverse().map((value, index) => (
                            <Box className={`trace-stack-frame ${index === 0 ? "is-active" : ""}`} key={`${frameIndex}-call-${index}`}>
                              <small>{index === 0 ? "CURRENT CALL" : "WAITING CALL"}</small>
                              <strong>{engine === "factorial" ? `factorial(${value})` : `F(${value})`}</strong>
                            </Box>
                          ))}
                        </Box>
                      )}
                      {(!currentFrame.visualization || currentFrame.visualization === "array" ||
                        currentFrame.visualization === "circular-queue") && (
                        currentFrame.visualization === "circular-queue" ? null : (
                          <Box className="trace-array" aria-label={`Current state: ${currentFrame.values.join(", ")}`}>
                            {currentFrame.values.map((value, index) => {
                              const maxMagnitude = Math.max(1, ...currentFrame.values.map(Math.abs));
                              return (
                                <Box
                                  key={`${frameIndex}-${index}`}
                                  className={`trace-cell ${currentFrame.activeIndices.includes(index) ? "is-active" : ""} ${currentFrame.activeIndex === index ? "is-found" : ""}`}
                                  style={{ animationDelay: `${index * 45}ms` }}
                                >
                                  <Box className="trace-bar" style={{ height: `${24 + (Math.abs(value) / maxMagnitude) * 92}px` }} />
                                  <small>[{index}]</small>
                                  <strong>{value}</strong>
                                </Box>
                              );
                            })}
                            {currentFrame.values.length === 0 && (
                              <Typography color="text.secondary">Empty</Typography>
                            )}
                          </Box>
                        )
                      )}
                      <Typography color="text.secondary">{currentFrame.note}</Typography>
                      <Box className="trace-scrubber">
                        <Slider
                          aria-label="Trace step"
                          min={0}
                          max={Math.max(0, frames.length - 1)}
                          step={1}
                          value={frameIndex}
                          onChange={(_event, value) => setFrameIndex(value as number)}
                        />
                        <Typography variant="caption">{currentFrame.label}</Typography>
                      </Box>
                    </Box>
                  )}
                </>
              )}
      </Paper>
    </Box>
  );
}
