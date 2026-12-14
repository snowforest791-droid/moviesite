package com.flickverse.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val DarkColors = darkColorScheme(
    primary = Color(0xFFFF6B3D),
    onPrimary = Color(0xFF1A0A04),
    primaryContainer = Color(0xFF4A1D0E),
    onPrimaryContainer = Color(0xFFFFDBD0),
    secondaryContainer = Color(0xFF2A2F40),
    onSecondaryContainer = Color(0xFFE7E9F2),
    background = Color(0xFF0E1016),
    onBackground = Color(0xFFEDEEF2),
    surface = Color(0xFF161922),
    onSurface = Color(0xFFEDEEF2),
    surfaceVariant = Color(0xFF222633),
    onSurfaceVariant = Color(0xFFA6ABBA),
    outline = Color(0xFF3A3F50),
    outlineVariant = Color(0xFF2B3040),
)

private val LightColors = lightColorScheme(
    primary = Color(0xFFE53600),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFFFE3DA),
    onPrimaryContainer = Color(0xFF5A1500),
    secondaryContainer = Color(0xFFECEDF2),
    onSecondaryContainer = Color(0xFF1B1E27),
    background = Color(0xFFF7F7F9),
    onBackground = Color(0xFF14161C),
    surface = Color.White,
    onSurface = Color(0xFF14161C),
    surfaceVariant = Color(0xFFEBECF0),
    onSurfaceVariant = Color(0xFF5B6070),
    outline = Color(0xFFCFD2DB),
    outlineVariant = Color(0xFFE2E4EA),
)

/** Follows the phone's light / dark setting. */
@Composable
fun FlickverseTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (isSystemInDarkTheme()) DarkColors else LightColors,
        content = content,
    )
}
