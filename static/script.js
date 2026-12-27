
// ==========================================
// CINEFILE - MAIN JAVASCRIPT
// ==========================================

const IMAGE_URL = "https://image.tmdb.org/t/p/w500";
const BACKDROP_URL = "https://image.tmdb.org/t/p/w1280";

const movieInput = document.getElementById("movieInput");
const results = document.getElementById("results");
const message = document.getElementById("message");
const trendingMovies = document.getElementById("trendingMovies");
const movieDetails = document.getElementById("movieDetails");

// ==========================================
// DISPLAY MOVIE CARDS
// ==========================================

function displayMovies(movies, container) {
    container.innerHTML = "";

    if (!movies || movies.length === 0) {
        container.innerHTML = "<p>No movies found.</p>";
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
                ? `<img class="movie-poster" src="${poster}" alt="Movie poster">`
                : `<div class="movie-poster">No poster available</div>`
            }

            <div class="movie-info">
                <h3>${movie.title}</h3>
                <p>⭐ ${movie.vote_average?.toFixed(1) || "N/A"}</p>
                <p>${movie.release_date || "Release date unavailable"}</p>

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

    message.textContent = "Searching movies...";
    results.innerHTML = "";
    movieDetails.innerHTML = "";

    try {
        const response = await fetch(
            `/api/search?query=${encodeURIComponent(query)}`
        );

        const movies = await response.json();

        if (!response.ok) {
            throw new Error(movies.error || "Search failed.");
        }

        message.textContent = `Search results for "${query}"`;
        displayMovies(movies, results);

    } catch (error) {
        message.textContent = error.message;
    }
}

// ==========================================
// FIND SIMILAR MOVIES
// ==========================================

async function findSimilar(movieId, movieTitle) {
    message.textContent = `Finding movies similar to ${movieTitle}...`;

    results.innerHTML = "";
    movieDetails.innerHTML = "";

    try {
        const response = await fetch(
            `/api/recommend/${movieId}`
        );

        const movies = await response.json();

        if (!response.ok) {
            throw new Error(
                movies.error || "Could not find recommendations."
            );
        }

        message.textContent = `Movies similar to "${movieTitle}"`;
        displayMovies(movies, results);

        results.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        message.textContent = error.message;
    }
}

// ==========================================
// LOAD TRENDING MOVIES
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
        trendingMovies.innerHTML =
            "<p>Trending movies could not be loaded.</p>";
    }
}

// ==========================================
// MOVIE DETAILS
// ==========================================

async function showMovieDetails(movieId) {
    movieDetails.innerHTML = "<p>Loading movie details...</p>";

    movieDetails.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    try {
        const response = await fetch(`/api/movie/${movieId}`);
        const movie = await response.json();

        if (!response.ok) {
            throw new Error(
                movie.error || "Unable to load movie details."
            );
        }

        const backdrop = movie.backdrop_path
            ? BACKDROP_URL + movie.backdrop_path
            : "";

        const genres = movie.genres
            ? movie.genres.map(genre => genre.name).join(", ")
            : "Not available";

        movieDetails.innerHTML = `
            <div class="detail-card">

                ${
                    backdrop
                    ? `<img class="detail-backdrop"
                        src="${backdrop}"
                        alt="Movie backdrop">`
                    : ""
                }

                <div class="detail-content">

                    <h2>${movie.title}</h2>

                    <p class="detail-rating">
                        ⭐ ${movie.vote_average?.toFixed(1) || "N/A"} / 10
                    </p>

                    <p>
                        <strong>Release date:</strong>
                        ${movie.release_date || "Unknown"}
                    </p>

                    <p>
                        <strong>Runtime:</strong>
                        ${movie.runtime || "Unknown"} minutes
                    </p>

                    <p>
                        <strong>Genres:</strong> ${genres}
                    </p>

                    <p>
                        <strong>Language:</strong>
                        ${movie.original_language || "Unknown"}
                    </p>

                    <h3>Movie Overview</h3>

                    <p class="detail-overview">
                        ${movie.overview || "No description available."}
                    </p>

                    <button class="detail-similar-button">
                        Find Similar Movies
                    </button>

                </div>
            </div>
        `;

        // Find Similar button inside movie details
        movieDetails
            .querySelector(".detail-similar-button")
            .addEventListener("click", () => {
                findSimilar(movie.id, movie.title);
            });

    } catch (error) {
        movieDetails.innerHTML = `<p>${error.message}</p>`;
    }
}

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
