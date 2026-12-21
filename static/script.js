
// ===================================
// CINEFILE - MOVIE RECOMMENDATION
// JAVASCRIPT FUNCTIONALITY
// ===================================

// Sample movie database for testing
// We will connect this to our AI backend later.

const movies = [
    {
        title: "Interstellar",
        genre: "Sci-Fi, Adventure",
        description: "A journey through space and time to save humanity."
    },
    {
        title: "The Martian",
        genre: "Sci-Fi, Adventure",
        description: "An astronaut struggles to survive alone on Mars."
    },
    {
        title: "Gravity",
        genre: "Sci-Fi, Thriller",
        description: "Two astronauts fight to survive in space."
    },
    {
        title: "Inception",
        genre: "Sci-Fi, Action",
        description: "A thief enters people's dreams to steal secrets."
    },
    {
        title: "Titanic",
        genre: "Romance, Drama",
        description: "A beautiful love story aboard a famous ship."
    },
    {
        title: "The Notebook",
        genre: "Romance, Drama",
        description: "An emotional story about everlasting love."
    },
    {
        title: "Avengers",
        genre: "Action, Adventure",
        description: "Superheroes unite to protect the world."
    },
    {
        title: "Iron Man",
        genre: "Action, Sci-Fi",
        description: "A genius invents a powerful high-tech suit."
    },
    {
        title: "Joker",
        genre: "Crime, Drama",
        description: "A psychological story about a troubled man."
    },
    {
        title: "Batman",
        genre: "Action, Crime",
        description: "A hero fights crime in Gotham City."
    }
];


// ===================================
// SEARCH FUNCTION
// ===================================

function getRecommendations() {

    const input = document.getElementById("movieInput");

    const results = document.getElementById("results");

    const message = document.getElementById("message");

    const searchValue = input.value.trim().toLowerCase();

    // Check empty input
    if (searchValue === "") {
        message.textContent = "Please enter a movie name!";
        results.innerHTML = "";
        return;
    }

    // Show loading message
    message.textContent = "Finding movies you might love...";

    results.innerHTML = "";

    // Find the selected movie
    const selectedMovie = movies.find(
        movie => movie.title.toLowerCase() === searchValue
    );

    // Check whether movie exists
    if (!selectedMovie) {
        message.textContent =
            "Movie not found! Try Interstellar, Titanic or Avengers.";

        return;
    }

    // Find movies with similar genres
    const selectedGenres = selectedMovie.genre
        .toLowerCase()
        .split(",")
        .map(genre => genre.trim());

    const recommendations = movies
        .filter(movie => movie.title !== selectedMovie.title)
        .map(movie => {

            const genres = movie.genre
                .toLowerCase()
                .split(",")
                .map(genre => genre.trim());

            const commonGenres = genres.filter(
                genre => selectedGenres.includes(genre)
            );

            return {
                ...movie,
                score: commonGenres.length
            };

        })
        .filter(movie => movie.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);

    // Display results
    if (recommendations.length === 0) {
        message.textContent = "No similar movies found.";
        return;
    }

    message.textContent =
        "Movies similar to " + selectedMovie.title;

    recommendations.forEach(movie => {

        const card = document.createElement("div");

        card.className = "movie-card";

        const title = document.createElement("h3");
        title.textContent = movie.title;

        const genre = document.createElement("p");
        genre.textContent = "Genre: " + movie.genre;

        const description = document.createElement("p");
        description.textContent = movie.description;

        card.append(title, genre, description);

        results.appendChild(card);

    });

}


// ===================================
// ENTER KEY SEARCH
// ===================================

document.getElementById("movieInput")
    .addEventListener("keydown", function(event) {

        if (event.key === "Enter") {
            getRecommendations();
        }

    });
