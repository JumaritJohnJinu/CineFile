
const IMAGE_URL = "https://image.tmdb.org/t/p/w500";
const BACKDROP_URL = "https://image.tmdb.org/t/p/w1280";
const CAST_IMAGE_URL = "https://image.tmdb.org/t/p/w185";
const PROVIDER_IMAGE_URL = "https://image.tmdb.org/t/p/w92";
const MIN_LOADING_TIME = 1800;
const WATCHLIST_KEY = "cinefile_watchlist";

const movieInput = document.getElementById("movieInput");
const results = document.getElementById("results");
const message = document.getElementById("message");
const trendingMovies = document.getElementById("trendingMovies");
const movieDetails = document.getElementById("movieDetails");
const watchlistMovies = document.getElementById("watchlistMovies");
const watchlistMessage = document.getElementById("watchlistMessage");
const genreMessage = document.getElementById("genreMessage");
const genreButtons = document.getElementById("genreButtons");
const genreMovies = document.getElementById("genreMovies");

let activeRequest = 0;
let selectedGenreId = null;

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function safeExternalURL(value) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" ? url.href : "";
    } catch {
        return "";
    }
}

function formatRuntime(minutes) {
    if (!minutes) return "Unknown";
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (!hours) return `${remainingMinutes} min`;
    return `${hours}h ${remainingMinutes}m`;
}

// WATCHLIST

function getWatchlist() {
    try {
        const saved = JSON.parse(localStorage.getItem(WATCHLIST_KEY));
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

function saveWatchlist(list) {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(list));
}

function isInWatchlist(movieId) {
    return getWatchlist().some(movie => movie.id === movieId);
}

function addToWatchlist(movie) {
    const list = getWatchlist();

    if (!list.some(item => item.id === movie.id)) {
        list.push(movie);
        saveWatchlist(list);
    }

    renderWatchlist();
    updateWatchlistButtons(movie.id);
}

function removeFromWatchlist(movieId) {
    const updated = getWatchlist().filter(movie => movie.id !== movieId);
    saveWatchlist(updated);
    renderWatchlist();
    updateWatchlistButtons(movieId);
}

function toggleWatchlist(movie) {
    if (isInWatchlist(movie.id)) {
        removeFromWatchlist(movie.id);
    } else {
        addToWatchlist(movie);
    }
}

function updateWatchlistButtons(movieId) {
    const added = isInWatchlist(movieId);

    document.querySelectorAll(`[data-watchlist-id="${movieId}"]`)
        .forEach(button => {
            button.textContent = added
                ? "✓ Added to Watchlist"
                : "+ Add to Watchlist";
        });
}

function renderWatchlist() {
    if (!watchlistMovies) return;

    const list = getWatchlist();
    watchlistMovies.innerHTML = "";

    if (list.length === 0) {
        if (watchlistMessage) {
            watchlistMessage.textContent =
                "Your watchlist is empty. Find a movie and save it here.";
        }
        return;
    }

    if (watchlistMessage) {
        watchlistMessage.textContent =
            `You have ${list.length} movie${list.length === 1 ? "" : "s"} saved.`;
    }

    list.forEach(movie => {
        watchlistMovies.appendChild(createMovieCard(movie, "watchlist"));
    });
}

// LOADING ANIMATION

function showMovieLoading() {
    if (!movieDetails) return;

    movieDetails.innerHTML = `
        <div class="cine-modal-loading">
            <div class="huss-animation">
                <span>HUSS</span>
                <span>HUSS</span>
                <span>HUSSS!</span>
            </div>
        </div>
    `;
}

function hideMovieLoading() {
    if (!movieDetails) return;

    const loader = movieDetails.querySelector(".cine-modal-loading");
    if (loader) loader.remove();
}

function startLoading() {
    activeRequest++;

    const request = {
        id: activeRequest,
        startTime: Date.now()
    };

    showMovieLoading();
    return request;
}

async function finishLoading(request) {
    const elapsed = Date.now() - request.startTime;
    const remaining = MIN_LOADING_TIME - elapsed;

    if (remaining > 0) {
        await new Promise(resolve => setTimeout(resolve, remaining));
    }

    if (request.id !== activeRequest) return false;

    hideMovieLoading();
    return true;
}

// MOVIE CARDS

function createMovieCard(movie, type = "normal") {
    const card = document.createElement("div");
    card.className = "movie-card";

    const poster = movie.poster_path
        ? IMAGE_URL + movie.poster_path
        : "";

    const title = escapeHTML(movie.title || "Untitled");
    const rating = Number(movie.vote_average || 0).toFixed(1);
    const releaseDate = escapeHTML(
        movie.release_date || "Release date unavailable"
    );
    const added = isInWatchlist(movie.id);

    card.innerHTML = `
        ${
            poster
                ? `<img class="movie-poster" src="${poster}" alt="${title}" loading="lazy">`
                : `<div class="movie-poster">No poster</div>`
        }

        <div class="movie-info">
            <h3>${title}</h3>
            <p>⭐ ${rating}</p>
            <p>${releaseDate}</p>

            <button
                class="similar-button watchlist-toggle"
                data-watchlist-id="${movie.id}"
                type="button"
            >
                ${added ? "✓ Added to Watchlist" : "+ Add to Watchlist"}
            </button>

            ${
                type === "watchlist"
                    ? `<button class="similar-button remove-watchlist" type="button">Remove from Watchlist</button>`
                    : `<button class="similar-button find-similar" type="button">Find Similar</button>`
            }
        </div>
    `;

    card.querySelector(".watchlist-toggle").addEventListener("click", event => {
        event.stopPropagation();
        toggleWatchlist(movie);
    });

    if (type === "watchlist") {
        card.querySelector(".remove-watchlist").addEventListener("click", event => {
            event.stopPropagation();
            removeFromWatchlist(movie.id);
        });
    } else {
        card.querySelector(".find-similar").addEventListener("click", event => {
            event.stopPropagation();
            findSimilar(movie.id, movie.title);
        });
    }

    card.addEventListener("click", () => {
        showMovieDetails(movie.id);
    });

    return card;
}

function displayMovies(movies, container) {
    if (!container) return;

    container.innerHTML = "";

    if (!movies || movies.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">✦</div>
                <h3>No movies found.</h3>
                <p>Try exploring another category.</p>
            </div>
        `;
        return;
    }

    movies.forEach(movie => {
        container.appendChild(createMovieCard(movie));
    });
}

// SEARCH

async function getRecommendations() {
    if (!movieInput || !message || !results) return;

    const query = movieInput.value.trim();

    if (!query) {
        message.textContent = "Please enter a movie name.";
        return;
    }

    const request = startLoading();

    message.textContent = "";
    results.innerHTML = "";

    try {
        const response = await fetch(
            `/api/search?query=${encodeURIComponent(query)}`
        );

        const movies = await response.json();

        if (!response.ok) {
            throw new Error(movies.error || "Search failed.");
        }

        const completed = await finishLoading(request);
        if (!completed) return;

        message.textContent = `Search results for "${query}"`;
        displayMovies(movies, results);

    } catch (error) {
        const completed = await finishLoading(request);

        if (completed) {
            message.textContent = error.message;
        }
    }
}

// SIMILAR MOVIES

async function findSimilar(movieId, movieTitle) {
    const request = startLoading();

    if (message) message.textContent = "";
    if (results) results.innerHTML = "";

    try {
        const response = await fetch(`/api/recommend/${movieId}`);
        const movies = await response.json();

        if (!response.ok) {
            throw new Error(
                movies.error || "Could not find recommendations."
            );
        }

        const completed = await finishLoading(request);
        if (!completed) return;

        if (message) {
            message.textContent = `Movies similar to "${movieTitle}"`;
        }

        displayMovies(movies, results);

    } catch (error) {
        const completed = await finishLoading(request);

        if (completed && message) {
            message.textContent = error.message;
        }
    }
}

// CAST

function renderCast(cast) {
    if (!Array.isArray(cast) || cast.length === 0) {
        return `
            <section class="cine-cast-section">
                <h3>Cast</h3>
                <p>Cast information is not available.</p>
            </section>
        `;
    }

    const castCards = cast.slice(0, 12).map(person => {
        const photo = person.profile_path
            ? CAST_IMAGE_URL + person.profile_path
            : "";

        return `
            <div class="cine-cast-card">
                ${
                    photo
                        ? `<img src="${photo}" alt="${escapeHTML(person.name)}" loading="lazy">`
                        : `<div class="cine-cast-placeholder">✦</div>`
                }
                <div class="cine-cast-info">
                    <strong>${escapeHTML(person.name || "Unknown")}</strong>
                    <span>${escapeHTML(person.character || "Cast")}</span>
                </div>
            </div>
        `;
    }).join("");

    return `
        <section class="cine-cast-section">
            <h3>Cast</h3>
            <div class="cine-cast-grid">${castCards}</div>
        </section>
    `;
}

// STREAMING PROVIDERS

function renderProviderCard(provider, availabilityLink) {
    const logo = provider.logo_path
        ? PROVIDER_IMAGE_URL + provider.logo_path
        : "";

    const name = escapeHTML(provider.provider_name || "Streaming service");
    const safeLink = safeExternalURL(availabilityLink);

    const content = `
        ${
            logo
                ? `<img src="${logo}" alt="" loading="lazy">`
                : `<span class="cine-provider-placeholder">▶</span>`
        }
        <span>${name}</span>
    `;

    if (safeLink) {
        return `
            <a class="cine-provider-card"
               href="${safeLink}"
               target="_blank"
               rel="noopener noreferrer">
                ${content}
            </a>
        `;
    }

    return `<div class="cine-provider-card">${content}</div>`;
}

function renderProviderCategory(title, providers, availabilityLink) {
    if (!Array.isArray(providers) || providers.length === 0) {
        return "";
    }

    return `
        <div class="cine-provider-group">
            <h4>${title}</h4>
            <div class="cine-provider-list">
                ${providers.map(provider =>
                    renderProviderCard(provider, availabilityLink)
                ).join("")}
            </div>
        </div>
    `;
}

function renderStreaming(providers) {
    const link = safeExternalURL(providers?.link);

    const categories = [
        renderProviderCategory("Stream", providers?.flatrate, link),
        renderProviderCategory("Free", providers?.free, link),
        renderProviderCategory("Free with ads", providers?.ads, link),
        renderProviderCategory("Rent", providers?.rent, link),
        renderProviderCategory("Buy", providers?.buy, link)
    ].join("");

    if (!categories) {
        return `
            <section class="cine-streaming-section">
                <h3>Where to Watch</h3>
                <p class="cine-stream-empty">
                    Streaming availability in India is not listed right now.
                    Check again later.
                </p>
            </section>
        `;
    }

    return `
        <section class="cine-streaming-section">
            <div class="cine-streaming-heading">
                <h3>Where to Watch</h3>
                <span class="cine-stream-region">INDIA</span>
            </div>

            <div class="cine-streaming-content">
                ${categories}
            </div>

            ${
                link
                    ? `<a class="cine-justwatch-link" href="${link}" target="_blank" rel="noopener noreferrer">See all availability on JustWatch ↗</a>`
                    : ""
            }

            <p class="cine-stream-credit">
                Streaming availability information provided by JustWatch.
                Availability may change.
            </p>
        </section>
    `;
}

// MOVIE DETAILS

async function showMovieDetails(movieId) {
    const request = startLoading();

    try {
        const response = await fetch(`/api/movie/${movieId}`);
        const movie = await response.json();

        if (!response.ok) {
            throw new Error(
                movie.error || "Could not load movie details."
            );
        }

        const completed = await finishLoading(request);
        if (!completed) return;

        const poster = movie.poster_path
            ? IMAGE_URL + movie.poster_path
            : "";

        const backdrop = movie.backdrop_path
            ? BACKDROP_URL + movie.backdrop_path
            : "";

        const genres = Array.isArray(movie.genres)
            ? movie.genres.map(genre =>
                `<span>${escapeHTML(genre.name)}</span>`
            ).join("")
            : "";

        const added = isInWatchlist(movie.id);
        const cast = movie.credits?.cast || [];
        const providers = movie.watch_providers || {};

        const language = movie.original_language
            ? movie.original_language.toUpperCase()
            : "Unknown";

        movieDetails.innerHTML = `
            <div class="cine-modal-overlay" id="movieModal">
                <div class="cine-modal cine-modal-upgraded">

                    <button class="close-details" id="closeDetails"
                        type="button" aria-label="Close">×</button>

                    ${
                        backdrop
                            ? `
                                <div class="cine-detail-backdrop"
                                     style="background-image: url('${backdrop}')">
                                    <div class="cine-backdrop-content">
                                        <p class="cine-modal-label">CINEFILE PRESENTS</p>
                                        <h2>${escapeHTML(movie.title || "Untitled")}</h2>
                                        <p class="cine-modal-rating">
                                            ⭐ ${Number(movie.vote_average || 0).toFixed(1)} / 10
                                        </p>
                                    </div>
                                </div>
                            `
                            : ""
                    }

                    <div class="cine-detail-main">

                        ${
                            poster
                                ? `<img class="cine-detail-poster" src="${poster}" alt="${escapeHTML(movie.title)}">`
                                : `<div class="cine-detail-poster cine-provider-placeholder">No poster</div>`
                        }

                        <div class="cine-detail-description">
                            ${
                                backdrop
                                    ? ""
                                    : `
                                        <p class="cine-modal-label">CINEFILE PRESENTS</p>
                                        <h2>${escapeHTML(movie.title || "Untitled")}</h2>
                                        <p class="cine-modal-rating">
                                            ⭐ ${Number(movie.vote_average || 0).toFixed(1)} / 10
                                        </p>
                                    `
                            }

                            <h3 class="cine-detail-overview">Storyline</h3>
                            <p>${escapeHTML(movie.overview || "No description available.")}</p>

                            <div class="cine-detail-genres">
                                ${genres}
                            </div>

                            <div class="cine-detail-facts">
                                <span><strong>Release:</strong> ${escapeHTML(movie.release_date || "Unknown")}</span>
                                <span><strong>Runtime:</strong> ${formatRuntime(movie.runtime)}</span>
                                <span><strong>Language:</strong> ${escapeHTML(language)}</span>
                            </div>

                            <div class="cine-detail-actions">
                                <button
                                    class="detail-similar-button"
                                    id="detailWatchlist"
                                    data-watchlist-id="${movie.id}"
                                    type="button"
                                >
                                    ${added ? "✓ Added to Watchlist" : "+ Add to Watchlist"}
                                </button>

                                <button
                                    class="detail-similar-button"
                                    id="detailSimilar"
                                    type="button"
                                >
                                    Find Similar Movies
                                </button>
                            </div>
                        </div>
                    </div>

                    ${renderCast(cast)}
                    ${renderStreaming(providers)}

                    <p class="cine-unofficial-note">
                        CineFile only displays streaming availability from listed providers.
                        We do not link to unofficial or pirated copies.
                    </p>
                </div>
            </div>
        `;

        document.getElementById("closeDetails").addEventListener("click", () => {
            activeRequest++;
            movieDetails.innerHTML = "";
        });

        document.getElementById("movieModal").addEventListener("click", event => {
            if (event.target.id === "movieModal") {
                activeRequest++;
                movieDetails.innerHTML = "";
            }
        });

        document.getElementById("detailWatchlist").addEventListener("click", () => {
            toggleWatchlist(movie);
            updateWatchlistButtons(movie.id);
        });

        document.getElementById("detailSimilar").addEventListener("click", () => {
            findSimilar(movie.id, movie.title);
        });

    } catch (error) {
        const completed = await finishLoading(request);

        if (completed && message) {
            message.textContent = error.message;
        }
    }
}

// TRENDING MOVIES

async function loadTrendingMovies() {
    if (!trendingMovies) return;

    try {
        const response = await fetch("/api/trending");
        const movies = await response.json();

        if (!response.ok) {
            throw new Error(movies.error || "Could not load trending movies.");
        }

        displayMovies(movies, trendingMovies);

    } catch (error) {
        trendingMovies.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">✦</div>
                <h3>Movies are taking a break.</h3>
                <p>${escapeHTML(error.message)}</p>
            </div>
        `;
    }
}

// GENRE DISCOVERY

async function loadGenres() {
    if (!genreButtons || !genreMessage) return;

    genreMessage.textContent = "Loading movie genres...";
    genreButtons.innerHTML = "";

    try {
        const response = await fetch("/api/genres");
        const genres = await response.json();

        if (!response.ok) {
            throw new Error(genres.error || "Could not load genres.");
        }

        if (!genres || genres.length === 0) {
            genreMessage.textContent = "No genres are available right now.";
            return;
        }

        genreMessage.textContent = "Choose a genre to explore movies.";

        genres.forEach(genre => {
            const button = document.createElement("button");

            button.className = "genre-button";
            button.textContent = genre.name;
            button.dataset.genreId = genre.id;
            button.type = "button";

            button.addEventListener("click", () => {
                selectGenre(genre.id, genre.name);
            });

            genreButtons.appendChild(button);
        });

    } catch (error) {
        genreMessage.textContent = error.message;
    }
}

async function selectGenre(genreId, genreName) {
    if (!genreMovies || !genreMessage || !genreButtons) return;

    selectedGenreId = genreId;

    document.querySelectorAll(".genre-button").forEach(button => {
        button.classList.toggle(
            "active",
            Number(button.dataset.genreId) === Number(genreId)
        );
    });

    genreMessage.textContent = `Finding the best ${genreName} movies...`;
    genreMovies.innerHTML = "";

    try {
        const response = await fetch(
            `/api/discover?genre_id=${encodeURIComponent(genreId)}`
        );

        const movies = await response.json();

        if (!response.ok) {
            throw new Error(movies.error || "Could not load these movies.");
        }

        if (Number(selectedGenreId) !== Number(genreId)) return;

        genreMessage.textContent = `${genreName} movies selected for you.`;
        displayMovies(movies, genreMovies);

    } catch (error) {
        if (Number(selectedGenreId) !== Number(genreId)) return;
        genreMessage.textContent = error.message;
    }
}

// KEYBOARD SUPPORT

if (movieInput) {
    movieInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            getRecommendations();
        }
    });
}

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && movieDetails) {
        activeRequest++;
        movieDetails.innerHTML = "";
    }
});

// STARTUP

renderWatchlist();
loadTrendingMovies();
loadGenres();
