
async function getRecommendations() {
    const input = document.getElementById("movieInput");
    const results = document.getElementById("results");
    const message = document.getElementById("message");

    const movieName = input.value.trim();

    if (!movieName) {
        message.textContent = "Please enter a movie name!";
        results.innerHTML = "";
        return;
    }

    message.textContent = "Finding your movies...";
    results.innerHTML = "";

    try {
        const response = await fetch(
            `/api/recommend?movie=${encodeURIComponent(movieName)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error);
        }

        if (data.length === 0) {
            message.textContent = "No similar movies found.";
            return;
        }

        message.textContent = "Movies you might love based on " + movieName;

        data.forEach(movie => {
            const card = document.createElement("div");
            card.className = "movie-card";

            const title = document.createElement("h3");
            title.textContent = movie.title;

            const genre = document.createElement("p");
            genre.textContent = "Genre: " + movie.genre;

            const description = document.createElement("p");
            description.textContent = movie.description;

            const score = document.createElement("p");
            score.textContent = "Similarity: " + movie.similarity + "%";

            card.append(title, genre, description, score);
            results.appendChild(card);
        });

    } catch (error) {
        message.textContent = error.message ||
            "Unable to connect to the server.";
    }
}

document.getElementById("movieInput")
    .addEventListener("keydown", function(event) {
        if (event.key === "Enter") {
            getRecommendations();
        }
    });
