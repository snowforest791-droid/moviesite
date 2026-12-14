package com.flickverse.app.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridItemSpanScope
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.flickverse.app.AppViewModel
import com.flickverse.app.data.Movie

private val fullSpan: LazyGridItemSpanScope.() -> GridItemSpan = { GridItemSpan(maxLineSpan) }

@Composable
fun HomeScreen(vm: AppViewModel) {
    val all = vm.movies
    val genres = remember(all) { all.flatMap { it.genres }.distinct().sorted() }
    val list = remember(all, vm.query, vm.typeFilter, vm.genre, vm.sort) {
        val q = vm.query.trim()
        val filtered = all.filter { m ->
            (vm.typeFilter == 0 || (vm.typeFilter == 1 && !m.isTv) || (vm.typeFilter == 2 && m.isTv)) &&
                m.title.contains(q, ignoreCase = true) &&
                (vm.genre.isEmpty() || vm.genre in m.genres)
        }
        when (vm.sort) {
            1 -> filtered.sortedByDescending { it.rating }
            2 -> filtered.sortedBy { it.title.lowercase() }
            else -> filtered
        }
    }
    val showHero = vm.query.isBlank() && vm.typeFilter == 0 && vm.genre.isEmpty() && vm.featured.isNotEmpty()

    LazyVerticalGrid(
        columns = GridCells.Adaptive(112.dp),
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item(span = fullSpan) { TopArea(vm) }

        if (showHero) {
            item(span = fullSpan) { Hero(vm.featured) { vm.open(it.id) } }
        }

        item(span = fullSpan) {
            Filters(vm, genres, list.size)
        }

        when {
            vm.loading && all.isEmpty() -> item(span = fullSpan) {
                Box(Modifier.fillMaxWidth().padding(48.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            }
            vm.error != null && all.isEmpty() -> item(span = fullSpan) {
                Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(vm.error.orEmpty(), color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(12.dp))
                    Button(onClick = { vm.refresh() }) { Text("Try again") }
                }
            }
            list.isEmpty() -> item(span = fullSpan) {
                EmptyMessage("No titles found. Try another search or filter.")
            }
            else -> items(list, key = { it.id }) { m ->
                PosterCard(m) { vm.open(m.id) }
            }
        }
    }
}

@Composable
private fun TopArea(vm: AppViewModel) {
    val context = LocalContext.current
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = vm.site.siteName.ifBlank { "Flickverse" },
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.weight(1f),
            )
            IconButton(onClick = { vm.refresh() }) {
                Icon(Icons.Default.Refresh, contentDescription = "Refresh")
            }
        }
        OutlinedTextField(
            value = vm.query,
            onValueChange = { vm.query = it },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            placeholder = { Text("Search movies and series") },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
            trailingIcon = {
                if (vm.query.isNotEmpty()) {
                    IconButton(onClick = { vm.query = "" }) {
                        Icon(Icons.Default.Clear, contentDescription = "Clear")
                    }
                }
            },
        )
        if (vm.site.announcement.isNotBlank()) {
            Notice(vm.site.announcement, onClick = null)
        }
        if (vm.site.adText.isNotBlank()) {
            val link = vm.site.adLink
            val canOpen = link.startsWith("http://", true) || link.startsWith("https://", true)
            Notice(
                text = vm.site.adText,
                onClick = if (canOpen) {
                    { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link))) }
                } else {
                    null
                },
            )
        }
    }
}

@Composable
private fun Notice(text: String, onClick: (() -> Unit)?) {
    val base = Modifier
        .fillMaxWidth()
        .clip(RoundedCornerShape(12.dp))
        .background(MaterialTheme.colorScheme.primaryContainer)
    Text(
        text = text,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onPrimaryContainer,
        modifier = (if (onClick != null) base.clickable(onClick = onClick) else base).padding(12.dp),
    )
}

@Composable
private fun Hero(items: List<Movie>, onOpen: (Movie) -> Unit) {
    val pager = rememberPagerState(pageCount = { items.size })
    Column {
        HorizontalPager(
            state = pager,
            pageSpacing = 12.dp,
            modifier = Modifier.fillMaxWidth(),
        ) { page ->
            val m = items[page]
            Box(
                Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
                    .clip(RoundedCornerShape(20.dp))
                    .clickable { onOpen(m) },
            ) {
                Poster(m, "w780", Modifier.fillMaxSize(), backdrop = true)
                Box(
                    Modifier
                        .fillMaxSize()
                        .background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = 0.8f)))),
                )
                Column(Modifier.align(Alignment.BottomStart).padding(16.dp)) {
                    Text(
                        m.title,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        m.meta,
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White.copy(alpha = 0.75f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
        if (items.size > 1) {
            Row(
                Modifier.fillMaxWidth().padding(top = 8.dp),
                horizontalArrangement = Arrangement.Center,
            ) {
                repeat(items.size) { i ->
                    val selected = pager.currentPage == i
                    Box(
                        Modifier
                            .padding(3.dp)
                            .size(if (selected) 8.dp else 6.dp)
                            .clip(CircleShape)
                            .background(
                                if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline,
                            ),
                    )
                }
            }
        }
    }
}

@Composable
private fun Filters(vm: AppViewModel, genres: List<String>, count: Int) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("All", "Movies", "Series").forEachIndexed { i, label ->
                FilterChip(
                    selected = vm.typeFilter == i,
                    onClick = { vm.typeFilter = i },
                    label = { Text(label) },
                )
            }
        }
        if (genres.isNotEmpty()) {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    FilterChip(
                        selected = vm.genre.isEmpty(),
                        onClick = { vm.genre = "" },
                        label = { Text("All genres") },
                    )
                }
                items(genres) { g ->
                    FilterChip(
                        selected = vm.genre == g,
                        onClick = { vm.genre = if (vm.genre == g) "" else g },
                        label = { Text(g) },
                    )
                }
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = "$count titles",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.weight(1f),
            )
            SortMenu(vm)
        }
    }
}

@Composable
private fun SortMenu(vm: AppViewModel) {
    var open by remember { mutableStateOf(false) }
    val labels = listOf("Newest", "Top rated", "Name A–Z")
    Box {
        TextButton(onClick = { open = true }) { Text("Sort: ${labels[vm.sort]}") }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            labels.forEachIndexed { i, label ->
                DropdownMenuItem(
                    text = { Text(label) },
                    onClick = {
                        vm.sort = i
                        open = false
                    },
                )
            }
        }
    }
}
