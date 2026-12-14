package com.flickverse.app.data

import com.flickverse.app.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.SecureRandom

/**
 * Talks to the same Firestore database as the website, through the public REST API.
 * No google-services.json is needed. Access is limited by firestore.rules exactly
 * like the website (published movies and settings are public, messages can be created).
 */
object FirestoreApi {
    private val root =
        "https://firestore.googleapis.com/v1/projects/${BuildConfig.PROJECT_ID}/databases/(default)/documents"
    private val key = BuildConfig.API_KEY

    // ---------------------------------------------------------------- public API

    suspend fun fetchMovies(): List<Movie> = withContext(Dispatchers.IO) {
        val query = JSONObject().put(
            "structuredQuery",
            JSONObject()
                .put("from", JSONArray().put(JSONObject().put("collectionId", "movies")))
                .put(
                    "where",
                    JSONObject().put(
                        "fieldFilter",
                        JSONObject()
                            .put("field", JSONObject().put("fieldPath", "published"))
                            .put("op", "EQUAL")
                            .put("value", JSONObject().put("booleanValue", true)),
                    ),
                ),
        )
        val rows = JSONArray(request("$root:runQuery?key=$key", "POST", query.toString()))
        val out = ArrayList<Movie>()
        for (i in 0 until rows.length()) {
            val doc = rows.getJSONObject(i).optJSONObject("document") ?: continue
            val id = doc.getString("name").substringAfterLast('/')
            val movie = toMovie(id, decodeFields(doc.optJSONObject("fields")))
            if (movie.title.isNotBlank()) out.add(movie)
        }
        out.sortedByDescending { it.createdAt }
    }

    suspend fun fetchSite(): SiteSettings = withContext(Dispatchers.IO) {
        runCatching {
            val f = decodeFields(JSONObject(request("$root/settings/site?key=$key", "GET")).optJSONObject("fields"))
            SiteSettings(
                siteName = f["siteName"].str(),
                announcement = f["announcement"].str(),
                adText = f["adText"].str(),
                adLink = f["adLink"].str(),
            )
        }.getOrDefault(SiteSettings())
    }

    /** Player defaults saved by the admin (settings/player), merged with the website's defaults. */
    suspend fun fetchPlayerParams(): Map<String, String> = withContext(Dispatchers.IO) {
        val f: Map<String, Any?> = runCatching {
            decodeFields(JSONObject(request("$root/settings/player?key=$key", "GET")).optJSONObject("fields"))
        }.getOrDefault(emptyMap())
        val p = LinkedHashMap<String, String>()
        fun put(name: String, default: String) {
            val v = f[name]
            p[name] = if (v == null) default else v.str()
        }
        put("autoplay", "0")
        put("title", "false")
        put("poster", "true")
        put("autonext", "1")
        put("nextbutton", "1")
        p["color"] = f["color"].str().trimStart('#').ifBlank { "ff3d00" }
        val sub = f["sub"].str()
        if (sub.isNotBlank()) p["sub"] = sub
        p
    }

    /** Creates a document in `messages` (allowed by the rules: name, text, createdAt == request time). */
    suspend fun sendMessage(name: String, text: String) {
        withContext(Dispatchers.IO) {
            val docName = "projects/${BuildConfig.PROJECT_ID}/databases/(default)/documents/messages/${randomId()}"
            val write = JSONObject()
                .put(
                    "update",
                    JSONObject()
                        .put("name", docName)
                        .put(
                            "fields",
                            JSONObject()
                                .put("name", JSONObject().put("stringValue", name.take(60)))
                                .put("text", JSONObject().put("stringValue", text.take(1000))),
                        ),
                )
                .put(
                    "updateTransforms",
                    JSONArray().put(
                        JSONObject().put("fieldPath", "createdAt").put("setToServerValue", "REQUEST_TIME"),
                    ),
                )
                .put("currentDocument", JSONObject().put("exists", false))
            val body = JSONObject().put("writes", JSONArray().put(write)).toString()
            request("$root:commit?key=$key", "POST", body)
        }
    }

    // ---------------------------------------------------------------- HTTP

    private fun request(url: String, method: String, body: String? = null): String {
        val c = URL(url).openConnection() as HttpURLConnection
        try {
            c.requestMethod = method
            c.connectTimeout = 15_000
            c.readTimeout = 20_000
            // Lets the request pass if the web API key is restricted to the website's domain.
            c.setRequestProperty("Referer", BuildConfig.SITE_URL)
            c.setRequestProperty("Accept", "application/json")
            if (body != null) {
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                c.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            }
            val code = c.responseCode
            val stream = if (code in 200..299) c.inputStream else c.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            if (code !in 200..299) throw IOException("HTTP $code")
            return text
        } finally {
            c.disconnect()
        }
    }

    private fun randomId(): String {
        val chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
        val r = SecureRandom()
        return buildString { repeat(20) { append(chars[r.nextInt(chars.length)]) } }
    }

    // ---------------------------------------------------------------- Firestore value decoding

    private fun decode(v: JSONObject): Any? = when {
        v.has("stringValue") -> v.getString("stringValue")
        v.has("integerValue") -> v.getString("integerValue").toLongOrNull() ?: 0L
        v.has("doubleValue") -> v.optDouble("doubleValue", 0.0)
        v.has("booleanValue") -> v.getBoolean("booleanValue")
        v.has("timestampValue") -> v.getString("timestampValue")
        v.has("arrayValue") -> {
            val arr = v.getJSONObject("arrayValue").optJSONArray("values")
            val list = ArrayList<Any?>()
            if (arr != null) for (i in 0 until arr.length()) list.add(decode(arr.getJSONObject(i)))
            list
        }
        v.has("mapValue") -> decodeFields(v.getJSONObject("mapValue").optJSONObject("fields"))
        else -> null
    }

    private fun decodeFields(fields: JSONObject?): Map<String, Any?> {
        val out = HashMap<String, Any?>()
        if (fields == null) return out
        val names = fields.keys()
        while (names.hasNext()) {
            val k = names.next()
            out[k] = decode(fields.getJSONObject(k))
        }
        return out
    }

    @Suppress("UNCHECKED_CAST")
    private fun Any?.asMap(): Map<String, Any?>? = this as? Map<String, Any?>

    private fun Any?.asList(): List<Any?> = (this as? List<*>)?.toList() ?: emptyList()

    private fun Any?.str(): String = when (this) {
        null -> ""
        is String -> this
        is Long -> this.toString()
        is Double -> if (this % 1.0 == 0.0) this.toLong().toString() else this.toString()
        is Boolean -> this.toString()
        else -> ""
    }

    private fun Any?.num(): Double = when (this) {
        is Number -> this.toDouble()
        is String -> this.toDoubleOrNull() ?: 0.0
        else -> 0.0
    }

    private fun Any?.strList(): List<String> = asList().map { it.str() }.filter { it.isNotBlank() }

    private fun Any?.linkList(): List<Link> = asList().mapNotNull { item ->
        val m = item.asMap() ?: return@mapNotNull null
        val url = m["url"].str().trim()
        if (url.startsWith("http://", true) || url.startsWith("https://", true)) {
            Link(m["label"].str().ifBlank { "Play" }, url)
        } else {
            null
        }
    }

    private fun toMovie(id: String, f: Map<String, Any?>): Movie {
        val episodes = f["episodes"].asList().mapNotNull { item ->
            val m = item.asMap() ?: return@mapNotNull null
            Episode(
                season = m["season"].num().toInt(),
                number = m["number"].num().toInt(),
                name = m["name"].str(),
                links = m["links"].linkList(),
                subtitleUrl = m["subtitleUrl"].str(),
            )
        }.sortedWith(compareBy({ it.season }, { it.number }))

        return Movie(
            id = id,
            title = f["title"].str(),
            isTv = f["type"].str() == "tv",
            year = f["year"].str(),
            rating = f["rating"].num(),
            genres = f["genres"].strList(),
            posterPath = f["posterPath"].str(),
            backdropPath = f["backdropPath"].str(),
            posterFallbackUrl = f["posterFallbackUrl"].str(),
            overview = f["overview"].str(),
            review = f["review"].str(),
            trailerKey = f["trailerKey"].str(),
            links = f["links"].linkList(),
            subtitleUrl = f["subtitleUrl"].str(),
            episodes = episodes,
            featured = f["featured"] == true,
            releaseStatus = f["releaseStatus"].str(),
            createdAt = f["createdAt"].str(),
        )
    }
}
