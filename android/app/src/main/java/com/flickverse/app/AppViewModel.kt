package com.flickverse.app

import android.app.Application
import android.content.Context
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.flickverse.app.data.FirestoreApi
import com.flickverse.app.data.Movie
import com.flickverse.app.data.PlayerRequest
import com.flickverse.app.data.SiteSettings
import kotlinx.coroutines.launch

class AppViewModel(app: Application) : AndroidViewModel(app) {

    private val prefs = app.getSharedPreferences("flickverse", Context.MODE_PRIVATE)

    // ---- data from Firestore
    var movies by mutableStateOf<List<Movie>>(emptyList())
        private set
    var loading by mutableStateOf(true)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var site by mutableStateOf(SiteSettings())
        private set
    private var playerParams: Map<String, String> = emptyMap()

    // ---- UI state (kept here so it survives rotation)
    var tab by mutableStateOf(0)
    var query by mutableStateOf("")
    var typeFilter by mutableStateOf(0) // 0 all, 1 movies, 2 series
    var genre by mutableStateOf("")
    var sort by mutableStateOf(0) // 0 newest, 1 top rated, 2 A-Z
    var savedTab by mutableStateOf(0) // 0 my list, 1 watch later

    // ---- simple navigation
    val detailStack = mutableStateListOf<String>()
    var player by mutableStateOf<PlayerRequest?>(null)

    // ---- saved lists (local to this device, like the website's localStorage)
    var myList by mutableStateOf(prefs.getStringSet("list", emptySet()).orEmpty().toSet())
        private set
    var later by mutableStateOf(prefs.getStringSet("later", emptySet()).orEmpty().toSet())
        private set

    val featured: List<Movie>
        get() = movies.filter { it.featured }.ifEmpty { movies }.take(5)

    init {
        refresh()
    }

    fun refresh() {
        viewModelScope.launch {
            loading = true
            error = null
            try {
                movies = FirestoreApi.fetchMovies()
            } catch (e: Exception) {
                error = "Unable to load the library. Check your connection and try again."
            }
            loading = false
        }
        viewModelScope.launch {
            site = FirestoreApi.fetchSite()
            playerParams = FirestoreApi.fetchPlayerParams()
        }
    }

    // ---- navigation
    fun open(id: String) {
        detailStack.add(id)
    }

    fun back() {
        if (detailStack.isNotEmpty()) detailStack.removeAt(detailStack.lastIndex)
    }

    fun play(title: String, label: String, url: String, subtitleUrl: String = "") {
        player = PlayerRequest(title, label, withPlayerOptions(url), subtitleUrl)
    }

    fun playTrailer(movie: Movie) {
        val url = "https://www.youtube-nocookie.com/embed/${Uri.encode(movie.trailerKey)}?autoplay=1"
        player = PlayerRequest(movie.title, "Trailer", url)
    }

    // ---- saved lists
    fun toggleList(id: String) {
        myList = if (id in myList) myList - id else myList + id
        prefs.edit().putStringSet("list", myList).apply()
    }

    fun toggleLater(id: String) {
        later = if (id in later) later - id else later + id
        prefs.edit().putStringSet("later", later).apply()
    }

    fun similar(movie: Movie): List<Movie> =
        movies.filter { it.id != movie.id && it.genres.any { g -> g in movie.genres } }.take(8)

    // ---- contact form
    fun sendMessage(name: String, text: String, onDone: (Boolean) -> Unit) {
        viewModelScope.launch {
            val ok = try {
                FirestoreApi.sendMessage(name.trim(), text.trim())
                true
            } catch (e: Exception) {
                false
            }
            onDone(ok)
        }
    }

    /** Applies the admin's KeepFast player defaults, same as the website's keepFastOptions(). */
    private fun withPlayerOptions(url: String): String {
        val uri = Uri.parse(url)
        val host = uri.host ?: return url
        if (host != "keepfast.st" && !host.endsWith(".keepfast.st")) return url
        val builder = uri.buildUpon()
        for ((k, v) in playerParams) {
            if (uri.getQueryParameter(k) == null) builder.appendQueryParameter(k, v)
        }
        return builder.build().toString()
    }
}
