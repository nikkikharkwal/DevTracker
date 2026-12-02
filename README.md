# DevTracker

DevTracker is a sprint planning and issue tracking application for engineering teams. It connects the backlog, sprint board, workload reports, and activity history so a team can follow an issue from planning through completion.

**[Open the live demo](https://nikkikharkwal.github.io/DevTracker/)** · **[Browse the source](https://github.com/nikkikharkwal/DevTracker)**

<img width="1470" height="956" alt="Screenshot 2026-12-02 at 11 17 58 AM (2)" src="https://github.com/user-attachments/assets/5b44b0db-61b5-4f1c-a288-fb5f72c39161" />

The demo opens without sign-in and includes a sample sprint. Changes persist when you refresh the same browser tab. The repository also includes a server-backed implementation with authenticated workspace access, persistent storage, and server-enforced permissions.

## Try the demo

1. Open **Sprint board** and select an issue. Change its assignee or estimate, then move it to **In review**.
2. Open **Reports** to see how the change affects the sprint’s point distribution and each team member’s remaining workload.
3. Open **Team & access** and preview the **Viewer** role. You can inspect issues and reports with read-only access. Switch back to **Admin** to continue.
4. Open **Sprints** and complete the active sprint. Unfinished issues return to the backlog, while completed issues stay in the sprint history. Open **Activity log** to see the change.

## Features

| Area | Capabilities |
| --- | --- |
| Sprint planning | Set a sprint goal and date range, assign backlog issues to planned sprints, and manage the active sprint. |
| Issue tracking | Record a title, description, type, priority, assignee, and story-point estimate. Search by title or issue ID and filter by priority or assignee. |
| Sprint board | Move issues through **To do**, **In progress**, **In review**, and **Done** using drag and drop or the issue editor. |
| Delivery reports | Review completed points per sprint, point distribution by status, and remaining workload by assignee. Export issue data as CSV. |
| Team management | Assign workspace roles and preview the permissions available to Developers and Viewers. |
| Activity history | Review recent issue, sprint, and membership changes with the actor and timestamp. The server keeps the latest 250 entries. |

## Roles and permissions

| Capability | Admin | Developer | Viewer |
| --- | :---: | :---: | :---: |
| View the board, backlog, reports, and activity history | ✓ | ✓ | ✓ |
| Export issue data | ✓ | ✓ | ✓ |
| Create, edit, assign, and move issues in open sprints or the backlog | ✓ | ✓ | — |
| Plan, start, and complete sprints | ✓ | — | — |
| Add workspace members and change their roles | ✓ | — | — |
| Preview Developer and Viewer permissions | ✓ | — | — |

The public demo simulates these roles in the browser. In the server-backed application, the API identifies the signed-in member and checks their role before accepting a change.

## How sprint progress is calculated

DevTracker measures sprint progress using **completed story points**. For example, if a sprint contains 20 estimated points and issues worth 8 points are marked **Done**, the board shows **40% complete**. The dashboard displays completed issue count separately, so a one-point task and a five-point feature contribute equally to the count but differently to the progress measure.

Only one sprint can be active at a time. Completing it returns unfinished issues to the backlog and locks completed issues in that sprint. The velocity report uses the points attached to those completed issues.

## Architecture

| | Public demo | Server-backed workspace |
| --- | --- | --- |
| Application location | `docs/` | `server/` |
| Runtime | Static HTML, CSS, and JavaScript on GitHub Pages | JavaScript API and web assets served by a Cloudflare Worker |
| Storage | Browser `sessionStorage` | Cloudflare D1 |
| Identity and access | Sample members and role previews | Trusted hosting identity and server-side membership checks |
| Purpose | Explore the workflow in an isolated browser session | Maintain a shared workspace across users and sessions |

### Concurrent edits

The server returns a revision number with the workspace. Each write includes the revision the editor last saw. If another member has already saved a change, the API rejects the stale write with `409 Conflict`, and the client reloads the latest state. This prevents an older board view from silently overwriting a teammate’s work.

The workspace update and its activity entry are saved together. The D1 implementation uses a single versioned workspace record, a design intended for a small team.

## Run the demo locally

With Git and Python 3 installed:

```bash
git clone https://github.com/nikkikharkwal/DevTracker.git
cd DevTracker
python3 -m http.server 8000 --directory docs
```

Open [http://localhost:8000](http://localhost:8000). The demo runs without an API key, database, or package installation.

## Build the server version

From the repository root, run:

```bash
cd server
npm run build
```

The build produces `dist/server/index.js`. Running the shared workspace also requires a D1 database bound as `DB`, the workspace database migration, and a trusted authentication layer that supplies the signed-in user’s identity. See the [server setup notes](server/README.md) for the deployment assumptions.

## Repository layout

```text
docs/
  index.html       Public demo entry point
  app.js           Board, forms, reports, and browser interactions
  model.js         Demo data and workflow rules
  style.css        Application styles

server/
  src/             Worker API and server-backed web interface
  drizzle/         D1 database migration
  scripts/         Worker build script
  package.json     Build command
  README.md        Server setup and architecture notes
```

## Author

**Nikhilesh Singh** · [GitHub](https://github.com/nikkikharkwal)
