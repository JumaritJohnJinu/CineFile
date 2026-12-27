
const IMAGE_URL = "https://image.tmdb.org/t/p/w500";
const MIN_LOADING_TIME = 1800;

const movieInput = document.getElementById("movieInput");
const results = document.getElementById("results");
const message = document.getElementById("message");
const trendingMovies = document.getElementById("trendingMovies");
const movieDetails = document.getElementById("movieDetails");

let activeRequest = 0;

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function showMovieLoading() {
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
    const loader = movieDetails.querySelector(".cine-modal-loading");

    if (loader) {
        loader.remove();
    }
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

    if (request.id !== activeRequest) {
        return false;
    }

    hideMovieLoading();
    return true;
}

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
                    ? `<img class="movie-poster" src="${poster}" alt="${escapeHTML(movie.title)}">`
                    : `<div class="movie-poster">No poster</div>`
            }

            <div class="movie-info">
                <h3>${escapeHTML(movie.title)}</h3>
                <p>⭐ ${Number(movie.vote_average || 0).toFixed(1)}</p>
                <p>${escapeHTML(movie.release_date || "Release date unavailable")}</p>
                <button class="similar-button">Find Similar</button>
            </div>
        `;

        card.querySelector(".similar-button").addEventListener("click", event => {
            event.stopPropagation();
            findSimilar(movie.id, movie.title);
        });

        card.addEventListener("click", () => {
            showMovieDetails(movie.id);
        });

        container.appendChild(card);
    });
}

async function getRecommendations() {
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

async function findSimilar(movieId, movieTitle) {
    const request = startLoading();

    message.textContent = "";
    results.innerHTML = "";

    try {
        const response = await fetch(`/api/recommend/${movieId}`);
        const movies = await response.json();

        if (!response.ok) {
            throw new Error(movies.error || "Could not find recommendations.");
        }

        const completed = await finishLoading(request);

        if (!completed) return;

        message.textContent = `Movies similar to "${movieTitle}"`;
        displayMovies(movies, results);

    } catch (error) {
        const completed = await finishLoading(request);

        if (completed) {
            message.textContent = error.message;
        }
    }
}

async function showMovieDetails(movieId) {
    const request = startLoading();

    try {
        const response = await fetch(`/api/movie/${movieId}`);
        const movie = await response.json();

        if (!response.ok) {
            throw new Error(movie.error || "Could not load movie details.");
        }

        const completed = await finishLoading(request);

        if (!completed) return;

        const poster = movie.poster_path
            ? IMAGE_URL + movie.poster_path
            : "";

        const genres = movie.genres
            ? movie.genres.map(genre => escapeHTML(genre.name)).join(" • ")
            : "Not available";

        movieDetails.innerHTML = `
            <div class="cine-modal-overlay" id="movieModal">
                <div class="cine-modal">

                    <button class="close-details" id="closeDetails">×</button>

                    ${
                        poster
                            ? `<img class="cine-modal-poster" src="${poster}" alt="${escapeHTML(movie.title)}">`
                            : `<div class="cine-modal-poster"></div>`
                    }

                    <div class="cine-modal-info">
                        <p class="cine-modal-label">CINEFILE PRESENTS</p>

                        <h2>${escapeHTML(movie.title)}</h2>

                        <p class="cine-modal-rating">
                            ⭐ ${Number(movie.vote_average || 0).toFixed(1)} / 10
                        </p>

                        <p class="cine-modal-genres">${genres}</p>

                        <p class="cine-modal-facts">
                            Release date: ${escapeHTML(movie.release_date || "Unknown")}
                            <br>
                            Runtime: ${movie.runtime ? movie.runtime + " minutes" : "Unknown"}
                        </p>

                        <p class="cine-modal-overview">
                            ${escapeHTML(movie.overview || "No description available.")}
                        </p>

                        <button class="detail-similar-button" id="detailSimilar">
                            Find Similar Movies
                        </button>
                    </div>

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

        document.getElementById("detailSimilar").addEventListener("click", () => {
            findSimilar(movie.id, movie.title);
        });

    } catch (error) {
        const completed = await finishLoading(request);

        if (completed) {
            message.textContent = error.message;
        }
    }
}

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
                <h3>Trending movies unavailable.</h3>
                <p>Please try again later.</p>
            </div>
        `;
    }
}

movieInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        getRecommendations();
    }
});

loadTrendingMovies();
