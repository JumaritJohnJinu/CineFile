// ==========================================
// CINEFILE - MOVIE DISCOVERY
// ==========================================

const IMAGE_URL = "https://image.tmdb.org/t/p/w500";
const BACKDROP_URL = "https://image.tmdb.org/t/p/w1280";

const movieInput = document.getElementById("movieInput");
const results = document.getElementById("results");
const message = document.getElementById("message");
const trendingMovies = document.getElementById("trendingMovies");
const movieDetails = document.getElementById("movieDetails");

const MIN_LOADING_TIME = 1500;

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// ==========================================
// LOADING ANIMATION
// ==========================================

function showMovieLoading() {
    movieDetails.innerHTML = `
        <div class="cine-modal-overlay">
            <div class="cine-modal-loading">

                <div class="cine-loader"></div>

                <div class="huss-animation">
                    <span>HUSS</span>
                    <span>HUSS</span>
                    <span>HUSSS!</span>
                </div>

                <p>Preparing your cinematic experience...</p>

            </div>
        </div>
    `;

    const overlay = movieDetails.querySelector(".cine-modal-overlay");

    overlay.addEventListener("click", event => {
        if (event.target === overlay) {
            movieDetails.innerHTML = "";
        }
    });
}

async function waitForLoading(startTime) {
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, MIN_LOADING_TIME - elapsed);

    if (remaining > 0) {
        await new Promise(resolve => setTimeout(resolve, remaining));
    }
}

function loadingIsVisible() {
    return Boolean(
        movieDetails.querySelector(".cine-modal-loading")
    );
}

// ==========================================
// MOVIE CARDS
// ==========================================

function displayMovies(movies, container) {
    container.innerHTML = "";

    if (!movies || movies.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">✦</div>
                <h3>No movies found.</h3>
                <p>Try searching for another movie.</p>
            </div>
        `;
        return;
    }

    movies.forEach(movie => {
        const card = document.createElement("div");
        card.className = "movie-card";

        const poster = movie.poster_path
            ? IMAGE_URL + movie.poster_path
            : "";

        card.innerHTML = `
            ${
                poster
                ? `<img class="movie-poster"
                    src="${poster}"
                    alt="${escapeHTML(movie.title)} poster">`
                : `<div class="movie-poster">No poster available</div>`
            }

            <div class="movie-info">
                <h3>${escapeHTML(movie.title)}</h3>
                <p>⭐ ${Number(movie.vote_average || 0).toFixed(1)}</p>
                <p>${escapeHTML(movie.release_date || "Release date unavailable")}</p>

                <button class="similar-button">
                    Find Similar
                </button>
            </div>
        `;

        card.querySelector(".similar-button")
            .addEventListener("click", event => {
                event.stopPropagation();
                findSimilar(movie.id, movie.title);
            });

        card.addEventListener("click", () => {
            showMovieDetails(movie.id);
        });

        container.appendChild(card);
    });
}

// ==========================================
// SEARCH MOVIES
// ==========================================

async function getRecommendations() {
    const query = movieInput.value.trim();

    if (!query) {
        message.textContent = "Please enter a movie name.";
        return;
    }

    const loadingStarted = Date.now();

    showMovieLoading();

    results.innerHTML = "";
    message.textContent = "";

    try {
        const response = await fetch(
            `/api/search?query=${encodeURIComponent(query)}`
        );

        const movies = await response.json();

        if (!response.ok) {
            throw new Error(movies.error || "Search failed.");
        }

        await waitForLoading(loadingStarted);

        if (!loadingIsVisible()) {
            return;
        }

        movieDetails.innerHTML = "";

        message.textContent = `Search results for "${query}"`;
        displayMovies(movies, results);

    } catch (error) {
        await waitForLoading(loadingStarted);

        if (!loadingIsVisible()) {
            return;
        }

        movieDetails.innerHTML = "";
        message.textContent = error.message;
    }
}

// ==========================================
// FIND SIMILAR MOVIES
// ==========================================

async function findSimilar(movieId, movieTitle) {
    const loadingStarted = Date.now();

    showMovieLoading();

    results.innerHTML = "";
    message.textContent = "";

    try {
        const response = await fetch(`/api/recommend/${movieId}`);
        const movies = await response.json();

        if (!response.ok) {
            throw new Error(
                movies.error || "Could not find recommendations."
            );
        }

        await waitForLoading(loadingStarted);

        if (!loadingIsVisible()) {
            return;
        }

        movieDetails.innerHTML = "";

        message.textContent = `Movies similar to "${movieTitle}"`;
        displayMovies(movies, results);

        results.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        await waitForLoading(loadingStarted);

        if (!loadingIsVisible()) {
            return;
        }

        movieDetails.innerHTML = "";
        message.textContent = error.message;
    }
}

// ==========================================
// TRENDING MOVIES
// ==========================================

async function loadTrendingMovies() {
    try {
        const response = await fetch("/api/trending");
        const movies = await response.json();

        if (!response.ok) {
            throw new Error("Could not load trending movies.");
        }

        displayMovies(movies, trendingMovies);

    } catch (error) {
        trendingMovies.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">✦</div>
                <h3>Trending movies unavailable.</h3>
                <p>Please refresh the page and try again.</p>
            </div>
        `;
    }
}

// ==========================================
// MOVIE DETAILS POPUP
// ==========================================

async function showMovieDetails(movieId) {
    const loadingStarted = Date.now();

    showMovieLoading();

    try {
        const response = await fetch(`/api/movie/${movieId}`);
        const movie = await response.json();

        if (!response.ok) {
            throw new Error(
                movie.error || "Unable to load movie details."
            );
        }

        await waitForLoading(loadingStarted);

        if (!loadingIsVisible()) {
            return;
        }

        const backdrop = movie.backdrop_path
            ? BACKDROP_URL + movie.backdrop_path
            : "";

        const poster = movie.poster_path
            ? IMAGE_URL + movie.poster_path
            : "";

        const genres = movie.genres
            ? movie.genres.map(genre => genre.name).join(" • ")
            : "Not available";

        movieDetails.innerHTML = `
            <div class="cine-modal-overlay">

                <section class="cine-modal">

                    ${
                        backdrop
                        ? `<div class="cine-modal-backdrop"
                            style="background-image: url('${backdrop}')"></div>`
                        : ""
                    }

                    <button class="close-details" aria-label="Close">
                        &times;
                    </button>

                    <div class="cine-modal-content">

                        ${
                            poster
                            ? `<img class="cine-modal-poster"
                                src="${poster}"
                                alt="${escapeHTML(movie.title)} poster">`
                            : ""
                        }

                        <div class="cine-modal-info">

                            <span class="cine-modal-label">
                                CINEFILE PRESENTS
                            </span>

                            <h2>${escapeHTML(movie.title)}</h2>

                            <div class="cine-modal-rating">
                                <span>
                                    ★ ${Number(movie.vote_average || 0).toFixed(1)} / 10
                                </span>

                                <span>
                                    ${escapeHTML(movie.release_date || "Release date unavailable")}
                                </span>
                            </div>

                            <p class="cine-modal-genres">
                                ${escapeHTML(genres)}
                            </p>

                            <div class="cine-modal-facts">
                                <span>⏱ ${movie.runtime || "N/A"} min</span>

                                <span>
                                    🌐 ${escapeHTML(movie.original_language || "N/A").toUpperCase()}
                                </span>
                            </div>

                            <h3>THE STORY</h3>

                            <p class="cine-modal-overview">
                                ${escapeHTML(movie.overview || "No description available.")}
                            </p>

                            <button class="detail-similar-button">
                                ✦ Find Similar Movies
                            </button>

                        </div>
                    </div>
                </section>
            </div>
        `;

        const modalOverlay = movieDetails.querySelector(".cine-modal-overlay");

        modalOverlay.addEventListener("click", event => {
            if (event.target === modalOverlay) {
                movieDetails.innerHTML = "";
            }
        });

        movieDetails
            .querySelector(".close-details")
            .addEventListener("click", () => {
                movieDetails.innerHTML = "";
            });

        movieDetails
            .querySelector(".detail-similar-button")
            .addEventListener("click", () => {
                findSimilar(movie.id, movie.title);
            });

    } catch (error) {
        await waitForLoading(loadingStarted);

        if (!loadingIsVisible()) {
            return;
        }

        movieDetails.innerHTML = `
            <div class="cine-modal-overlay">
                <div class="cine-modal-loading">
                    <p class="movie-error">${escapeHTML(error.message)}</p>
                    <button class="close-details">Close</button>
                </div>
            </div>
        `;

        movieDetails
            .querySelector(".close-details")
            .addEventListener("click", () => {
                movieDetails.innerHTML = "";
            });
    }
}

// ==========================================
// ESCAPE KEY CLOSES THE POPUP
// ==========================================

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        movieDetails.innerHTML = "";
    }
});

// ==========================================
// ENTER KEY SEARCH
// ==========================================

movieInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        getRecommendations();
    }
});

// ==========================================
// START CINEFILE
// ==========================================

loadTrendingMovies();
