package com.tracelab.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.URL

class AppUpdaterTest {
  @Test
  fun extractsVersionFromGitHubLatestReleaseRedirect() {
    assertEquals(
      "v1.2.14",
      AppUpdater.releaseTagFromUrl(
        URL("https://github.com/Radityaa06/DSA-Visual-Lab/releases/tag/v1.2.14"),
      ),
    )
    assertNull(
      AppUpdater.releaseTagFromUrl(
        URL("https://api.github.com/repos/Radityaa06/DSA-Visual-Lab/releases/latest"),
      ),
    )
    assertNull(
      AppUpdater.releaseTagFromUrl(
        URL("https://github.com/attacker/repo/releases/tag/v9.9.9"),
      ),
    )
  }

  @Test
  fun detectsNewerSemanticVersions() {
    assertTrue(AppUpdater.isNewerVersion("v1.0.2", "1.0.1"))
    assertTrue(AppUpdater.isNewerVersion("v1.1.0", "1.0.9"))
    assertTrue(AppUpdater.isNewerVersion("2.0.0", "1.9.9"))
    assertTrue(AppUpdater.isNewerVersion("v1.10.0", "1.2.0"))
  }

  @Test
  fun rejectsEqualOrOlderVersions() {
    assertFalse(AppUpdater.isNewerVersion("v1.0.1", "1.0.1"))
    assertFalse(AppUpdater.isNewerVersion("1.0.1", "v1.0.1"))
    assertFalse(AppUpdater.isNewerVersion("v1.0.0", "1.0.1"))
    assertFalse(AppUpdater.isNewerVersion("0.9.9", "1.0.0"))
  }
}
