package com.flickverse.app.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.flickverse.app.AppViewModel
import com.flickverse.app.BuildConfig
import com.flickverse.app.data.Episode
import com.flickverse.app.data.Link
import com.flickverse.app.data.Movie

@Composable
fun DetailScreen(vm: AppViewModel, movie: Movie) {
    val context = LocalContext.current
    val saved = movie.id in vm.myList
    val watchLater = movie.id in vm.later

    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
            // ---- header image
            Box(Modifier.fillMaxWidth().aspectRatio(16f / 9f)) {
                Poster(movie, "w780", Modifier.fillMaxSize(), backdrop = true)
                Box(
                    Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.Transparent, MaterialTheme.colorScheme.background),
                                startY = 150f,
                            ),
                        ),
                )
                IconButton(
                    onClick = { vm.back() },
                    modifier = Modifier.statusBarsPadding().padding(8.dp),
                    colors = IconButtonDefaults.iconButtonColors(
                        containerColor = Color.Black.copy(alpha = 0.45f),
                        contentColor = Color.White,
                    ),
                ) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                }
            }

            Column(
                Modifier.padding(horizontal = 16.dp).navigationBarsPadding(),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(movie.title, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                    Text(
                        movie.meta,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }

                // ---- actions
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    FilterChip(
                        selected = saved,
                        onClick = { vm.toggleList(movie.id) },
                        label = { Text("My List") },
                        leadingIcon = {
                            Icon(
                                if (saved) Icons.Default.Favorite else Icons.Default.FavoriteBorder,
                                contentDescription = null,
                            )
                        },
                    )
                    FilterChip(
                        selected = watchLater,
                        onClick = { vm.toggleLater(movie.id) },
                        label = { Text("Watch later") },
                        leadingIcon = {
                            Icon(
                                if (watchLater) Icons.Default.Check else Icons.Default.Add,
                                contentDescription = null,
                            )
                        },
                    )
                    TextButton(onClick = {
                        val send = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_TEXT, "${movie.title}\n${BuildConfig.SITE_URL}?movie=${movie.id}")
                        }
                        context.startActivity(Intent.createChooser(send, null))
                    }) {
                        Icon(Icons.Default.Share, contentDescription = null)
                        Spacer(Modifier.width(6.dp))
                        Text("Share")
                    }
                }

                if (movie.trailerKey.isNotBlank()) {
                    OutlinedButton(
                        onClick = { vm.playTrailer(movie) },
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Default.PlayArrow, contentDescription = null)
                        Spacer(Modifier.width(6.dp))
                        Text("Watch trailer")
                    }
                }

                if (movie.overview.isNotBlank()) {
                    Text(movie.overview, style = MaterialTheme.typography.bodyMedium)
                }
                if (movie.review.isNotBlank()) {
                    Text(
                        movie.review,
                        style = MaterialTheme.typography.bodyMedium,
                        fontStyle = FontStyle.Italic,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(MaterialTheme.colorScheme.surfaceVariant)
                            .padding(12.dp),
                    )
                }

                // ---- sources
                if (movie.links.isNotEmpty() || movie.episodes.isEmpty()) {
                    SectionTitle("Watch")
                    if (movie.links.isEmpty()) {
                        Text(
                            "No streaming sources available yet.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    } else {
                        movie.links.forEach { link ->
                            PlayButton(link) { vm.play(movie.title, link.label, link.url, movie.subtitleUrl) }
                        }
                    }
                    SubtitleLink(movie.subtitleUrl)
                }

                // ---- episodes
                if (movie.episodes.isNotEmpty()) {
                    Episodes(movie) { ep, link ->
                        vm.play("${movie.title} — S${ep.season} E${ep.number}", link.label, link.url, ep.subtitleUrl)
                    }
                }

                // ---- similar
                val similar = vm.similar(movie)
                if (similar.isNotEmpty()) {
                    SectionTitle("You may also like")
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        items(similar, key = { it.id }) { m ->
                            PosterCard(m, Modifier.width(110.dp)) { vm.open(m.id) }
                        }
                    }
                }
                Spacer(Modifier.height(24.dp))
            }
        }
    }
}

@Composable
private fun SectionTitle(text: String) {
    Text(text, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
}

@Composable
private fun PlayButton(link: Link, onClick: () -> Unit) {
    FilledTonalButton(onClick = onClick, modifier = Modifier.fillMaxWidth()) {
        Icon(Icons.Default.PlayArrow, contentDescription = null)
        Spacer(Modifier.width(6.dp))
        Text(link.label)
    }
}

@Composable
private fun SubtitleLink(url: String) {
    if (!url.startsWith("https://", ignoreCase = true)) return
    val context = LocalContext.current
    val label = if (url.contains("opensubtitles.", ignoreCase = true)) {
        "Find English subtitles on OpenSubtitles"
    } else {
        "Open English subtitle file"
    }
    TextButton(onClick = { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }) {
        Text(label)
    }
}

@Composable
private fun Episodes(movie: Movie, onPlay: (Episode, Link) -> Unit) {
    val seasons = remember(movie.id) { movie.episodes.map { it.season }.distinct().sorted() }
    var season by remember(movie.id) { mutableStateOf(seasons.firstOrNull() ?: 1) }

    SectionTitle("Episodes")
    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        items(seasons) { s ->
            FilterChip(selected = s == season, onClick = { season = s }, label = { Text("Season $s") })
        }
    }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        movie.episodes.filter { it.season == season }.forEach { ep ->
            key(ep.season, ep.number) { EpisodeItem(ep, onPlay) }
        }
    }
}

@Composable
private fun EpisodeItem(ep: Episode, onPlay: (Episode, Link) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Card(
        onClick = { open = !open },
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    "E${ep.number}",
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.width(40.dp),
                )
                Text(ep.name.ifBlank { "Episode ${ep.number}" }, modifier = Modifier.weight(1f))
                Icon(
                    if (open) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                    contentDescription = null,
                )
            }
            if (open) {
                if (ep.links.isEmpty()) {
                    Text(
                        "No streaming links available for this episode.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                } else {
                    ep.links.forEach { link -> PlayButton(link) { onPlay(ep, link) } }
                }
                SubtitleLink(ep.subtitleUrl)
            }
        }
    }
}
