export type Difficulty = "easy" | "medium" | "hard";

export interface MockTicket {
  slug: string;
  difficulty: Difficulty;
  type: string;
  surface: string;
  title: string;
  excerpt: string;
  files: { name: string; locked: boolean }[];
  completed: boolean;
  createdAt: string;
}

export const MOCK_TICKETS: MockTicket[] = [
  {
    slug: "TICK-101",
    difficulty: "easy",
    type: "bug",
    surface: "frontend",
    title: "Fix broken submit button on the settings page",
    excerpt:
      "The submit button on /settings is disabled even when all required fields are filled. Trace the disabled logic in SettingsForm and fix the condition.",
    files: [
      { name: "SettingsForm.jsx", locked: false },
      { name: "useFormValidation.js", locked: true },
    ],
    completed: false,
    createdAt: "2025-05-20T10:00:00Z",
  },
  {
    slug: "TICK-102",
    difficulty: "easy",
    type: "bug",
    surface: "frontend",
    title: "Resolve typo in dashboard header copy",
    excerpt:
      'The dashboard header reads "Wellcome back" instead of "Welcome back". Find the string in the component and correct it.',
    files: [{ name: "DashboardHeader.jsx", locked: false }],
    completed: true,
    createdAt: "2025-05-18T08:30:00Z",
  },
  {
    slug: "TICK-103",
    difficulty: "medium",
    type: "bug",
    surface: "frontend",
    title: "Dropdown closes immediately after opening on mobile",
    excerpt:
      "On touch devices, the navigation dropdown closes as soon as it opens due to a blur event firing on the trigger. Fix the event handling to keep it open.",
    files: [
      { name: "NavDropdown.jsx", locked: false },
      { name: "useClickOutside.js", locked: true },
    ],
    completed: false,
    createdAt: "2025-05-15T14:00:00Z",
  },
  {
    slug: "TICK-104",
    difficulty: "medium",
    type: "refactor",
    surface: "frontend",
    title: "Extract settings form into a reusable hook",
    excerpt:
      "The settings form logic is duplicated across AccountSettings and ProfileSettings. Extract the shared validation and submission logic into a useSettingsForm hook.",
    files: [
      { name: "AccountSettings.jsx", locked: false },
      { name: "ProfileSettings.jsx", locked: false },
      { name: "hooks/useSettingsForm.js", locked: false },
    ],
    completed: false,
    createdAt: "2025-05-12T09:00:00Z",
  },
  {
    slug: "TICK-105",
    difficulty: "hard",
    type: "refactor",
    surface: "frontend",
    title: "Migrate class component to functional with hooks",
    excerpt:
      "DataTable is a class component using componentDidMount and componentDidUpdate. Rewrite it as a functional component using useEffect and useMemo without changing its external API.",
    files: [
      { name: "DataTable.jsx", locked: false },
      { name: "DataTable.test.js", locked: true },
    ],
    completed: false,
    createdAt: "2025-05-10T11:00:00Z",
  },
  {
    slug: "TICK-106",
    difficulty: "easy",
    type: "feature",
    surface: "frontend",
    title: "Add empty state to the notifications list",
    excerpt:
      "When there are no notifications, the list renders blank. Add an empty state illustration and message to NotificationsList.",
    files: [{ name: "NotificationsList.jsx", locked: false }],
    completed: false,
    createdAt: "2025-05-08T16:00:00Z",
  },
];

const SORT_DIFFICULTY: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

export function filterAndSort(
  tickets: MockTicket[],
  opts: { hideCompleted: boolean; sort: string }
): MockTicket[] {
  let result = [...tickets];

  if (opts.hideCompleted) {
    result = result.filter((t) => !t.completed);
  }

  switch (opts.sort) {
    case "easiest":
      result.sort(
        (a, b) =>
          SORT_DIFFICULTY[a.difficulty] - SORT_DIFFICULTY[b.difficulty] ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      break;
    case "hardest":
      result.sort(
        (a, b) =>
          SORT_DIFFICULTY[b.difficulty] - SORT_DIFFICULTY[a.difficulty] ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      break;
    case "newest":
    default:
      result.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }

  return result;
}
