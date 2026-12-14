package com.flickverse.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.flickverse.app.AppViewModel

@Composable
fun SavedScreen(vm: AppViewModel) {
    val ids = if (vm.savedTab == 0) vm.myList else vm.later
    val list = vm.movies.filter { it.id in ids }

    Column(Modifier.fillMaxSize()) {
        Text(
            "Saved",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 8.dp),
        )
        TabRow(selectedTabIndex = vm.savedTab, containerColor = MaterialTheme.colorScheme.background) {
            Tab(selected = vm.savedTab == 0, onClick = { vm.savedTab = 0 }, text = { Text("My List") })
            Tab(selected = vm.savedTab == 1, onClick = { vm.savedTab = 1 }, text = { Text("Watch Later") })
        }
        LazyVerticalGrid(
            columns = GridCells.Adaptive(112.dp),
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (list.isEmpty()) {
                item(span = { GridItemSpan(maxLineSpan) }) {
                    EmptyMessage(
                        if (vm.savedTab == 0) "Nothing in your list yet. Open a title and tap My List."
                        else "Nothing saved for later yet. Open a title and tap Watch later.",
                        Modifier.fillMaxWidth(),
                    )
                }
            } else {
                items(list, key = { it.id }) { m -> PosterCard(m) { vm.open(m.id) } }
            }
        }
    }
}
