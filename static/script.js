
const IMAGE_URL = "https://image.tmdb.org/t/p/w500";

const movieInput = document.getElementById("movieInput");
const results = document.getElementById("results");
const message = document.getElementById("message");
const trendingMovies = document.getElementById("trendingMovies");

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
            ${poster
                ? `<img class="movie-poster" src="${poster}" alt="${movie.title}">`
                : `<div class="movie-poster">No poster</div>`
            }
            <div class="movie-info">
                <h3>${movie.title}</h3>
                <p>⭐ ${movie.vote_average?.toFixed(1) || "N/A"}</p>
                <p>${movie.release_date || "Release date unavailable"}</p>
                <button class="similar-button">Find Similar</button>
            </div>
        `;

        card.querySelector(".similar-button").addEventListener("click", () => {
            findSimilar(movie.id, movie.title);
        });
        
card.addEventListener("click", (event) => {
    if (event.target.closest(".similar-button")) {
        return;
    }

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

    message.textContent = "Searching movies...";
    results.innerHTML = "";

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

async function findSimilar(movieId, movieTitle) {
    message.textContent = `Finding movies similar to ${movieTitle}...`;
    results.innerHTML = "";

    try {
        const response = await fetch(`/api/recommend/${movieId}`);
        const movies = await response.json();

        if (!response.ok) {
            throw new Error(movies.error || "Could not find recommendations.");
        }

        message.textContent = `Movies similar to "${movieTitle}"`;
        displayMovies(movies, results);

    } catch (error) {
        message.textContent = error.message;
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
        trendingMovies.innerHTML = "<p>Trending movies could not be loaded.</p>";
    }
}

movieInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        getRecommendations();
    }
});

loadTrendingMovies();
