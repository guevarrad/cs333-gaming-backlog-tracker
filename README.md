# Gaming Catalog Tracker

**CS333 Final Project — Dennis Guevarra**

A full-stack web application for managing a video game backlog. Add games, keep track of what you're playing, and organize your collection in one place.

**GitHub repository:** [guevarrad/cs333-gaming-backlog-tracker](https://github.com/guevarrad/cs333-gaming-backlog-tracker)

## Features

- **Private accounts** with secure password hashing and authenticated collections.
- **Expanded game records** with genre, release year, hours, rating, priority, progress, dates, notes, and custom cover URLs.
- **Six statuses**: Not Started, Wishlist, Playing, Paused, Completed, and Retired.
- **Search and filtering** by title, status, platform, and genre.
- **Sorting and pagination** for large collections.
- **Grid and list views** with collection analytics and estimated hours played.
- **CSV and JSON import/export**, including Steam library CSVs, plus read-only collection share links.
- **Optional RAWG metadata search** for titles, platforms, genres, release years, and cover artwork.
- **Automatic game covers** use SteamGridDB with a RAWG fallback; existing entries can be rescanned for missing covers.
- **Collection management** to add, edit, and delete games, with duplicate-title checks and confirmation before deletion.
- **Collection insights** including totals, completion percentage, play time, top platform and genre, recent additions, experience points, and achievements.
- **Light and dark themes** with the selection saved in the browser.
- **Persistent, private collections** stored in MongoDB Atlas and scoped to the signed-in user.

## Technology stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | React, Vite, CSS | Forms, game cards, statistics, search, and filtering |
| Backend | Node.js, Express | REST API and game management |
| Database | MongoDB Atlas, Mongoose | Persistent game documents |
| Hosting | Jetstream Cloud Ubuntu VM, Nginx, systemd | Serves the frontend and runs the API as separate services |
| Version control | Git and GitHub | Source code and project history |

## How to use the application

1. Open [the deployed application](https://dennis.cis251296.projects.jetstream-cloud.org/gaming/).
2. Create an account or log in. Each account has its own private collection.
3. Add a game, fill in its details, and choose one of the six statuses.
4. Search, filter, sort, and browse your collection; use **Edit** or **Delete** to manage entries.
5. Use import/export and share-link features as needed. Shared collections are read-only.
6. Switch between light and dark themes with the theme button.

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

## Production deployment: Jetstream Cloud

The production deployment uses a Jetstream Cloud Ubuntu VM. Nginx serves the Vite frontend at `/gaming/`; a separate Express backend runs under systemd on port `3001`; MongoDB Atlas stores accounts and games. HTTPS is provided by Nginx with Let's Encrypt/Certbot.

| Component | Production setup |
| --- | --- |
| Public URL | [https://dennis.cis251296.projects.jetstream-cloud.org/gaming/](https://dennis.cis251296.projects.jetstream-cloud.org/gaming/) |
| VM | `149.165.147.235` |
| Frontend files | `/var/www/html/gaming/` |
| Frontend server | Nginx |
| Backend files | `/home/dennis/gaming-catalog-server/` (separate from the GitHub checkout) |
| Backend service | `gaming-catalog.service`, managed by systemd |
| Backend port | `3001` |
| Database | MongoDB Atlas |
| HTTPS | Nginx with Let's Encrypt/Certbot |

### Build and upload the frontend

Build the frontend on Windows with the `/gaming/` base path so Vite generates correct asset URLs:

```powershell
cd client
npm ci
npm run build -- --base=/gaming/
```

From the repository root, upload the generated files to the Nginx document root:

```powershell
scp -r .\client\dist\* dennis@149.165.147.235:/var/www/html/gaming/
```

Nginx serves this directory under `/gaming/`. The site's static-file location is:

```nginx
location ^~ /gaming/ {
    root /var/www/html;
    index index.html;
    try_files $uri $uri/ =404;
}
```

The VM's Nginx site configuration is `/etc/nginx/sites-enabled/app`. Ensure directories are readable (`755`) and files are readable (`644`) by Nginx.

### Upload and run the backend

The backend is deployed separately; the VM backend directory is not a Git working tree, so upload changed files with SCP rather than running `git pull` there. From the repository root:

```powershell
scp -r .\server\app.js .\server\models .\server\services .\server\package.json .\server\package-lock.json dennis@149.165.147.235:/home/dennis/gaming-catalog-server/
```

The backend's production dependencies are installed on the VM:

```bash
cd /home/dennis/gaming-catalog-server
npm ci --omit=dev
```

The systemd service uses `/home/dennis/gaming-catalog-server` as its working directory and starts `/usr/bin/node app.js` as user `dennis`. Its relevant settings are:

```ini
[Service]
Type=simple
User=dennis
WorkingDirectory=/home/dennis/gaming-catalog-server
Environment=PORT=3001
EnvironmentFile=/home/dennis/gaming-catalog-server/.env
ExecStart=/usr/bin/node app.js
```

Keep the `.env` file on the VM only. It contains `MONGODB_URI`, `JWT_SECRET`, and optional `STEAMGRIDDB_API_KEY` and `RAWG_API_KEY` values. Do not copy it to GitHub or include it in SCP uploads. After backend changes, restart and inspect the service:

```bash
sudo systemctl restart gaming-catalog
sudo systemctl status gaming-catalog --no-pager
sudo journalctl -u gaming-catalog -n 30 --no-pager
```

### Nginx API routing and deployment checks

Nginx must forward the app's `/api/` requests—including authentication, game, and public collection endpoints—to `http://127.0.0.1:3001`. Keep that routing specific to the Gaming Catalog API; the same VM has a separate Node.js application on port `3000`. The frontend calls `/api/...` at the site origin, while its static assets are under `/gaming/`.

The current `NODE_ENV` value on the VM has not been confirmed. Verify it rather than assuming it is `production`; the Express app uses production mode for secure authentication cookies and its optional static-file fallback. The frontend itself is served from Nginx.

Deployment workflow:

1. Commit and push changes to GitHub from Windows.
2. Build the client with `npm run build -- --base=/gaming/`.
3. Upload `client/dist` to `/var/www/html/gaming/` using SCP.
4. Upload changed backend files to `/home/dennis/gaming-catalog-server/`.
5. Run `npm ci --omit=dev` there if backend dependencies changed.
6. Check Nginx file permissions; restart `gaming-catalog.service` when backend files changed.
7. Check the systemd logs and test the live application.

## API endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Return API status |
| `POST` | `/api/auth/register` | Create an account and sign in |
| `POST` | `/api/auth/login` | Sign in |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/auth/me` | Get the signed-in account |
| `GET` | `/api/public/:publicId` | Read a shared collection |
| `GET` | `/api/games` | List the signed-in user's games with search, filters, sorting, and pagination |
| `POST` | `/api/games` | Create a game |
| `PUT` | `/api/games/:id` | Update a game |
| `DELETE` | `/api/games/:id` | Delete a game |
| `GET` | `/api/games/stats` | Get collection statistics |
| `GET` | `/api/games/search-metadata?q=...` | Search optional game metadata |
| `POST` | `/api/games/import` | Import CSV or JSON games |
| `GET` | `/api/games/export.csv` | Export games as CSV |
| `GET` | `/api/games/export.json` | Export games as JSON |
| `POST` | `/api/games/covers/fill-missing` | Find artwork for games without covers |

There is no `GET /api/games/:id` endpoint; the collection view uses the paginated `GET /api/games` endpoint.

Example `POST /api/games` request body:

```json
{
  "title": "Minecraft",
  "platform": "PC",
  "genre": "Sandbox",
  "releaseYear": 2011,
  "hoursPlayed": 12,
  "rating": 4,
  "priority": "Medium",
  "progress": 50,
  "status": "Playing"
}
```

### Data model

Each game belongs to a user. The `games` collection includes:

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | MongoDB ObjectId | Automatically generated |
| `owner` | MongoDB ObjectId | Reference to the owning user |
| `title` | String | Required |
| `platform` | String | Required |
| `genre` | String | Optional; defaults to an empty string |
| `releaseYear` | Number | Optional |
| `hoursPlayed` | Number | Defaults to `0` |
| `rating` | Number | From `0` to `5`; defaults to `0` |
| `priority` | String | `Low`, `Medium`, or `High`; defaults to `Medium` |
| `progress` | Number | Percentage from `0` to `100` |
| `dateStarted`, `dateCompleted` | Date | Optional |
| `notes`, `coverUrl` | String | Optional |
| `status` | String | `Not Started`, `Wishlist`, `Playing`, `Paused`, `Completed`, or `Retired` |
| `createdAt` | Date | Automatically set when a game is created |

The `users` collection stores display name, email, password hash, public share ID, and creation date. Passwords are hashed before storage.

## Project structure

```text
cs333-gaming-backlog-tracker/
├── README.md
├── client/
│   ├── src/
│   │   ├── App.jsx          # React UI and game interactions
│   │   ├── App.css          # Card and dashboard styles
│   │   └── index.css       # Global styles
│   ├── vite.config.js       # Local /api proxy
│   └── package.json
├── server/
│   ├── models/
│   │   ├── Game.js          # Game schema
│   │   └── User.js          # Account schema
│   ├── services/            # Artwork, metadata, import, and play-experience helpers
│   ├── test/                # Node.js service tests
│   ├── app.js               # Express API and optional production static files
│   └── package.json
└── .gitignore
```

## Testing status

**Verified during development:** adding, viewing, editing, and deleting games; searching and filtering; and automatic statistics updates.

**Verified on the production deployment:** the React homepage loads, adding games works, and added games remain after a refresh using MongoDB Atlas.

**Recommended final checks on the public deployment:** edit and delete a temporary game, test search and filtering, verify statistics after each action, and check the layout on a narrow screen.

---

# CS333 Final Project Plan (Original Assignment)

The following sections preserve the original nine-part planning structure as historical project notes. They describe the **initial plan**, not the current feature set; refer to the sections above for the implemented application.

## Part 1: What it is and who it's for

The Gaming Backlog Tracker is intended for gamers with multiple games who want to keep track of games they own or want to play, what they are currently playing, and what they have finished. The goal is a simple, easy-to-use collection manager.

## Part 2: What people can do with it

The three essential features were:

1. ★ Add games with a title, platform, genre, and status.
2. ★ View the game collection.
3. ★ Update or delete games, including changing completion status.

The additional proposed features were status filtering, title search, collection statistics, and an optional dark-mode toggle. Search, filtering, statistics, and the light/dark theme toggle are implemented.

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

The initial plan proposed one `games` collection with `_id`, `title`, `platform`, `genre`, `status`, and `createdAt`, and only three statuses. The implemented model has additional fields and six statuses, and each game is associated with its owner's account; see **Data model** above.

## Part 5: Routes

The project plan called for CRUD API routes: listing games, creating games, updating games by ID, and deleting games by ID, plus a health check. A single-game `GET /api/games/:id` was also proposed but has not been built. The **API endpoints** table above shows the implemented routes.

## Part 6: Tools and learning resources

- [React](https://react.dev/learn) — components, state, and event handling
- [Express](https://expressjs.com/) — Node.js backend and routes
- [MongoDB documentation](https://www.mongodb.com/docs/) — document storage
- [Vite](https://vite.dev/guide/) — development server and frontend build
- CSS — styling without an additional UI framework

External gaming catalog APIs were not part of the initial plan. The implemented app optionally uses RAWG metadata search and SteamGridDB artwork lookup.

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

The anticipated challenge was connecting React, Express, and MongoDB into one working application. The fallback was a smaller finished app supporting only Add, View, Edit, and Delete, postponing search, filtering, statistics, or theme controls if necessary. The current application includes those enhancements.

## Part 9: Repository and final goal

The GitHub repository is [guevarrad/cs333-gaming-backlog-tracker](https://github.com/guevarrad/cs333-gaming-backlog-tracker). The final goal is a finished, usable application that demonstrates React, Express, MongoDB, and full-stack web development, with a working core before extra features.
