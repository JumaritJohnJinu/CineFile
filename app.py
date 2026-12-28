
import os
import json
import requests
from flask import Flask, request, jsonify, send_from_directory

app = Flask(__name__, static_folder="static")

TMDB_TOKEN = os.environ.get("TMDB_TOKEN")
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY")

TMDB_BASE_URL = "https://api.themoviedb.org/3"
OPENAI_URL = "https://api.openai.com/v1/responses"
OPENAI_MODEL = "gpt-4.1-mini"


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


def get_openai_text(data):
    if data.get("output_text"):
        return data["output_text"]

    for item in data.get("output", []):
        for content in item.get("content", []):
            if content.get("type") == "output_text":
                return content.get("text", "")

    return ""


def analyse_movie_taste(selected_movies, candidates):
    if not OPENAI_API_KEY:
        raise Exception("OpenAI API key is not configured in Render.")

    headers = {
        "Authorization": f"Bearer {OPENAI_API_KEY}",
        "Content-Type": "application/json"
    }

    instructions = """
You are CineFile's expert movie recommendation AI.

Analyse the user's selected favourite movies.

Identify:
- Their preferred genres.
- Themes and storytelling styles they enjoy.
- Their preferred moods and cinematic experiences.
- Patterns in their movie choices.

Then recommend movies from the supplied candidate list only.

Do not recommend any movie the user already selected.

Choose up to 10 suitable recommendations.
Give every recommendation a short, specific explanation.

Return valid JSON with exactly this structure:
{
  "taste_summary": "A short description of the user's movie taste",
  "preferred_genres": ["Genre 1", "Genre 2"],
  "themes": ["Theme 1", "Theme 2"],
  "recommendations": [
    {
      "id": 123,
      "reason": "Why this movie matches the user's taste"
    }
  ]
}

Only use movie IDs from the candidate list.
Do not invent movie IDs or movie titles.
"""

    user_data = {
        "selected_favourite_movies": selected_movies,
        "available_movies_to_recommend": candidates
    }

    payload = {
        "model": OPENAI_MODEL,
        "instructions": instructions,
        "input": json.dumps(user_data),
        "text": {
            "format": {
                "type": "json_object"
            }
        },
        "max_output_tokens": 1800
    }

    response = requests.post(
        OPENAI_URL,
        headers=headers,
        json=payload,
        timeout=60
    )

    response.raise_for_status()

    result = response.json()
    output_text = get_openai_text(result)

    if not output_text:
        raise Exception("The AI returned an empty response.")

    return json.loads(output_text)


@app.route("/")
def home():
    return send_from_directory("static", "index.html")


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


@app.route("/api/search")
def search_movies():
    query = request.args.get("query", "").strip()

    if not query:
        return jsonify({"error": "Enter a movie name."}), 400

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


# CINEFILE AI TASTE MATCHER

@app.route("/api/ai-taste", methods=["POST"])
def ai_taste_matcher():
    if not OPENAI_API_KEY:
        return jsonify({
            "error": "AI is not configured. Check the OpenAI API key in Render."
        }), 503

    if not TMDB_TOKEN:
        return jsonify({
            "error": "The movie database is not configured."
        }), 503

    data = request.get_json(silent=True) or {}
    movie_ids = data.get("movie_ids", [])

    if not isinstance(movie_ids, list):
        return jsonify({
            "error": "Please send a list of movie IDs."
        }), 400

    try:
        movie_ids = list(dict.fromkeys(
            int(movie_id) for movie_id in movie_ids
        ))
    except (TypeError, ValueError):
        return jsonify({
            "error": "Invalid movie selection."
        }), 400

    if len(movie_ids) < 3:
        return jsonify({
            "error": "Please select at least 3 favourite movies."
        }), 400

    if len(movie_ids) > 10:
        return jsonify({
            "error": "Please select no more than 10 movies."
        }), 400

    try:
        # Get full details of the selected movies.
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
                "release_date": movie.get("release_date"),
                "vote_average": movie.get("vote_average"),
                "original_language": movie.get("original_language")
            })

        # Build a candidate pool from TMDB.
        candidate_movies = {}

        for page in range(1, 5):
            discover_data = tmdb_request(
                "/discover/movie",
                {
                    "sort_by": "popularity.desc",
                    "include_adult": "false",
                    "vote_count.gte": 100,
                    "page": page
                }
            )

            for movie in discover_data.get("results", []):
                movie_id = movie.get("id")

                if not movie_id or movie_id in movie_ids:
                    continue

                candidate_movies[movie_id] = {
                    "id": movie_id,
                    "title": movie.get("title"),
                    "overview": (movie.get("overview") or "")[:350],
                    "genre_ids": movie.get("genre_ids", []),
                    "release_date": movie.get("release_date"),
                    "vote_average": movie.get("vote_average")
                }

        candidates = list(candidate_movies.values())

        if not candidates:
            return jsonify({
                "error": "No recommendation candidates were found."
            }), 502

        # Ask OpenAI to analyse the taste and choose matching movies.
        ai_result = analyse_movie_taste(
            selected_movies,
            candidates
        )

        candidate_lookup = {
            movie["id"]: movie
            for movie in candidates
        }

        final_recommendations = []

        for item in ai_result.get("recommendations", []):
            try:
                recommended_id = int(item.get("id"))
            except (TypeError, ValueError):
                continue

            if recommended_id not in candidate_lookup:
                continue

            movie = candidate_lookup[recommended_id].copy()
            movie["ai_reason"] = str(
                item.get("reason", "")
            )[:500]

            final_recommendations.append(movie)

        return jsonify({
            "taste_summary": ai_result.get(
                "taste_summary", ""
            ),
            "preferred_genres": ai_result.get(
                "preferred_genres", []
            ),
            "themes": ai_result.get(
                "themes", []
            ),
            "recommendations": final_recommendations
        })

    except requests.HTTPError as error:
        status = error.response.status_code if error.response else 502

        if status == 401:
            return jsonify({
                "error": "OpenAI rejected the API key. Check OPENAI_API_KEY in Render."
            }), 502

        if status == 429:
            return jsonify({
                "error": "OpenAI API quota or rate limit reached. Check your API billing and limits."
            }), 429

        return jsonify({
            "error": "A movie or AI service request failed. Please try again."
        }), 502

    except requests.RequestException:
        return jsonify({
            "error": "Unable to connect to the movie or AI service."
        }), 502

    except json.JSONDecodeError:
        return jsonify({
            "error": "The AI returned an unreadable result. Please try again."
        }), 502

    except Exception as error:
        print("AI Taste Matcher error:", str(error))
        return jsonify({
            "error": "Something went wrong while analysing your movie taste."
        }), 500


if __name__ == "__main__":
    app.run()
