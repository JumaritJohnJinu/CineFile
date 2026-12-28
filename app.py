import os
import json
import requests

from flask import Flask, request, jsonify, send_from_directory


app = Flask(__name__, static_folder="static")

TMDB_TOKEN = os.environ.get("TMDB_TOKEN")
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY")

TMDB_BASE_URL = "https://api.themoviedb.org/3"
OPENAI_URL = "https://api.openai.com/v1/chat/completions"


# -----------------------------
# TMDB HELPER
# -----------------------------

def tmdb_request(endpoint, params=None):
    if not TMDB_TOKEN:
        raise Exception("TMDB API token is not configured.")

    headers = {
        "Authorization": f"Bearer {TMDB_TOKEN}",
        "accept": "application/json"
    }

    response = requests.get(
        f"{TMDB_BASE_URL}{endpoint}",
        headers=headers,
        params=params,
        timeout=20
    )

    response.raise_for_status()
    return response.json()


def handle_api_error(error_message):
    return jsonify({"error": error_message}), 502


# -----------------------------
# AI TASTE ANALYSIS
# -----------------------------

def analyse_movie_taste(selected_movies, candidates):
    if not OPENAI_API_KEY:
        raise Exception("OpenAI API key is not configured in Render.")

    system_prompt = """
You are CineFile's intelligent movie recommendation assistant.

Analyse the user's favourite movies and identify their movie taste.

Consider:
- Genres
- Story themes
- Mood and atmosphere
- Storytelling style
- Characters
- Directors and actors
- Action, suspense, emotion, adventure and other elements

Recommend movies that genuinely match the user's taste.
Do not simply recommend the most popular movies.

Only recommend movies from the candidate list provided.
Never invent movie IDs or movie titles.
Do not recommend any movie the user has already selected.

Return valid JSON with exactly this structure:

{
    "taste_summary": "A short description of the user's movie taste.",
    "preferred_genres": ["Genre 1", "Genre 2"],
    "themes": ["Theme 1", "Theme 2"],
    "recommendations": [
        {
            "id": 123,
            "reason": "Explain why this movie matches the user's taste."
        }
    ]
}

Return approximately 10 recommendations if enough suitable movies exist.
"""

    user_data = {
        "favourite_movies": selected_movies,
        "candidate_movies": candidates
    }

    payload = {
        "model": "gpt-4.1-mini",
        "messages": [
            {
                "role": "system",
                "content": system_prompt
            },
            {
                "role": "user",
                "content": json.dumps(user_data)
            }
        ],
        "response_format": {
            "type": "json_object"
        },
        "temperature": 0.7
    }

    headers = {
        "Authorization": f"Bearer {OPENAI_API_KEY}",
        "Content-Type": "application/json"
    }

    response = requests.post(
        OPENAI_URL,
        headers=headers,
        json=payload,
        timeout=60
    )

    if response.status_code == 401:
        raise Exception("OpenAI API key is invalid. Check OPENAI_API_KEY in Render.")

    if response.status_code == 429:
        raise Exception("OpenAI API quota or rate limit reached. Check your OpenAI billing and usage.")

    if not response.ok:
        raise Exception(
            f"OpenAI request failed with status {response.status_code}."
        )

    result = response.json()
    content = result["choices"][0]["message"]["content"]

    return json.loads(content)


# -----------------------------
# HOME PAGE
# -----------------------------

@app.route("/")
def home():
    return send_from_directory("static", "index.html")


# -----------------------------
# TRENDING MOVIES
# -----------------------------

@app.route("/api/trending")
def trending():
    try:
        data = tmdb_request("/trending/movie/week")
        return jsonify(data.get("results", []))

    except requests.RequestException:
        return handle_api_error("Unable to fetch trending movies.")

    except Exception:
        return jsonify({
            "error": "Movie service is not configured."
        }), 503


# -----------------------------
# MOVIE SEARCH
# -----------------------------

@app.route("/api/search")
def search_movies():
    query = request.args.get("query", "").strip()

    if not query:
        return jsonify({
            "error": "Enter a movie name."
        }), 400

    try:
        data = tmdb_request(
            "/search/movie",
            {"query": query}
        )

        return jsonify(data.get("results", []))

    except requests.RequestException:
        return handle_api_error("Unable to search movies.")

    except Exception:
        return jsonify({
            "error": "Movie service is not configured."
        }), 503


# -----------------------------
# MOVIE DETAILS
# -----------------------------

@app.route("/api/movie/<int:movie_id>")
def movie_details(movie_id):
    try:
        movie = tmdb_request(f"/movie/{movie_id}")

        credits = tmdb_request(
            f"/movie/{movie_id}/credits"
        )

        providers = tmdb_request(
            f"/movie/{movie_id}/watch/providers"
        )

        movie["credits"] = {
            "cast": credits.get("cast", [])[:15],
            "crew": credits.get("crew", [])
        }

        india_providers = providers.get(
            "results", {}
        ).get("IN", {})

        movie["watch_providers"] = india_providers
        movie["watch_region"] = "IN"

        return jsonify(movie)

    except requests.RequestException:
        return handle_api_error("Unable to fetch movie details.")

    except Exception:
        return jsonify({
            "error": "Movie service is not configured."
        }), 503


# -----------------------------
# SIMILAR MOVIES
# -----------------------------

@app.route("/api/recommend/<int:movie_id>")
def recommendations(movie_id):
    try:
        data = tmdb_request(
            f"/movie/{movie_id}/recommendations"
        )

        return jsonify(data.get("results", []))

    except requests.RequestException:
        return handle_api_error("Unable to fetch recommendations.")

    except Exception:
        return jsonify({
            "error": "Movie service is not configured."
        }), 503


# -----------------------------
# GENRES
# -----------------------------

@app.route("/api/genres")
def get_genres():
    try:
        data = tmdb_request("/genre/movie/list")
        return jsonify(data.get("genres", []))

    except requests.RequestException:
        return handle_api_error("Unable to load movie genres.")

    except Exception:
        return jsonify({
            "error": "Movie service is not configured."
        }), 503


# -----------------------------
# DISCOVER MOVIES
# -----------------------------

@app.route("/api/discover")
def discover_movies():
    genre_id = request.args.get("genre_id", "").strip()

    if not genre_id.isdigit():
        return jsonify({
            "error": "Please select a valid genre."
        }), 400

    try:
        data = tmdb_request(
            "/discover/movie",
            {
                "with_genres": genre_id,
                "sort_by": "popularity.desc",
                "include_adult": "false"
            }
        )

        return jsonify(data.get("results", []))

    except requests.RequestException:
        return handle_api_error("Unable to discover movies.")

    except Exception:
        return jsonify({
            "error": "Movie service is not configured."
        }), 503


# -----------------------------
# AI TASTE MATCHER
# -----------------------------

@app.route("/api/ai-taste", methods=["POST"])
def ai_taste():
    if not TMDB_TOKEN:
        return jsonify({
            "error": "TMDB API token is missing in Render."
        }), 503

    if not OPENAI_API_KEY:
        return jsonify({
            "error": "OpenAI API key is missing in Render."
        }), 503

    try:
        body = request.get_json(silent=True) or {}
        movie_ids = body.get("movie_ids", [])

        if not isinstance(movie_ids, list):
            return jsonify({
                "error": "Invalid movie selection."
            }), 400

        if any(
            isinstance(movie_id, bool) or not isinstance(movie_id, int)
            for movie_id in movie_ids
        ):
            return jsonify({
                "error": "Invalid movie IDs."
            }), 400

        movie_ids = list(dict.fromkeys(movie_ids))

        if len(movie_ids) < 3 or len(movie_ids) > 10:
            return jsonify({
                "error": "Please select between 3 and 10 favourite movies."
            }), 400

        # Fetch the full details of selected movies.
        selected_movies = []

        for movie_id in movie_ids:
            movie = tmdb_request(f"/movie/{movie_id}")

            selected_movies.append({
                "id": movie.get("id"),
                "title": movie.get("title"),
                "overview": movie.get("overview", ""),
                "genres": [
                    genre.get("name")
                    for genre in movie.get("genres", [])
                ],
                "release_date": movie.get("release_date", ""),
                "vote_average": movie.get("vote_average", 0)
            })

        # Build a pool of possible recommendations.
        candidate_movies = {}

        for page in range(1, 5):
            data = tmdb_request(
                "/movie/popular",
                {
                    "page": page,
                    "region": "IN"
                }
            )

            for movie in data.get("results", []):
                movie_id = movie.get("id")

                if movie_id and movie_id not in movie_ids:
                    candidate_movies[movie_id] = {
                        "id": movie_id,
                        "title": movie.get("title"),
                        "overview": movie.get("overview", ""),
                        "genre_ids": movie.get("genre_ids", []),
                        "release_date": movie.get("release_date", ""),
                        "vote_average": movie.get("vote_average", 0)
                    }

        candidates = list(candidate_movies.values())

        if not candidates:
            return jsonify({
                "error": "Could not find movies to recommend. Please try again."
            }), 502

        # Ask AI to analyse the user's taste.
        ai_result = analyse_movie_taste(
            selected_movies,
            candidates
        )

        # Only allow recommendations from the candidate pool.
        candidate_lookup = {
            movie["id"]: movie
            for movie in candidates
        }

        recommendations_list = []

        for recommendation in ai_result.get("recommendations", []):
            try:
                recommendation_id = int(recommendation.get("id"))
            except (TypeError, ValueError):
                continue

            movie = candidate_lookup.get(recommendation_id)

            if not movie:
                continue

            movie_result = dict(movie)
            movie_result["ai_reason"] = recommendation.get(
                "reason",
                "This movie may match your preferences."
            )

            recommendations_list.append(movie_result)

        return jsonify({
            "taste_summary": ai_result.get(
                "taste_summary",
                "Your movie taste has been analysed."
            ),
            "preferred_genres": ai_result.get(
                "preferred_genres",
                []
            ),
            "themes": ai_result.get(
                "themes",
                []
            ),
            "recommendations": recommendations_list
        })

    except requests.RequestException:
        return jsonify({
            "error": "A movie or AI service request failed. Please try again."
        }), 502

    except json.JSONDecodeError:
        return jsonify({
            "error": "The AI returned an invalid response. Please try again."
        }), 502

    except Exception as error:
        return jsonify({
            "error": str(error)
        }), 500


# -----------------------------
# START APPLICATION
# -----------------------------

if __name__ == "__main__":
    app.run()
