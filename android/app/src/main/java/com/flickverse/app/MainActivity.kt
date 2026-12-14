package com.flickverse.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Home
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import com.flickverse.app.ui.ContactScreen
import com.flickverse.app.ui.DetailScreen
import com.flickverse.app.ui.FlickverseTheme
import com.flickverse.app.ui.HomeScreen
import com.flickverse.app.ui.PlayerScreen
import com.flickverse.app.ui.SavedScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            FlickverseTheme {
                FlickverseApp()
            }
        }
    }
}

@Composable
private fun FlickverseApp(vm: AppViewModel = viewModel()) {
    val player = vm.player
    val detailId = vm.detailStack.lastOrNull()
    val detail = detailId?.let { id -> vm.movies.firstOrNull { it.id == id } }

    BackHandler(enabled = player == null && detailId != null) { vm.back() }

    Box(Modifier.fillMaxSize()) {
        val tabs = listOf("Home", "Saved", "Contact")
        val icons = listOf(Icons.Default.Home, Icons.Default.Favorite, Icons.Default.Email)

        Scaffold(
            bottomBar = {
                NavigationBar {
                    tabs.forEachIndexed { i, label ->
                        NavigationBarItem(
                            selected = vm.tab == i,
                            onClick = { vm.tab = i },
                            icon = { Icon(icons[i], contentDescription = label) },
                            label = { Text(label) },
                        )
                    }
                }
            },
        ) { inner ->
            Box(Modifier.padding(inner).fillMaxSize()) {
                when (vm.tab) {
                    0 -> HomeScreen(vm)
                    1 -> SavedScreen(vm)
                    else -> ContactScreen(vm)
                }
            }
        }

        if (detail != null) DetailScreen(vm, detail)

        if (player != null) PlayerScreen(player) { vm.player = null }
    }
}
