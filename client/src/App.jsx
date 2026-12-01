
import { useEffect, useState } from "react";
import "./App.css";

const emptyForm = {
  title: "",
  platform: "",
  genre: "",
  status: "Not Started",
};

function App() {
  const [games, setGames] = useState([]);
  const [form, setForm] = useState({ ...emptyForm });
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  async function loadGames() {
    try {
      const response = await fetch("/api/games");
      if (!response.ok) throw new Error("Failed to load games");

      setGames(await response.json());
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadGames();
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const url = editingId
      ? `/api/games/${editingId}`
      : "/api/games";

    try {
      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!response.ok) {
        throw new Error("Failed to save game");
      }

      setForm({ ...emptyForm });
      setEditingId(null);
      await loadGames();
    } catch (err) {
      setError(err.message);
    }
  }

  function editGame(game) {
    setEditingId(game._id);
    setForm({
      title: game.title,
      platform: game.platform,
      genre: game.genre || "",
      status: game.status,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteGame(id) {
    if (!window.confirm("Are you sure you want to delete this game?")) {
      return;
    }

    setError("");

    try {
      const response = await fetch(`/api/games/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete game");
      }

      if (editingId === id) {
        setEditingId(null);
        setForm({ ...emptyForm });
      }

      await loadGames();
    } catch (err) {
      setError(err.message);
    }
  }
  const filteredGames = games.filter((game) => {
    const matchesSearch = game.title
      .toLowerCase()
      .includes(search.toLowerCase().trim());

    const matchesStatus =
      statusFilter === "All" || game.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // These counts use the entire saved collection, regardless of search/filter settings.
  const totalGames = games.length;
  const playingGames = games.filter((game) => game.status === "Playing").length;
  const completedGames = games.filter((game) => game.status === "Completed").length;
  const notStartedGames = games.filter((game) => game.status === "Not Started").length;

  return (
    <main className="container">
      <header>
        <h1>Gaming Catalog Tracker</h1>
        <p>Manage your gaming backlog in one place.</p>
      </header>

      <section className="statistics-section" aria-labelledby="statistics-title">
        <h2 id="statistics-title">Collection Overview</h2>
        <div className="stats-grid">
          <article className="stat-card stat-total">
            <p className="stat-label">Total Games</p>
            <p className="stat-value">{totalGames}</p>
          </article>
          <article className="stat-card stat-playing">
            <p className="stat-label">Currently Playing</p>
            <p className="stat-value">{playingGames}</p>
          </article>
          <article className="stat-card stat-completed">
            <p className="stat-label">Completed</p>
            <p className="stat-value">{completedGames}</p>
          </article>
          <article className="stat-card stat-not-started">
            <p className="stat-label">Not Started</p>
            <p className="stat-value">{notStartedGames}</p>
          </article>
        </div>
      </section>

      <section>
        <h2>{editingId ? "Edit Game" : "Add New Game"}</h2>

        <form onSubmit={handleSubmit} className="game-form">
          <input
            name="title"
            placeholder="Game title"
            value={form.title}
            onChange={handleChange}
            required
          />

          <input
            name="platform"
            placeholder="Platform"
            value={form.platform}
            onChange={handleChange}
            required
          />

          <input
            name="genre"
            placeholder="Genre"
            value={form.genre}
            onChange={handleChange}
          />

          <select
            name="status"
            value={form.status}
            onChange={handleChange}
          >
            <option value="Not Started">Not Started</option>
            <option value="Playing">Playing</option>
            <option value="Completed">Completed</option>
          </select>

          <button type="submit">
            {editingId ? "Save Changes" : "Add Game"}
          </button>

          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm({ ...emptyForm });
              }}
            >
              Cancel
            </button>
          )}
        </form>
      </section>

      {error && <p className="error">{error}</p>}

      <section className="collection-section">
        <div className="collection-heading">
          <h2>My Game Collection</h2>
          <span className="game-count">
            {filteredGames.length} of {games.length} games
          </span>
        </div>

        <div className="filter-bar">
          <input
            type="search"
            aria-label="Search games by title"
            placeholder="Search games..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            aria-label="Filter games by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Games</option>
            <option value="Not Started">Not Started</option>
            <option value="Playing">Playing</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        {filteredGames.length === 0 && (
          <p className="empty-state">
            {games.length === 0
              ? "No games added yet. Use the form above to add your first game."
              : "No matching games found."}
          </p>
        )}

        <div className="game-grid">
          {filteredGames.map((game) => (
            <article className="game-card" key={game._id}>
              <div className="game-card-content">
                <h3>{game.title}</h3>

                <p className="game-details">
                  {game.platform} · {game.genre || "Unknown Genre"}
                </p>

                <span
                  className={`status-badge ${game.status
                    .toLowerCase()
                    .replace(/\s+/g, "-")}`}
                >
                  {game.status}
                </span>
              </div>

              <div className="game-actions">
                <button
                  type="button"
                  className="edit-button"
                  onClick={() => editGame(game)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="delete-button"
                  onClick={() => deleteGame(game._id)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export default App;
  