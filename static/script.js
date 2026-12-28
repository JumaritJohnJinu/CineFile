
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

// AI TASTE MATCHER ELEMENTS

const tasteMovieInput = document.getElementById("tasteMovieInput");
const tasteSearchButton = document.getElementById("tasteSearchButton");
const tasteSearchMessage = document.getElementById("tasteSearchMessage");
const tasteSearchResults = document.getElementById("tasteSearchResults");
const tasteSelectedCount = document.getElementById("tasteSelectedCount");
const tasteSelectedMovies = document.getElementById("tasteSelectedMovies");
const analyseTasteButton = document.getElementById("analyseTasteButton");
const tasteAnalysisMessage = document.getElementById("tasteAnalysisMessage");
const tasteResults = document.getElementById("tasteResults");

let activeRequest = 0;
let selectedGenreId = null;
let selectedTasteMovies = [];
let tasteSearchRequest = 0;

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
            <button class="similar-button watchlist-toggle"
                data-watchlist-id="${movie.id}" type="button">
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

    card.addEventListener("click", () => showMovieDetails(movie.id));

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

// STREAMING PROVIDER LINKS

function getProviderSearchURL(providerName, movieTitle, fallbackLink) {
    const name = String(providerName || "").toLowerCase();
    const query = encodeURIComponent(movieTitle || "");

    const providerSearches = [
        {
            match: ["netflix"],
            url: `https://www.netflix.com/search?q=${query}`
        },
        {
            match: ["prime video", "amazon prime"],
            url: `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${query}`
        },
        {
            match: ["youtube"],
            url: `https://www.youtube.com/results?search_query=${query}`
        },
        {
            match: ["amazon mx player", "mx player"],
            url: `https://www.mxplayer.in/search?query=${query}`
        },
        {
            match: ["jiohotstar", "hotstar"],
            url: `https://www.hotstar.com/in/search?q=${query}`
        },
        {
            match: ["sonyliv"],
            url: `https://www.sonyliv.com/search?q=${query}`
        },
        {
            match: ["zee5"],
            url: `https://www.zee5.com/search?q=${query}`
        },
        {
            match: ["apple tv"],
            url: `https://tv.apple.com/search?term=${query}`
        },
        {
            match: ["aha"],
            url: `https://www.aha.video/search?query=${query}`
        },
        {
            match: ["lionsgate play"],
            url: `https://www.lionsgateplay.com/`
        }
    ];

    for (const service of providerSearches) {
        if (service.match.some(term => name.includes(term))) {
            return service.url;
        }
    }

    return safeExternalURL(fallbackLink);
}

function renderProviderCard(provider, movieTitle, fallbackLink) {
    const logo = provider.logo_path
        ? PROVIDER_IMAGE_URL + provider.logo_path
        : "";

    const name = escapeHTML(provider.provider_name || "Streaming service");

    const link = getProviderSearchURL(
        provider.provider_name,
        movieTitle,
        fallbackLink
    );

    const content = `
        ${
            logo
                ? `<img src="${logo}" alt="${name}" loading="lazy">`
                : `<span class="cine-provider-placeholder">▶</span>`
        }
        <span>${name}</span>
        <span class="cine-provider-arrow">↗</span>
    `;

    if (link) {
        return `
            <a class="cine-provider-card"
               href="${link}"
               target="_blank"
               rel="noopener noreferrer"
               title="Search ${name} for ${escapeHTML(movieTitle)}">
                ${content}
            </a>
        `;
    }

    return `<div class="cine-provider-card">${content}</div>`;
}

function renderProviderCategory(title, providers, movieTitle, fallbackLink) {
    if (!Array.isArray(providers) || providers.length === 0) {
        return "";
    }

    const uniqueProviders = [];
    const seen = new Set();

    providers.forEach(provider => {
        if (!provider || !provider.provider_name) return;

        const key = provider.provider_id || provider.provider_name;

        if (!seen.has(key)) {
            seen.add(key);
            uniqueProviders.push(provider);
        }
    });

    if (uniqueProviders.length === 0) return "";

    return `
        <div class="cine-provider-group">
            <h4>${title}</h4>
            <div class="cine-provider-list">
                ${uniqueProviders.map(provider =>
                    renderProviderCard(provider, movieTitle, fallbackLink)
                ).join("")}
            </div>
        </div>
    `;
}

function addStreamingStyles() {
    if (document.getElementById("cinefile-streaming-styles")) return;

    const style = document.createElement("style");
    style.id = "cinefile-streaming-styles";

    style.textContent = `
        .cine-provider-card {
            text-decoration: none;
            cursor: pointer;
            transition: transform .2s ease, border-color .2s ease;
        }

        a.cine-provider-card:hover {
            transform: translateY(-3px);
            border-color: #a78bfa;
        }

        .cine-provider-card img {
            width: 42px;
            height: 42px;
            border-radius: 10px;
            object-fit: cover;
            flex-shrink: 0;
        }

        .cine-provider-arrow {
            margin-left: auto;
            color: #a78bfa;
        }

        .cine-provider-group h4 {
            margin-bottom: 14px;
        }

        .cine-provider-group {
            margin-bottom: 25px;
        }

        .cine-streaming-content {
            display: grid;
            gap: 12px;
        }

        .cine-stream-region {
            color: #a78bfa;
        }

        .cine-provider-placeholder {
            width: 42px;
            height: 42px;
            display: grid;
            place-items: center;
            border-radius: 10px;
            background: rgba(139,92,246,.2);
        }
    `;

    document.head.appendChild(style);
}

// FREE AND PAID STREAMING

function renderStreaming(providers, movieTitle) {
    addStreamingStyles();

    const link = safeExternalURL(providers?.link);

    const freeProviders = [
        ...(providers?.free || []),
        ...(providers?.ads || [])
    ];

    const paidProviders = providers?.flatrate || [];

    const categories = [
        renderProviderCategory(
            "🟢 Free to Watch",
            freeProviders,
            movieTitle,
            link
        ),
        renderProviderCategory(
            "🔵 Paid Subscription",
            paidProviders,
            movieTitle,
            link
        )
    ].join("");

    if (!categories) {
        return `
            <section class="cine-streaming-section">
                <h3>Where to Watch</h3>
                <p class="cine-stream-empty">
                    No free or subscription streaming options are currently
                    listed for this movie in India.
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
                    ? `<a class="cine-justwatch-link"
                         href="${link}"
                         target="_blank"
                         rel="noopener noreferrer">
                         See all availability on JustWatch ↗
                       </a>`
                    : ""
            }

            <p class="cine-stream-credit">
                Free and subscription streaming information provided by
                JustWatch. Provider icons open the relevant service search
                where supported. Availability may change.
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
                    ${renderStreaming(providers, movie.title)}

                    <p class="cine-unofficial-note">
                        CineFile displays streaming availability from listed
                        providers. We do not host or stream movies.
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

// ==========================================
// CINEFILE AI TASTE MATCHER
// ==========================================

function addTasteMatcherStyles() {
    if (document.getElementById("cinefile-taste-styles")) return;

    const style = document.createElement("style");
    style.id = "cinefile-taste-styles";

    style.textContent = `
        .taste-search-grid,
        .taste-selected-grid,
        .taste-recommendation-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
            gap: 18px;
            margin-top: 20px;
        }

        .taste-movie-card {
            background: rgba(255,255,255,.045);
            border: 1px solid rgba(167,139,250,.18);
            border-radius: 14px;
            padding: 10px;
            overflow: hidden;
            transition: transform .2s ease, border-color .2s ease;
        }

        .taste-movie-card:hover {
            transform: translateY(-4px);
            border-color: #a78bfa;
        }

        .taste-movie-card img {
            width: 100%;
            aspect-ratio: 2 / 3;
            object-fit: cover;
            border-radius: 9px;
            display: block;
            background: rgba(255,255,255,.06);
        }

        .taste-movie-card h4 {
            margin: 10px 0 5px;
            font-size: 14px;
            line-height: 1.4;
        }

        .taste-movie-card p {
            font-size: 12px;
            opacity: .75;
            margin: 5px 0 10px;
        }

        .taste-action-button {
            width: 100%;
            padding: 9px 10px;
            border: 0;
            border-radius: 8px;
            background: #7650c9;
            color: white;
            cursor: pointer;
            font-weight: 600;
            margin-top: 5px;
        }

        .taste-action-button:hover {
            background: #926be6;
        }

        .taste-action-button:disabled {
            opacity: .55;
            cursor: not-allowed;
        }

        .taste-remove-button {
            background: rgba(239,68,68,.15);
            color: #fca5a5;
        }

        .taste-reason {
            font-size: 13px;
            line-height: 1.6;
            opacity: .85;
            margin-top: 10px;
        }

        .taste-profile-box {
            background: rgba(139,92,246,.1);
            border: 1px solid rgba(167,139,250,.3);
            border-radius: 15px;
            padding: 20px;
            margin: 20px 0;
        }

        .taste-profile-box h3 {
            margin-top: 0;
        }

        .taste-chip-list {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-top: 10px;
        }

        .taste-chip {
            display: inline-block;
            padding: 7px 12px;
            border-radius: 20px;
            background: rgba(167,139,250,.17);
            border: 1px solid rgba(167,139,250,.25);
            font-size: 12px;
        }

        .taste-section-heading {
            margin-top: 25px;
        }

        .taste-empty-poster {
            aspect-ratio: 2 / 3;
            display: grid;
            place-items: center;
            border-radius: 9px;
            background: rgba(139,92,246,.12);
            color: #c4b5fd;
        }

        @media (max-width: 480px) {
            .taste-search-grid,
            .taste-selected-grid,
            .taste-recommendation-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 12px;
            }
        }
    `;

    document.head.appendChild(style);
}

function renderTasteSelectedMovies() {
    if (!tasteSelectedMovies || !tasteSelectedCount) return;

    tasteSelectedMovies.innerHTML = "";

    tasteSelectedCount.textContent =
        `${selectedTasteMovies.length} / 10 movies selected`;

    if (selectedTasteMovies.length === 0) {
        tasteSelectedMovies.innerHTML = `
            <p class="taste-empty-message">
                Your selected movies will appear here.
            </p>
        `;
    }

    selectedTasteMovies.forEach(movie => {
        const card = document.createElement("div");
        card.className = "taste-movie-card";

        const poster = movie.poster_path
            ? IMAGE_URL + movie.poster_path
            : "";

        card.innerHTML = `
            ${
                poster
                    ? `<img src="${poster}" alt="${escapeHTML(movie.title)}" loading="lazy">`
                    : `<div class="taste-empty-poster">No poster</div>`
            }
            <h4>${escapeHTML(movie.title)}</h4>
            <p>⭐ ${Number(movie.vote_average || 0).toFixed(1)}</p>
            <button class="taste-action-button taste-remove-button" type="button">
                Remove
            </button>
        `;

        card.querySelector("button").addEventListener("click", () => {
            selectedTasteMovies = selectedTasteMovies.filter(
                item => item.id !== movie.id
            );

            renderTasteSelectedMovies();
            renderTasteSearchResults();
        });

        tasteSelectedMovies.appendChild(card);
    });

    if (analyseTasteButton) {
        analyseTasteButton.disabled = selectedTasteMovies.length < 3;
    }
}

function renderTasteSearchResults(movies) {
    if (!tasteSearchResults) return;

    if (movies) {
        tasteSearchResults.dataset.movies = JSON.stringify(movies);
    }

    let searchMovies = [];

    try {
        searchMovies = JSON.parse(tasteSearchResults.dataset.movies || "[]");
    } catch {
        searchMovies = [];
    }

    tasteSearchResults.innerHTML = "";

    if (!searchMovies.length) return;

    const grid = document.createElement("div");
    grid.className = "taste-search-grid";

    searchMovies.forEach(movie => {
        const alreadySelected = selectedTasteMovies.some(
            item => item.id === movie.id
        );

        const card = document.createElement("div");
        card.className = "taste-movie-card";

        const poster = movie.poster_path
            ? IMAGE_URL + movie.poster_path
            : "";

        card.innerHTML = `
            ${
                poster
                    ? `<img src="${poster}" alt="${escapeHTML(movie.title)}" loading="lazy">`
                    : `<div class="taste-empty-poster">No poster</div>`
            }
            <h4>${escapeHTML(movie.title || "Untitled")}</h4>
            <p>⭐ ${Number(movie.vote_average || 0).toFixed(1)}
                · ${escapeHTML((movie.release_date || "").slice(0, 4) || "Unknown")}
            </p>
            <button class="taste-action-button" type="button"
                ${alreadySelected || selectedTasteMovies.length >= 10 ? "disabled" : ""}>
                ${
                    alreadySelected
                        ? "✓ Selected"
                        : selectedTasteMovies.length >= 10
                            ? "Maximum reached"
                            : "+ Add Movie"
                }
            </button>
        `;

        card.querySelector("button").addEventListener("click", () => {
            addTasteMovie(movie);
        });

        grid.appendChild(card);
    });

    tasteSearchResults.appendChild(grid);
}

function addTasteMovie(movie) {
    if (!movie || !movie.id) return;

    if (selectedTasteMovies.some(item => item.id === movie.id)) {
        return;
    }

    if (selectedTasteMovies.length >= 10) {
        if (tasteSearchMessage) {
            tasteSearchMessage.textContent =
                "You can select a maximum of 10 movies.";
        }
        return;
    }

    selectedTasteMovies.push({
        id: movie.id,
        title: movie.title || "Untitled",
        poster_path: movie.poster_path || null,
        release_date: movie.release_date || "",
        vote_average: movie.vote_average || 0
    });

    if (tasteSearchMessage) {
        tasteSearchMessage.textContent =
            `${movie.title} added to your selection.`;
    }

    renderTasteSelectedMovies();
    renderTasteSearchResults();
}

async function searchTasteMovies() {
    if (!tasteMovieInput || !tasteSearchResults) return;

    const query = tasteMovieInput.value.trim();

    if (!query) {
        if (tasteSearchMessage) {
            tasteSearchMessage.textContent = "Enter a movie name to search.";
        }
        return;
    }

    const requestId = ++tasteSearchRequest;

    if (tasteSearchButton) {
        tasteSearchButton.disabled = true;
    }

    if (tasteSearchMessage) {
        tasteSearchMessage.textContent = "Searching movies...";
    }

    tasteSearchResults.innerHTML = "";

    try {
        const response = await fetch(
            `/api/search?query=${encodeURIComponent(query)}`
        );

        const movies = await response.json();

        if (!response.ok) {
            throw new Error(movies.error || "Movie search failed.");
        }

        if (requestId !== tasteSearchRequest) return;

        if (!Array.isArray(movies) || movies.length === 0) {
            tasteSearchMessage.textContent =
                "No movies found. Try another title.";
            return;
        }

        tasteSearchMessage.textContent =
            `Found ${movies.length} movies. Select the ones you love.`;

        renderTasteSearchResults(movies);

    } catch (error) {
        if (requestId === tasteSearchRequest && tasteSearchMessage) {
            tasteSearchMessage.textContent = error.message;
        }
    } finally {
        if (requestId === tasteSearchRequest && tasteSearchButton) {
            tasteSearchButton.disabled = false;
        }
    }
}

function renderTasteRecommendations(data) {
    if (!tasteResults) return;

    const summary =
        data.taste_summary ||
        data.summary ||
        "Your movie preferences have been analysed.";

    const genres = Array.isArray(data.preferred_genres)
        ? data.preferred_genres
        : [];

    const themes = Array.isArray(data.themes)
        ? data.themes
        : [];

    const recommendations = Array.isArray(data.recommendations)
        ? data.recommendations
        : [];

    tasteResults.innerHTML = `
        <div class="taste-profile-box">
            <h3>✦ Your Movie Taste Profile</h3>
            <p>${escapeHTML(summary)}</p>

            ${
                genres.length
                    ? `
                        <h4>Genres you may enjoy</h4>
                        <div class="taste-chip-list">
                            ${genres.map(genre =>
                                `<span class="taste-chip">${escapeHTML(genre)}</span>`
                            ).join("")}
                        </div>
                    `
                    : ""
            }

            ${
                themes.length
                    ? `
                        <h4>Stories and themes you like</h4>
                        <div class="taste-chip-list">
                            ${themes.map(theme =>
                                `<span class="taste-chip">${escapeHTML(theme)}</span>`
                            ).join("")}
                        </div>
                    `
                    : ""
            }
        </div>

        <h3 class="taste-section-heading">Your Personalised Recommendations</h3>

        <div class="taste-recommendation-grid" id="tasteRecommendationGrid"></div>
    `;

    const grid = document.getElementById("tasteRecommendationGrid");

    if (!recommendations.length) {
        grid.innerHTML = `
            <p>No recommendations were returned. Please try again.</p>
        `;
        return;
    }

    recommendations.forEach(movie => {
        const card = document.createElement("div");
        card.className = "taste-movie-card";

        const poster = movie.poster_path
            ? IMAGE_URL + movie.poster_path
            : "";

        card.innerHTML = `
            ${
                poster
                    ? `<img src="${poster}" alt="${escapeHTML(movie.title)}" loading="lazy">`
                    : `<div class="taste-empty-poster">No poster</div>`
            }

            <h4>${escapeHTML(movie.title || "Untitled")}</h4>

            <p>
                ⭐ ${Number(movie.vote_average || 0).toFixed(1)}
                · ${escapeHTML((movie.release_date || "").slice(0, 4) || "Unknown")}
            </p>

            <div class="taste-reason">
                <strong>Why AI picked this:</strong>
                <p>${escapeHTML(movie.ai_reason || "This movie matches your selected preferences.")}</p>
            </div>

            <button class="taste-action-button taste-watchlist-button" type="button">
                ${isInWatchlist(movie.id) ? "✓ Added to Watchlist" : "+ Add to Watchlist"}
            </button>

            <button class="taste-action-button taste-details-button" type="button">
                View Movie Details
            </button>
        `;

        card.querySelector(".taste-watchlist-button")
            .addEventListener("click", event => {
                event.stopPropagation();
                toggleWatchlist(movie);

                event.currentTarget.textContent = isInWatchlist(movie.id)
                    ? "✓ Added to Watchlist"
                    : "+ Add to Watchlist";
            });

        card.querySelector(".taste-details-button")
            .addEventListener("click", () => {
                showMovieDetails(movie.id);
            });

        card.addEventListener("click", () => {
            showMovieDetails(movie.id);
        });

        grid.appendChild(card);
    });
}

async function analyseMovieTaste() {
    if (selectedTasteMovies.length < 3) {
        if (tasteAnalysisMessage) {
            tasteAnalysisMessage.textContent =
                "Please select at least 3 movies before analysing.";
        }
        return;
    }

    if (tasteAnalysisMessage) {
        tasteAnalysisMessage.textContent =
            "✦ AI is studying your movie taste. This may take a little while...";
    }

    if (tasteResults) {
        tasteResults.innerHTML = "";
    }

    if (analyseTasteButton) {
        analyseTasteButton.disabled = true;
        analyseTasteButton.textContent = "Analysing Your Taste...";
    }

    try {
        const response = await fetch("/api/ai-taste", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                movie_ids: selectedTasteMovies.map(movie => movie.id)
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "AI could not analyse your movie taste."
            );
        }

        renderTasteRecommendations(data);

        if (tasteAnalysisMessage) {
            tasteAnalysisMessage.textContent =
                "Your personalised movie recommendations are ready!";
        }

        if (tasteResults) {
            tasteResults.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }

    } catch (error) {
        if (tasteAnalysisMessage) {
            tasteAnalysisMessage.textContent =
                `Something went wrong: ${error.message}`;
        }
    } finally {
        if (analyseTasteButton) {
            analyseTasteButton.disabled = selectedTasteMovies.length < 3;
            analyseTasteButton.textContent = "Analyse My Movie Taste ✦";
        }
    }
}

function setupTasteMatcher() {
    addTasteMatcherStyles();

    if (!tasteMovieInput || !tasteSearchButton) return;

    renderTasteSelectedMovies();

    tasteSearchButton.addEventListener("click", searchTasteMovies);

    tasteMovieInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            searchTasteMovies();
        }
    });

    if (analyseTasteButton) {
        analyseTasteButton.addEventListener("click", analyseMovieTaste);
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
setupTasteMatcher();
