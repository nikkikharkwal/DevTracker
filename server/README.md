# DevTracker

DevTracker is a sprint-planning and issue-tracking workspace. It uses a Cloudflare Worker, D1, native Sites authentication, and a dependency-free browser UI.

## Demo walkthrough

1. Open the Sprint board and move an issue to In review. Open a card to edit its estimate, priority, or assignee.
2. Open Sprints and plan a sprint with dates and a goal. Move a backlog issue into it using the issue editor.
3. Open Team & access and preview Developer or Viewer permissions. Developer preview can write to workspace issues. Viewer preview is read-only.
4. Return to Admin, complete the active sprint, and confirm unfinished work appears in Backlog. Check Reports for completed points and team workload and Activity log for the changes.

## Build

Run `npm run build` with Node.js. The build emits a single Worker module in `dist/server/index.js`. Apply `drizzle/0000_workspace.sql` to a D1 database bound as `DB` before running the Worker.

The hosted site starts owner-private. The first authenticated account initializes the workspace. Members require site-level access and an application role assigned by an Admin. The platform must provide authenticated identity headers at the trusted proxy boundary. The role preview can only reduce an Admin's effective permissions.

Each write requires the latest workspace revision. A conditional update commits the new workspace state and its activity record together, rejecting concurrent changes with HTTP 409. The single-document schema is designed for a small workspace and the log retains the latest 250 entries.
