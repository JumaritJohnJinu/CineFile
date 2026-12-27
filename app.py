
import os
import requests
from flask import Flask, request, jsonify, send_from_directory

app = Flask(__name__, static_folder="static")

TMDB_TOKEN = os.environ.get("TMDB_TOKEN")
TMDB_BASE_URL = "https://api.themoviedb.org/3"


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
        timeout=15
    )

    response.raise_for_status()
    return response.json()


@app.route("/")
def home():
    return send_from_directory("static", "index.html")


@app.route("/api/trending")
def trending():
    try:
        data = tmdb_request("/trending/movie/week")
        return jsonify(data.get("results", []))
    except requests.RequestException:
        return jsonify({"error": "Unable to fetch trending movies."}), 502
    except Exception:
        return jsonify({"error": "Movie service is not configured."}), 503


@app.route("/api/search")
def search_movies():
    query = request.args.get("query", "").strip()

    if not query:
        return jsonify({"error": "Enter a movie name."}), 400

    try:
        data = tmdb_request("/search/movie", {"query": query})
        return jsonify(data.get("results", []))
    except requests.RequestException:
        return jsonify({"error": "Unable to search movies."}), 502
    except Exception:
        return jsonify({"error": "Movie service is not configured."}), 503


@app.route("/api/movie/<int:movie_id>")
def movie_details(movie_id):
    try:
        # Main movie information
        movie = tmdb_request(f"/movie/{movie_id}")

        # Movie cast and crew
        try:
            credits = tmdb_request(
                f"/movie/{movie_id}/credits"
            )
        except requests.RequestException:
            credits = {"cast": [], "crew": []}

        # Streaming availability
        try:
            provider_data = tmdb_request(
                f"/movie/{movie_id}/watch/providers"
            )
            india_providers = provider_data.get(
                "results", {}
            ).get("IN", {})
        except requests.RequestException:
            india_providers = {}

        # Add cast information to movie response
        movie["credits"] = {
            "cast": credits.get("cast", [])[:15],
            "crew": credits.get("crew", [])
        }

        # Add India streaming availability
        movie["watch_providers"] = india_providers
        movie["watch_region"] = "IN"

        return jsonify(movie)

    except requests.RequestException:
        return jsonify({
            "error": "Unable to fetch movie details."
        }), 502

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
        return jsonify({
            "error": "Unable to fetch recommendations."
        }), 502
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
        return jsonify({
            "error": "Unable to load movie genres."
        }), 502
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
                "page": 1
            }
        )
        return jsonify(data.get("results", []))
    except requests.RequestException:
        return jsonify({
            "error": "Unable to discover movies."
        }), 502
    except Exception:
        return jsonify({
            "error": "Movie service is not configured."
        }), 503


if __name__ == "__main__":
    app.run()
