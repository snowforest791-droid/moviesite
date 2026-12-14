package com.flickverse.app.data

import java.util.Locale

data class Link(val label: String, val url: String)

data class Episode(
    val season: Int,
    val number: Int,
    val name: String,
    val links: List<Link>,
    val subtitleUrl: String,
)

data class Movie(
    val id: String,
    val title: String,
    val isTv: Boolean,
    val year: String,
    val rating: Double,
    val genres: List<String>,
    val posterPath: String,
    val backdropPath: String,
    val posterFallbackUrl: String,
    val overview: String,
    val review: String,
    val trailerKey: String,
    val links: List<Link>,
    val subtitleUrl: String,
    val episodes: List<Episode>,
    val featured: Boolean,
    val releaseStatus: String,
    val createdAt: String,
) {
    val typeLabel: String get() = if (isTv) "Series" else "Movie"
    val ratingText: String get() = String.format(Locale.US, "%.1f", rating)

    /** "Movie • 2024 • ★ 7.8 • Action" */
    val meta: String
        get() = listOf(typeLabel, year.ifBlank { "-" }, "★ $ratingText", releaseStatus)
            .plus(genres)
            .filter { it.isNotBlank() }
            .joinToString(" • ")

    /** "2024 • ★ 7.8" */
    val shortMeta: String
        get() = listOf(year, if (rating > 0) "★ $ratingText" else "")
            .filter { it.isNotBlank() }
            .joinToString(" • ")
}

data class SiteSettings(
    val siteName: String = "",
    val announcement: String = "",
    val adText: String = "",
    val adLink: String = "",
)

/** What the in-app player should open. */
data class PlayerRequest(
    val title: String,
    val label: String,
    val url: String,
    val subtitleUrl: String = "",
)

/** Same rules as the website's `image()` helper. */
fun tmdbImage(path: String, size: String): String = when {
    path.isBlank() -> ""
    path.startsWith("/") -> "https://image.tmdb.org/t/p/$size$path"
    path.startsWith("https://", ignoreCase = true) -> path
    else -> ""
}
