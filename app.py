
import os
import json
import requests
from flask import Flask, request, jsonify, send_from_directory

app = Flask(__name__, static_folder="static")

TMDB_TOKEN = os.environ.get("TMDB_TOKEN")
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY")

TMDB_BASE_URL = "https://api.themoviedb.org/3"
OPENAI_URL = "https://api.openai.com/v1/responses"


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
        timeout=25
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
        raise Exception("OPENAI_API_KEY is not configured in Render.")

    selected_data = [
        {
            "id": movie.get("id"),
            "title": movie.get("title"),
            "overview": movie.get("overview", ""),
            "genres": [
                genre.get("name")
                for genre in movie.get("genres", [])
            ],
            "release_date": movie.get("release_date", ""),
            "vote_average": movie.get("vote_average", 0)
        }
        for movie in selected_movies
    ]

    candidate_data = [
        {
            "id": movie.get("id"),
            "title": movie.get("title"),
            "overview": movie.get("overview", ""),
            "genre_ids": movie.get("genre_ids", []),
            "release_date": movie.get("release_date", ""),
            "vote_average": movie.get("vote_average", 0)
        }
        for movie in candidates
    ]

    prompt = f"""
You are CineFile's expert movie recommendation assistant.

Analyse the user's favourite movies and recommend movies
that match their taste.

FAVOURITE MOVIES:
{json.dumps(selected_data, ensure_ascii=False)}

AVAILABLE MOVIES:
{json.dumps(candidate_data, ensure_ascii=False)}

Return ONLY valid JSON in this format:

{{
  "taste_summary": "A short description of the user's movie taste.",
  "preferred_genres": ["Genre 1", "Genre 2"],
  "themes": ["Theme 1", "Theme 2"],
  "recommendations": [
    {{
      "id": 123,
      "reason": "Explain why this movie matches the user's taste."
    }}
  ]
}}

Rules:
- Recommend 8 to 12 movies when possible.
- Only recommend movies from AVAILABLE MOVIES.
- Use their exact movie IDs.
- Never recommend a movie from FAVOURITE MOVIES.
- Prefer strong story, quality and relevance over popularity.
- Give each recommendation a useful, specific reason.
- Do not invent movie IDs.
"""

    headers = {
        "Authorization": f"Bearer {OPENAI_API_KEY}",
        "Content-Type": "application/json"
    }

    payload = {
        "model": "gpt-4.1-mini",
        "input": prompt,
        "text": {
            "format": {
                "type": "json_object"
            }
        }
    }

    response = requests.post(
        OPENAI_URL,
        headers=headers,
        json=payload,
        timeout=90
    )

    if response.status_code == 401:
        raise Exception("OpenAI API key is invalid. Check the Render environment variable.")

    if response.status_code == 429:
        raise Exception("OpenAI API quota or rate limit reached. Check your API billing and usage.")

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
    except Exception as error:
        return jsonify({"error": str(error)}), 503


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
    except Exception as error:
        return jsonify({"error": str(error)}), 503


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
    except Exception as error:
        return jsonify({"error": str(error)}), 503


@app.route("/api/recommend/<int:movie_id>")
def recommendations(movie_id):
    try:
        data = tmdb_request(
            f"/movie/{movie_id}/recommendations"
        )
        return jsonify(data.get("results", []))
    except requests.RequestException:
        return handle_api_error("Unable to fetch recommendations.")
    except Exception as error:
        return jsonify({"error": str(error)}), 503


@app.route("/api/genres")
def get_genres():
    try:
        data = tmdb_request("/genre/movie/list")
        return jsonify(data.get("genres", []))
    except requests.RequestException:
        return handle_api_error("Unable to load movie genres.")
    except Exception as error:
        return jsonify({"error": str(error)}), 503


@app.route("/api/discover")
def discover_movies():
    genre_id = request.args.get("genre_id", "").strip()

    if not genre_id.isdigit():
        return jsonify({"error": "Please select a valid genre."}), 400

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
    except Exception as error:
        return jsonify({"error": str(error)}), 503


@app.route("/api/ai-taste", methods=["POST"])
def ai_taste():
    if not TMDB_TOKEN:
        return jsonify({
            "error": "TMDB_TOKEN is missing from Render."
        }), 503

    if not OPENAI_API_KEY:
        return jsonify({
            "error": "OPENAI_API_KEY is missing from Render."
        }), 503

    body = request.get_json(silent=True) or {}
    movie_ids = body.get("movie_ids", [])

    if not isinstance(movie_ids, list):
        return jsonify({"error": "Invalid movie selection."}), 400

    try:
        movie_ids = list(dict.fromkeys(
            int(movie_id) for movie_id in movie_ids
        ))
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid movie IDs."}), 400

    if len(movie_ids) < 3 or len(movie_ids) > 10:
        return jsonify({
            "error": "Please select between 3 and 10 favourite movies."
        }), 400

    try:
        selected_movies = []

        for movie_id in movie_ids:
            movie = tmdb_request(f"/movie/{movie_id}")
            selected_movies.append(movie)

        candidates_by_id = {}

        for page in range(1, 5):
            data = tmdb_request(
                "/discover/movie",
                {
                    "sort_by": "popularity.desc",
                    "include_adult": "false",
                    "vote_count.gte": 50,
                    "page": page
                }
            )

            for movie in data.get("results", []):
                if movie.get("id") not in movie_ids:
                    candidates_by_id[movie["id"]] = movie

        candidates = list(candidates_by_id.values())

        if not candidates:
            return jsonify({
                "error": "Unable to find movies for recommendations."
            }), 502

        ai_result = analyse_movie_taste(
            selected_movies,
            candidates
        )

        candidate_lookup = {
            movie["id"]: movie
            for movie in candidates
        }

        recommendations_list = []

        for item in ai_result.get("recommendations", []):
            movie_id = item.get("id")

            if not isinstance(movie_id, int):
                continue

            movie = candidate_lookup.get(movie_id)

            if not movie:
                continue

            movie_copy = dict(movie)
            movie_copy["ai_reason"] = item.get(
                "reason",
                "Recommended based on your movie taste."
            )

            recommendations_list.append(movie_copy)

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


if __name__ == "__main__":
    app.run()
