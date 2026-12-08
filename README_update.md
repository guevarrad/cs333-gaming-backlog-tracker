# Gaming Catalog Tracker

**CS333 Final Project — Dennis Guevarra**

A full-stack web application for managing a video game backlog. Add games, keep track of what you're playing, and organize your collection in one place.

**GitHub repository:** [guevarrad/cs333-gaming-backlog-tracker](https://github.com/guevarrad/cs333-gaming-backlog-tracker)

## Features

- **Private accounts** with secure password hashing and authenticated collections.
- **Expanded game records** with genre, release year, hours, rating, priority, progress, dates, notes, and custom cover URLs.
- **Additional statuses**: Not Started, Wishlist, Playing, Paused, Completed, and Retired.
- **Search and filtering** by title, status, platform, and genre.
- **Sorting and pagination** for large collections.
- **Grid and list views** with collection analytics and estimated hours played.
- **CSV and JSON import/export**, including Steam library CSVs, plus read-only collection share links.
- **Optional RAWG metadata search** for titles, platforms, genres, release years, and cover artwork.
- **Automatic game covers** use SteamGridDB with a RAWG fallback; existing entries can be rescanned for missing covers.
- **Add games** with a title, platform, optional genre, and completion status.
- **View your collection** in responsive game cards.
- **Edit games** to change their information or progress status.
- **Delete games**, with a confirmation prompt.
- **Search** by game title and **filter** by status.
- **Collection overview** showing Total Games, Currently Playing, Completed, and Not Started. The counts update after changes and are based on the full collection, not just filtered results.
- **Persistent data** stored in MongoDB Atlas so games remain after refreshing the page.

The supported statuses are **Not Started**, **Playing**, and **Completed**. A dark-themed interface is included; a user-controlled light/dark toggle is not currently implemented.

## Technology stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | React, Vite, CSS | Forms, game cards, statistics, search, and filtering |
| Backend | Node.js, Express | REST API and game management |
| Database | MongoDB Atlas, Mongoose | Persistent game documents |
| Hosting | Node.js web server | Serves the production React build and Express API |
| Version control | Git and GitHub | Source code and project history |

## How to use the application

1. Open the application URL provided by your hosting provider.
2. Enter a game title and platform; genre is optional.
3. Choose **Not Started**, **Playing**, or **Completed**, then select **Add Game**.
4. Use **Edit** to change a game's details or status, or **Delete** to remove it.
5. Search by title or use the status dropdown to narrow the visible cards.
6. Check **Collection Overview** for the latest counts.

> **Demo/security note:** This version has no user accounts or authentication. All visitors share the same game collection, and visitors can add, edit, or delete its entries. Use demonstration data only; do not store private information.

## Run locally

### Requirements

- Node.js **24** and npm (the version used for the project build)
- A MongoDB Atlas cluster and a database user with read/write permission for the `gamingCatalog` database
- An Atlas Network Access rule allowing your development computer's IP address

### 1. Clone the repository

```bash
git clone https://github.com/guevarrad/cs333-gaming-backlog-tracker.git
cd cs333-gaming-backlog-tracker
```

### 2. Configure the backend

Install server dependencies:

```bash
cd server
npm ci
```

Create a file named **`server/.env`** (inside the `server` folder):

```dotenv
MONGODB_URI=mongodb+srv://YOUR_USERNAME:YOUR_URL_ENCODED_PASSWORD@YOUR_CLUSTER_HOST/gamingCatalog?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret
STEAMGRIDDB_API_KEY=optional-steamgriddb-api-key
RAWG_API_KEY=optional-rawg-api-key
```

Use the connection string supplied by Atlas and replace the placeholders privately. The backend also explicitly selects the `gamingCatalog` database using Mongoose's `dbName` option.

**Never commit the `.env` file.** The repository's `.gitignore` excludes `.env`, `node_modules/`, and `dist/`.

Start the backend from `server/`:

```bash
node app.js
```

After MongoDB connects, the API listens on `http://localhost:3000` by default. You can check it at `http://localhost:3000/api/health`.

### 3. Start the React frontend

Open a **second terminal** at the repository root:

```bash
cd client
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The development server proxies `/api` requests to Express on port 3000, so **both servers must be running** during local development.

## Production build and deployment

Deploy this project as a **single Node.js web service**. Express serves the compiled React files from `client/dist` in production and handles the `/api` routes on the same origin.

| Setting | Value |
| --- | --- |
| Repository | `guevarrad/cs333-gaming-backlog-tracker` |
| Branch | `main` |
| Root directory | Repository root (blank) |
| Build command | See below |
| Start command | `node server/app.js` |
| `NODE_ENV` | `production` |
| Node.js version | `24` |
| `MONGODB_URI` | Private MongoDB Atlas connection string |

Build command:

```bash
npm ci --include=dev --prefix client && npm run build --prefix client && npm ci --omit=dev --prefix server
```

The frontend defaults to the site root (`/`). If hosting it under a URL prefix such as `/gaming/`, set `VITE_BASE_PATH=/gaming/` in the build environment.

The Express server uses `process.env.PORT || 3000`, so it can use the port assigned by your hosting provider. Configure MongoDB Atlas **Network Access** to allow connections from your hosting provider. Keep the Atlas connection string in the provider's environment variables, **not** in GitHub.

## API endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Return API status |
| `GET` | `/api/games` | List all games |
| `POST` | `/api/games` | Create a game |
| `PUT` | `/api/games/:id` | Update an existing game |
| `DELETE` | `/api/games/:id` | Delete a game |

The planned `GET /api/games/:id` endpoint has **not** been implemented; the frontend currently retrieves the full collection with `GET /api/games`.

Example `POST /api/games` request body:

```json
{
  "title": "Minecraft",
  "platform": "PC",
  "genre": "Sandbox",
  "status": "Not Started"
}
```

### Data model: `games`

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | MongoDB ObjectId | Automatically generated |
| `title` | String | Required |
| `platform` | String | Required |
| `genre` | String | Optional; defaults to an empty string |
| `status` | String | `Not Started`, `Playing`, or `Completed`; defaults to `Not Started` |
| `createdAt` | Date | Automatically set when a game is created |

## Project structure

```text
cs333-gaming-backlog-tracker/
├── client/
│   ├── src/
│   │   ├── App.jsx          # React UI and game interactions
│   │   ├── App.css          # Card and dashboard styles
│   │   └── index.css       # Global styles
│   ├── vite.config.js       # Local /api proxy
│   └── package.json
├── server/
│   ├── models/
│   │   └── Game.js         # Mongoose schema
│   ├── app.js              # Express API and production static files
│   ├── .env                # Local secret: create yourself; not committed
│   └── package.json
├── .gitignore
└── README.md
```

## Testing status

**Verified during development:** adding, viewing, editing, and deleting games; searching and filtering; and automatic statistics updates.

**Verified on the production deployment:** the React homepage loads, adding games works, and added games remain after a refresh using MongoDB Atlas.

**Recommended final checks on the public deployment:** edit and delete a temporary game, test search and filtering, verify statistics after each action, and check the layout on a narrow screen.

---

# CS333 Final Project Plan (Original Assignment)

The following sections preserve the original nine-part planning structure. They describe the **planned scope**, while the sections above document the **implemented application**.

## Part 1: What it is and who it's for

The Gaming Backlog Tracker is intended for gamers with multiple games who want to keep track of games they own or want to play, what they are currently playing, and what they have finished. The goal is a simple, easy-to-use collection manager.

## Part 2: What people can do with it

The three essential features were:

1. ★ Add games with a title, platform, genre, and status.
2. ★ View the game collection.
3. ★ Update or delete games, including changing completion status.

The additional proposed features were status filtering, title search, collection statistics, and an optional dark-mode toggle. Search, filtering, and statistics have been implemented. The theme toggle remains an optional future enhancement.

## Part 3: Pages and initial sketches

The plan proposed a **Dashboard / Game Collection** screen and an **Add / Edit Game** screen. In the implementation, the game form and collection are sections of the same React page, with the form switching between Add and Edit modes.

**Sketch 1 — Dashboard / collection (initial concept)**

```text
+------------------------------------------+
|            GAMING BACKLOG                |
+------------------------------------------+
| Search: [_________________]               |
| Status: [All Games v]                     |
| [ + Add New Game ]                        |
+------------------------------------------+
| Elden Ring       PC        Playing       |
|                      [Edit] [Delete]     |
+------------------------------------------+
| Minecraft        PC        Completed     |
|                      [Edit] [Delete]     |
+------------------------------------------+
```

**Sketch 2 — Add / Edit form (initial concept)**

```text
+------------------------------------------+
|              ADD / EDIT GAME             |
+------------------------------------------+
| Game Title: [______________________]      |
| Platform:   [______________________]      |
| Genre:      [______________________]      |
| Status:     [Not Started v]              |
|                                          |
|       [Save Game]       [Cancel]         |
+------------------------------------------+
```

## Part 4: Data

One MongoDB collection, `games`, stores `_id`, `title`, `platform`, `genre`, `status`, and `createdAt`. Game title and platform are required. Status is limited to `Not Started`, `Playing`, or `Completed`. Every game is its own document; no nested collections are required.

## Part 5: Routes

The project plan called for CRUD API routes: listing games, creating games, updating games by ID, and deleting games by ID, plus a health check. A single-game `GET /api/games/:id` was also proposed but has not been built. The **API endpoints** table above shows the implemented routes.

## Part 6: Tools and learning resources

- [React](https://react.dev/learn) — components, state, and event handling
- [Express](https://expressjs.com/) — Node.js backend and routes
- [MongoDB documentation](https://www.mongodb.com/docs/) — document storage
- [Vite](https://vite.dev/guide/) — development server and frontend build
- CSS — styling without an additional UI framework

No external gaming catalog API was planned; game details are entered manually.

## Part 7: Weekly plan

| Week | Planned working result |
| --- | --- |
| **Week 7** | GitHub repo, React/Express setup, homepage, and `/api/health` route |
| **Week 8** | MongoDB connection, game collection, working Add and View functionality |
| **Week 9** | Edit and Delete functionality; complete CRUD from React |
| **Week 10** | Search, status filtering, CSS improvements, validation and error handling |
| **Finals week** | Full-stack testing, bug fixes, optional statistics, README, and a deployed working site |

The deployed app now includes the core features plus search, filtering, and the four statistics cards.

## Part 8: The hard part and backup plan

The anticipated challenge was connecting React, Express, and MongoDB into one working application. The fallback was a smaller finished app supporting only Add, View, Edit, and Delete, postponing search, filtering, statistics, or dark-mode controls if necessary.

## Part 9: Repository and final goal

The GitHub repository is [guevarrad/cs333-gaming-backlog-tracker](https://github.com/guevarrad/cs333-gaming-backlog-tracker). The final goal is a finished, usable application that demonstrates React, Express, MongoDB, and full-stack web development, with a working core before extra features.
