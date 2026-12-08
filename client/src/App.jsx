/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
import { useEffect, useRef, useState } from "react";
import "./App.css";

const statuses = ["Not Started", "Wishlist", "Playing", "Paused", "Completed", "Retired"];
const emptyForm = {
  title: "", platform: "", genre: "", releaseYear: "", status: "Not Started",
  hoursPlayed: 0, rating: 0, priority: "Medium", progress: 0,
  dateStarted: "", dateCompleted: "", notes: "", coverUrl: ""
};

function getNextMilestone(current, milestones, step) {
  return milestones.find((milestone) => milestone > current)
    || (Math.floor(current / step) + 1) * step;
}

async function readResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Request failed");
  return payload;
}

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ displayName: "", email: "", password: "" });
  const [games, setGames] = useState([]);
  const [stats, setStats] = useState(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [findingCovers, setFindingCovers] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [platformFilter, setPlatformFilter] = useState("All");
  const [genreFilter, setGenreFilter] = useState("All");
  const [sort, setSort] = useState("recent");
  const [view, setView] = useState("carousel");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadingGames, setLoadingGames] = useState(false);
  const [loadingGamesError, setLoadingGamesError] = useState("");
  const [metadataResults, setMetadataResults] = useState([]);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [metadataHasSearched, setMetadataHasSearched] = useState(false);
  const [sharedCollection, setSharedCollection] = useState(null);
  const importInput = useRef(null);
  const loadMoreRef = useRef(null);
  const carouselRef = useRef(null);
  const editDialogRef = useRef(null);
  const requestSequence = useRef(0);
  const selectedMetadataTitle = useRef("");
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("gaming-catalog-theme") === "dark" ? "dark" : "light"; }
    catch { return "light"; }
  });
  const totalXp = Number(stats?.experiencePoints) || 0;
  const level = Math.floor(Math.sqrt(totalXp / 100)) + 1;
  const levelStartXp = (level - 1) ** 2 * 100;
  const nextLevelXp = level ** 2 * 100;
  const levelXp = totalXp - levelStartXp;
  const levelXpNeeded = nextLevelXp - levelStartXp;
  const levelProgress = Math.min(100, (levelXp / levelXpNeeded) * 100);
  const collectionTarget = getNextMilestone(stats?.total || 0, [25, 50, 100, 250, 500], 250);
  const completedTarget = getNextMilestone(stats?.completed || 0, [1, 5, 10, 25, 50], 25);
  const achievements = [
    { id: "quarter-up", name: "Quarter Up", description: "Catalog 25 games", mark: "25", current: stats?.total || 0, target: 25, unit: "GAMES" },
    { id: "arcade-regular", name: "Arcade Regular", description: "Catalog 50 games", mark: "50", current: stats?.total || 0, target: 50, unit: "GAMES" },
    { id: "century-club", name: "Century Club", description: "Catalog 100 games", mark: "100", current: stats?.total || 0, target: 100, unit: "GAMES" },
    { id: "first-clear", name: "First Clear", description: "Complete one game", mark: "1UP", current: stats?.completed || 0, target: 1, unit: "CLEARS" },
    { id: "boss-rush", name: "Boss Rush", description: "Complete five games", mark: "5UP", current: stats?.completed || 0, target: 5, unit: "CLEARS" },
    { id: "marathon", name: "Marathon Mode", description: "Play for 50 hours", mark: "50H", current: stats?.hoursPlayed || 0, target: 50, unit: "HOURS" }
  ];
  const unlockedAchievements = achievements.filter((achievement) => achievement.current >= achievement.target).length;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("gaming-catalog-theme", theme);
    } catch {
      // Theme still works when browser storage is unavailable.
    }
  }, [theme]);

  useEffect(() => {
    const dialog = editDialogRef.current;
    if (editingId && dialog && !dialog.open) dialog.showModal();
    if (!editingId && dialog?.open) dialog.close();
  }, [editingId]);

  async function loadAuth() {
    const sharedMatch = window.location.pathname.match(/^\/shared\/([^/]+)\/?$/);
    if (sharedMatch) {
      try {
        const response = await fetch(`/api/public/${encodeURIComponent(sharedMatch[1])}`);
        if (response.ok) setSharedCollection(await response.json());
      } catch {
        // Invalid or unavailable share links fall through to account sign-in.
      }
      setAuthLoading(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/me");
      if (response.ok) setUser(await response.json());
      else setUser(null);
    } catch {
      setUser(null);
    }
    finally { setAuthLoading(false); }
  }

  useEffect(() => { loadAuth(); }, []);

  async function loadGames() {
    if (!user) return;
    const requestId = ++requestSequence.current;
    setLoadingGames(true);
    setLoadingGamesError("");
    try {
      const params = new URLSearchParams({
        page: String(page), limit: "24", search, status: statusFilter,
        platform: platformFilter, genre: genreFilter, sort
      });
      const [gamesResponse, statsResponse] = await Promise.all([
        fetch(`/api/games?${params}`),
        fetch("/api/games/stats")
      ]);
      const gamePayload = await readResponse(gamesResponse);
      if (requestId !== requestSequence.current) return;
      setGames((previous) => page === 1
        ? gamePayload.games
        : [...previous, ...gamePayload.games]);
      setPages(gamePayload.pages);
      setTotal(gamePayload.total);
      if (statsResponse.ok) setStats(await statsResponse.json());
      setError("");
    } catch (err) {
      if (requestId === requestSequence.current) {
        setError(err.message);
        setLoadingGamesError(err.message);
      }
    } finally {
      if (requestId === requestSequence.current) setLoadingGames(false);
    }
  }

  useEffect(() => {
    if (user) loadGames();
  }, [user, page, search, statusFilter, platformFilter, genreFilter, sort, refreshKey]);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!user || !sentinel || page >= pages || loadingGames || loadingGamesError) return undefined;
    if (!("IntersectionObserver" in window)) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        setPage((currentPage) => currentPage + 1);
      }
    }, {
      root: view === "carousel" ? carouselRef.current : null,
      rootMargin: view === "carousel" ? "0px 320px 0px 0px" : "320px"
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [user, page, pages, loadingGames, loadingGamesError, view]);

  function refreshGames() {
    setPage(1);
    setRefreshKey((key) => key + 1);
  }

  function scrollCarousel(direction) {
    const carousel = carouselRef.current;
    if (!carousel) return;
    carousel.scrollBy({
      left: direction * carousel.clientWidth * 0.8,
      behavior: "smooth"
    });
  }

  function handleCarouselWheel(event) {
    const carousel = event.currentTarget;
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;

    const atStart = carousel.scrollLeft <= 0 && event.deltaY < 0;
    const atEnd = carousel.scrollLeft + carousel.clientWidth >= carousel.scrollWidth - 1 &&
      event.deltaY > 0;
    if (atStart || atEnd) return;

    event.preventDefault();
    carousel.scrollLeft += event.deltaY;
  }

  useEffect(() => {
    const query = form.title.trim();
    if (!formOpen || query.length < 2 || query === selectedMetadataTitle.current) {
      setMetadataResults([]);
      setMetadataLoading(false);
      setMetadataHasSearched(false);
      return undefined;
    }

    const controller = new AbortController();
    setMetadataHasSearched(false);
    const timeout = window.setTimeout(async () => {
      setMetadataLoading(true);
      try {
        const response = await fetch(
          `/api/games/search-metadata?q=${encodeURIComponent(query)}`,
          { signal: controller.signal }
        );
        setMetadataResults(await readResponse(response));
        setMetadataHasSearched(true);
      } catch (err) {
        if (err.name !== "AbortError") setError(err.message);
      } finally {
        if (!controller.signal.aborted) setMetadataLoading(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [form.title, formOpen]);

  function showToast(message) {
    setToast(message);
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(() => setToast(""), 2600);
  }

  async function submitAuth(event) {
    event.preventDefault();
    setError("");
    try {
      const response = await fetch(`/api/auth/${authMode === "register" ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authForm)
      });
      setUser(await readResponse(response));
      showToast(authMode === "register" ? "Account created" : "Welcome back");
    } catch (err) { setError(err.message); }
  }

  async function logout() {
    requestSequence.current += 1;
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setGames([]);
    setLoadingGames(false);
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  function applyMetadata(game) {
    selectedMetadataTitle.current = game.title;
    setForm((previous) => ({
      ...previous,
      title: game.title,
      platform: game.platform || previous.platform,
      genre: game.genre || previous.genre,
      releaseYear: game.releaseYear || "",
      coverUrl: game.coverUrl || ""
    }));
    setMetadataResults([]);
    setMetadataHasSearched(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const url = editingId ? `/api/games/${editingId}` : "/api/games";
    try {
      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      await readResponse(response);
      if (editingId) editDialogRef.current?.close();
      setForm({ ...emptyForm });
      setEditingId(null);
      setFormOpen(false);
      showToast(editingId ? "Game updated" : "Game added");
      refreshGames();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  function editGame(game) {
    setEditingId(game._id);
    setFormOpen(false);
    setError("");
    setForm({
      title: game.title, platform: game.platform, genre: game.genre || "",
      releaseYear: game.releaseYear || "", status: game.status,
      hoursPlayed: game.hoursPlayed || 0, rating: game.rating || 0,
      priority: game.priority || "Medium", progress: game.progress || 0,
      dateStarted: game.dateStarted ? game.dateStarted.slice(0, 10) : "",
      dateCompleted: game.dateCompleted ? game.dateCompleted.slice(0, 10) : "",
      notes: game.notes || "", coverUrl: game.coverUrl || ""
    });
  }

  async function deleteGame(id) {
    if (!window.confirm("Delete this game from your collection?")) return;
    try {
      await readResponse(await fetch(`/api/games/${id}`, { method: "DELETE" }));
      if (editingId === id) closeGameForm();
      showToast("Game deleted");
      refreshGames();
    } catch (err) { setError(err.message); }
  }

  function closeGameForm() {
    if (editDialogRef.current?.open) editDialogRef.current.close();
    setFormOpen(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setMetadataResults([]);
    setError("");
  }

  async function importCollection(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      let payload;
      if (file.name.toLowerCase().endsWith(".json")) payload = { games: JSON.parse(text) };
      else payload = { csv: text };
      const response = await fetch("/api/games/import", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      const result = await readResponse(response);
      showToast(result.skipped
        ? `Imported ${result.imported} games; skipped ${result.skipped} rows`
        : `Imported ${result.imported} games`);
      refreshGames();
    } catch (err) { setError(err.message); }
    finally { event.target.value = ""; }
  }

  async function fillMissingCovers() {
    setFindingCovers(true);
    setError("");
    try {
      const response = await fetch("/api/games/covers/fill-missing", { method: "POST" });
      const result = await readResponse(response);
      if (result.updated > 0) {
        showToast(`Found covers for ${result.updated} of ${result.checked} games`);
      } else if (result.checked > 0) {
        showToast(`No covers found for ${result.checked} games`);
      } else {
        showToast("All games already have covers");
      }
      refreshGames();
    } catch (err) {
      setError(err.message);
    } finally {
      setFindingCovers(false);
    }
  }

  function downloadExport(format) {
    window.location.href = `/api/games/export.${format}`;
  }

  const platforms = ["All", ...new Set(games.map((game) => game.platform).filter(Boolean))];
  const genres = ["All", ...new Set(games.flatMap((game) =>
    String(game.genre || "").split(",").map((genre) => genre.trim()).filter(Boolean)
  ))];

  function renderGameForm() {
    return (
      <form onSubmit={handleSubmit} className="game-form">
        <label className="form-field title-search-field">
          <span>Game title</span>
          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            autoComplete="off"
            autoFocus={Boolean(editingId)}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={formOpen && metadataResults.length > 0}
            aria-controls={formOpen ? "metadata-suggestions" : undefined}
            placeholder="Start typing a game title..."
            required
          />
        </label>
        {formOpen && metadataLoading && <p className="metadata-status">Searching games...</p>}
        {formOpen && metadataResults.length > 0 && (
          <div className="metadata-results" id="metadata-suggestions" role="listbox" aria-label="Game suggestions">
            {metadataResults.map((result, index) => (
              <button type="button" key={`${result.title}-${index}`} onClick={() => applyMetadata(result)}>
                {result.title} {result.releaseYear ? `(${result.releaseYear})` : ""}
              </button>
            ))}
          </div>
        )}
        {formOpen && metadataHasSearched && !metadataLoading && metadataResults.length === 0 && form.title.trim().length >= 2 && (
          <p className="metadata-status">No game matches found.</p>
        )}
        <div className="form-grid">
          <label className="form-field"><span>Platform</span><input name="platform" value={form.platform} onChange={handleChange} required /></label>
          <label className="form-field"><span>Genre</span><input name="genre" value={form.genre} onChange={handleChange} /></label>
          <label className="form-field"><span>Release year</span><input type="number" name="releaseYear" value={form.releaseYear} onChange={handleChange} min="1950" max="2100" /></label>
          <label className="form-field"><span>Status</span><select name="status" value={form.status} onChange={handleChange}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
          <label className="form-field"><span>Hours played</span><input type="number" name="hoursPlayed" value={form.hoursPlayed} onChange={handleChange} min="0" /></label>
          <label className="form-field"><span>Rating (0–5)</span><input type="number" name="rating" value={form.rating} onChange={handleChange} min="0" max="5" step="0.5" /></label>
          <label className="form-field"><span>Priority</span><select name="priority" value={form.priority} onChange={handleChange}><option>Low</option><option>Medium</option><option>High</option></select></label>
          <label className="form-field"><span>Progress (%)</span><input type="number" name="progress" value={form.progress} onChange={handleChange} min="0" max="100" /></label>
          <label className="form-field"><span>Date started</span><input type="date" name="dateStarted" value={form.dateStarted} onChange={handleChange} /></label>
          <label className="form-field"><span>Date completed</span><input type="date" name="dateCompleted" value={form.dateCompleted} onChange={handleChange} /></label>
        </div>
        <label className="form-field"><span>Custom cover URL</span><input type="url" name="coverUrl" value={form.coverUrl} onChange={handleChange} placeholder="https://..." /></label>
        <label className="form-field"><span>Notes</span><textarea name="notes" value={form.notes} onChange={handleChange} rows="4" /></label>
        <div className="form-buttons">
          <button type="submit" disabled={saving}>{saving ? "Saving..." : editingId ? "Save Changes" : "Add Game"}</button>
          <button type="button" disabled={saving} onClick={closeGameForm}>Cancel</button>
        </div>
      </form>
    );
  }

  if (authLoading) return <main className="container"><p className="loading-state">Loading...</p></main>;

  if (sharedCollection) return (
    <main className="container">
      <header><h1>{sharedCollection.displayName}'s Game Collection</h1><p>Read-only shared collection</p></header>
      <section className="collection-section">
        <div className="game-grid">
          {sharedCollection.games.map((game) => (
            <article className="game-card" key={game._id}>
              <div className="game-cover">
                <div className="cover-placeholder"><span className="cover-placeholder-initial">{game.title.trim().charAt(0).toUpperCase()}</span><span>Cover unavailable</span></div>
                {game.coverUrl && <img src={game.coverUrl} alt={`${game.title} cover artwork`} />}
              </div>
              <div className="game-card-content"><h3>{game.title}</h3><p className="game-details">{game.platform}{game.genre ? ` · ${game.genre}` : ""}</p><span className={`status-badge ${game.status.toLowerCase().replace(/\s+/g, "-")}`}>{game.status}</span></div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );

  if (!user) return (
    <main className="container auth-container">
      <div className="top-controls">
        <button className="theme-toggle" type="button" onClick={() => setTheme((value) => value === "light" ? "dark" : "light")}>
          {theme === "light" ? "Dark Mode" : "Light Mode"}
        </button>
      </div>
      <section className="auth-card">
        <h1>Gaming Catalog Tracker</h1>
        <p className="auth-subtitle">{authMode === "login" ? "Log in to your collection" : "Create a private collection"}</p>
        {error && <p className="error">{error}</p>}
        <form className="game-form" onSubmit={submitAuth}>
          {authMode === "register" && (
            <label className="form-field"><span>Name</span><input name="displayName" value={authForm.displayName} onChange={(event) => setAuthForm({ ...authForm, displayName: event.target.value })} required /></label>
          )}
          <label className="form-field"><span>Email</span><input type="email" name="email" value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} required /></label>
          <label className="form-field"><span>Password</span><input type="password" name="password" minLength="8" value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} required /></label>
          <div className="form-buttons"><button type="submit">{authMode === "login" ? "Log In" : "Create Account"}</button></div>
        </form>
        <button type="button" className="text-button" onClick={() => { setAuthMode(authMode === "login" ? "register" : "login"); setError(""); }}>
          {authMode === "login" ? "Create an account" : "Already have an account? Log in"}
        </button>
      </section>
    </main>
  );

  return (
    <main className="container">
      {toast && <div className="toast" role="status">{toast}</div>}
      <div className="top-controls account-controls">
        <span className="account-name">{user.displayName}</span>
        <button type="button" className="theme-toggle" onClick={() => setTheme((value) => value === "light" ? "dark" : "light")}>{theme === "light" ? "Dark Mode" : "Light Mode"}</button>
        <button type="button" className="theme-toggle" onClick={logout}>Log Out</button>
      </div>
      <header><h1>Gaming Catalog Tracker</h1><p>Manage your gaming backlog in one place.</p></header>

      {stats && (
        <section className="statistics-section">
          <h2>Collection Overview</h2>
          <div className="stats-grid">
            <article className="stat-card stat-total"><p className="stat-label">Total Games</p><p className="stat-value">{stats.total}</p></article>
            <article className="stat-card stat-playing"><p className="stat-label">Currently Playing</p><p className="stat-value">{stats.playing}</p></article>
            <article className="stat-card stat-completed"><p className="stat-label">Completed</p><p className="stat-value">{stats.completed}</p></article>
            <article className="stat-card stat-not-started"><p className="stat-label">Completion</p><p className="stat-value">{stats.completionPercent}%</p></article>
          </div>
          <div className="insight-grid">
            <article><span>Hours Played</span><strong>{stats.hoursPlayed}</strong></article>
            <article><span>Top Platform</span><strong>{stats.mostPlayedPlatform}</strong></article>
            <article><span>Top Genre</span><strong>{stats.mostCommonGenre}</strong></article>
            <article><span>Recent Additions</span><strong>{stats.recent.map((game) => game.title).join(", ") || "None"}</strong></article>
          </div>
        </section>
      )}

      {stats && (
        <section className="arcade-progress-section" aria-labelledby="arcade-progress-title">
          <div className="arcade-progress-heading">
            <div>
              <span className="arcade-eyebrow">PLAYER 01 / SAVE FILE</span>
              <h2 id="arcade-progress-title">Arcade Progress</h2>
            </div>
            <span className="arcade-xp-total">{totalXp} XP</span>
          </div>
          <div className="arcade-hud-grid">
            <article className="arcade-level-panel">
              <div className="arcade-level-emblem" aria-hidden="true">
                <span>LVL</span>
                <strong>{String(level).padStart(2, "0")}</strong>
              </div>
              <div className="arcade-level-details">
                <div className="arcade-level-label">
                  <strong>LEVEL {level}</strong>
                  <span>{levelXp} / {levelXpNeeded} XP</span>
                </div>
                <div
                  className="arcade-xp-track"
                  role="progressbar"
                  aria-label={`Progress to level ${level + 1}`}
                  aria-valuemin="0"
                  aria-valuemax={levelXpNeeded}
                  aria-valuenow={levelXp}
                >
                  <span style={{ width: `${levelProgress}%` }} />
                </div>
                <small>{levelXpNeeded - levelXp} XP TO LEVEL {level + 1}</small>
              </div>
            </article>
            <div className="arcade-goals">
              {[
                { label: "NEXT COLLECTION GOAL", current: stats.total, target: collectionTarget, suffix: "GAMES" },
                { label: "NEXT COMPLETION GOAL", current: stats.completed, target: completedTarget, suffix: "CLEARS" }
              ].map((goal) => (
                <article className="arcade-goal-card" key={goal.label}>
                  <span>{goal.label}</span>
                  <strong>{goal.current} / {goal.target} {goal.suffix}</strong>
                  <div
                    className="arcade-goal-track"
                    role="progressbar"
                    aria-label={goal.label}
                    aria-valuemin="0"
                    aria-valuemax={goal.target}
                    aria-valuenow={Math.min(goal.current, goal.target)}
                  >
                    <span style={{ width: `${Math.min(100, (goal.current / goal.target) * 100)}%` }} />
                  </div>
                </article>
              ))}
            </div>
          </div>
          <div className="arcade-achievements">
            <div className="arcade-achievements-heading">
              <h3>Achievement Cabinet</h3>
              <span>{unlockedAchievements} / {achievements.length} UNLOCKED</span>
            </div>
            <div className="arcade-achievement-grid">
              {achievements.map((achievement) => {
                const unlocked = achievement.current >= achievement.target;
                return (
                  <article className={`arcade-achievement ${unlocked ? "is-unlocked" : "is-locked"}`} key={achievement.id}>
                    <span className="arcade-achievement-mark" aria-hidden="true">{unlocked ? achievement.mark : "??"}</span>
                    <div>
                      <strong>{achievement.name}</strong>
                      <span>{achievement.description}</span>
                      <small>{unlocked ? "UNLOCKED" : `${Math.floor(achievement.current)} / ${achievement.target} ${achievement.unit}`}</small>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
          <p className="arcade-xp-rules">Earn 10 XP per new hour played and 100 XP for a first completion. Imports grant no XP.</p>
        </section>
      )}

      <section className="game-form-section" id="game-form-section">
        <button type="button" className="form-toggle" aria-expanded={formOpen} onClick={() => formOpen ? closeGameForm() : setFormOpen(true)}>
          <span className="form-toggle-label"><strong>Add New Game</strong><small>{formOpen ? "Click to close" : "Click to open"}</small></span>
          <span className={`form-chevron ${formOpen ? "is-open" : ""}`} aria-hidden="true" />
        </button>
        {formOpen && (
          <div className="form-panel">{renderGameForm()}</div>
        )}
      </section>

      {error && !editingId && <p className="error">{error}</p>}

      <section className="collection-section">
        <div className="collection-heading"><h2>My Game Collection</h2><span className="game-count">{total} games</span></div>
        <div className="toolbar">
          <input type="search" aria-label="Search games" placeholder="Search games..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
          <select aria-label="Filter status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option value="All">All Statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select>
          <select aria-label="Filter platform" value={platformFilter} onChange={(event) => { setPlatformFilter(event.target.value); setPage(1); }}>{platforms.map((platform) => <option key={platform} value={platform}>{platform === "All" ? "All Platforms" : platform}</option>)}</select>
          <select aria-label="Filter genre" value={genreFilter} onChange={(event) => { setGenreFilter(event.target.value); setPage(1); }}>{genres.map((genre) => <option key={genre} value={genre}>{genre === "All" ? "All Genres" : genre}</option>)}</select>
          <select aria-label="Sort games" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}><option value="recent">Recently Added</option><option value="oldest">Oldest Added</option><option value="title">Title A–Z</option><option value="titleDesc">Title Z–A</option><option value="rating">Highest Rated</option><option value="hours">Most Hours</option><option value="platform">Platform</option><option value="status">Status</option></select>
        </div>
        <div className="collection-actions">
          <button
            type="button"
            onClick={() => setView((currentView) =>
              currentView === "carousel" ? "grid" : currentView === "grid" ? "list" : "carousel"
            )}
          >
            {view === "carousel" ? "Grid View" : view === "grid" ? "List View" : "Carousel View"}
          </button>
          <button type="button" onClick={() => downloadExport("csv")}>Export CSV</button>
          <button type="button" onClick={() => downloadExport("json")}>Export JSON</button>
          <button type="button" onClick={() => importInput.current?.click()}>Import</button>
          <button type="button" onClick={fillMissingCovers} disabled={findingCovers}>
            {findingCovers ? "Finding covers..." : "Find Missing Covers"}
          </button>
          <input ref={importInput} type="file" accept=".csv,.json" hidden onChange={importCollection} />
          <button type="button" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/shared/${user.publicId}`)}>Copy Share Link</button>
        </div>
        {view === "carousel" && games.length > 0 && (
          <div className="carousel-toolbar">
            <span>Scroll to browse your games</span>
            <div className="carousel-arrows">
              <button type="button" aria-label="Scroll to previous games" onClick={() => scrollCarousel(-1)}>‹</button>
              <button type="button" aria-label="Scroll to next games" onClick={() => scrollCarousel(1)}>›</button>
            </div>
          </div>
        )}
        {games.length === 0 ? <p className="empty-state">{loadingGames ? "Loading games..." : "No games match this view."}</p> : (
          <div
            className={view === "carousel" ? "game-carousel" : view === "grid" ? "game-grid" : "game-list"}
            ref={view === "carousel" ? carouselRef : null}
            onWheel={view === "carousel" ? handleCarouselWheel : undefined}
            role={view === "carousel" ? "region" : undefined}
            aria-label={view === "carousel" ? "Scrollable game collection" : undefined}
            tabIndex={view === "carousel" ? 0 : undefined}
          >
            {games.map((game) => (
              <article className="game-card" key={game._id}>
                <button type="button" className="game-card-open" aria-label={`Edit ${game.title}`} onClick={() => editGame(game)}>
                  <div className="game-cover">
                    <div className="cover-placeholder"><span className="cover-placeholder-initial">{game.title.trim().charAt(0).toUpperCase()}</span><span>Cover unavailable</span></div>
                    {game.coverUrl && <img src={game.coverUrl} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} />}
                  </div>
                  <div className="game-card-content">
                    <h3>{game.title}</h3>
                    <p className="game-details">{game.platform}{game.genre ? ` · ${game.genre}` : ""}{game.releaseYear ? ` · ${game.releaseYear}` : ""}</p>
                    <div className="game-meta"><span className={`status-badge ${game.status.toLowerCase().replace(/\s+/g, "-")}`}>{game.status}</span><span>{game.hoursPlayed || 0}h</span><span>{game.rating || 0}/5</span><span>{game.progress || 0}%</span></div>
                    {game.notes && <p className="game-notes">{game.notes}</p>}
                  </div>
                </button>
                <div className="game-actions"><button type="button" className="edit-button" onClick={() => editGame(game)}>Edit</button><button type="button" className="delete-button" onClick={() => deleteGame(game._id)}>Delete</button></div>
              </article>
            ))}
            {view === "carousel" && page < pages && (
              <div className="carousel-load-sentinel" ref={loadMoreRef} aria-hidden="true" />
            )}
          </div>
        )}
        {games.length > 0 && (
          <div className="load-more-area" ref={view === "carousel" ? null : loadMoreRef} aria-live="polite">
            {loadingGames && <span>Loading more games...</span>}
            {!loadingGames && loadingGamesError && (
              <button type="button" onClick={() => { setError(""); setRefreshKey((key) => key + 1); }}>
                Retry loading games
              </button>
            )}
            {!loadingGames && !loadingGamesError && page < pages && (
              <>
                <span>Scroll to load more</span>
                <button type="button" onClick={() => setPage((currentPage) => currentPage + 1)}>
                  Load more games
                </button>
              </>
            )}
            {!loadingGames && !loadingGamesError && page >= pages && <span>You&apos;re all caught up</span>}
          </div>
        )}
      </section>
      {editingId && (
        <dialog
          ref={editDialogRef}
          className="edit-game-dialog"
          aria-labelledby="edit-game-dialog-title"
          onCancel={(event) => { event.preventDefault(); closeGameForm(); }}
          onClick={(event) => { if (event.target === event.currentTarget) closeGameForm(); }}
        >
          <div className="edit-dialog-header">
            <div>
              <span>Collection entry</span>
              <h2 id="edit-game-dialog-title">Edit game</h2>
            </div>
            <button type="button" className="dialog-close" aria-label="Close edit dialog" onClick={closeGameForm}>×</button>
          </div>
          <div className="edit-dialog-content">
            {error && <p className="error">{error}</p>}
            {renderGameForm()}
          </div>
        </dialog>
      )}
    </main>
  );
}

export default App;
