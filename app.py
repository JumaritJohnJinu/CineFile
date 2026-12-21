
from flask import Flask, request, jsonify, send_from_directory

app = Flask(__name__)

movies = [
    {
        "title": "Interstellar",
        "genre": ["Sci-Fi", "Adventure", "Drama"],
        "description": "A journey through space and time to save humanity."
    },
    {
        "title": "The Martian",
        "genre": ["Sci-Fi", "Adventure", "Drama"],
        "description": "An astronaut struggles to survive alone on Mars."
    },
    {
        "title": "Gravity",
        "genre": ["Sci-Fi", "Thriller"],
        "description": "Two astronauts fight to survive in space."
    },
    {
        "title": "Inception",
        "genre": ["Sci-Fi", "Action"],
        "description": "A thief enters people's dreams to steal secrets."
    },
    {
        "title": "Titanic",
        "genre": ["Romance", "Drama"],
        "description": "A love story aboard a famous ship."
    },
    {
        "title": "The Notebook",
        "genre": ["Romance", "Drama"],
        "description": "An emotional story about everlasting love."
    },
    {
        "title": "Avengers",
        "genre": ["Action", "Adventure"],
        "description": "Superheroes unite to protect the world."
    },
    {
        "title": "Iron Man",
        "genre": ["Action", "Sci-Fi"],
        "description": "A genius invents a powerful high-tech suit."
    },
    {
        "title": "Joker",
        "genre": ["Crime", "Drama"],
        "description": "A psychological story about a troubled man."
    },
    {
        "title": "Batman",
        "genre": ["Action", "Crime"],
        "description": "A hero fights crime in Gotham City."
    }
]


@app.route("/")
def home():
    return send_from_directory("static", "index.html")


@app.route("/api/recommend")
def recommend():
    movie_name = request.args.get("movie", "").strip()

    if not movie_name:
        return jsonify({"error": "Please enter a movie name."}), 400

    selected_movie = next(
        (movie for movie in movies
         if movie["title"].lower() == movie_name.lower()),
        None
    )

    if selected_movie is None:
        return jsonify({"error": "Movie not found. Try another movie."}), 404

    recommendations = []

    for movie in movies:
        if movie["title"] == selected_movie["title"]:
            continue

        common = set(selected_movie["genre"]) & set(movie["genre"])
        all_genres = set(selected_movie["genre"]) | set(movie["genre"])

        if common:
            score = len(common) / len(all_genres) * 100

            recommendations.append({
                "title": movie["title"],
                "genre": ", ".join(movie["genre"]),
                "description": movie["description"],
                "similarity": round(score, 2)
            })

    recommendations.sort(
        key=lambda movie: movie["similarity"],
        reverse=True
    )

    return jsonify(recommendations[:5])


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
