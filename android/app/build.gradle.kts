plugins {
  alias(libs.plugins.android.application)
  alias(libs.plugins.compose.compiler)
  alias(libs.plugins.kotlin.serialization)
}

android {
  namespace = "com.tracelab.app"
  compileSdk = 36
  defaultConfig {
    applicationId = "com.tracelab.app"
    minSdk = 24
    targetSdk = 36
    versionCode = System.getenv("TRACELAB_VERSION_CODE")?.toIntOrNull() ?: 2
    versionName = System.getenv("TRACELAB_VERSION_NAME") ?: "1.0.1"
  }

  val keystorePath = System.getenv("TRACELAB_KEYSTORE_FILE")
    ?: "${System.getProperty("user.home")}/.android/tracelab-release.keystore"
  val keystoreFile = file(keystorePath)
  val keystorePass = System.getenv("TRACELAB_KEYSTORE_PASS") ?: "TraceLabRel2026!"
  val keyAliasName = System.getenv("TRACELAB_KEY_ALIAS") ?: "tracelab"
  val keyPassValue = System.getenv("TRACELAB_KEY_PASS") ?: keystorePass

  signingConfigs {
    if (keystoreFile.exists()) {
      create("release") {
        storeFile = keystoreFile
        storePassword = keystorePass
        keyAlias = keyAliasName
        keyPassword = keyPassValue
      }
    }
  }

  buildTypes {
    release {
      isMinifyEnabled = false
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
      signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
    }
  }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  buildFeatures {
    compose = true
    aidl = false
    buildConfig = true
    shaders = false
  }

  packaging {
    resources {
      excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }
  }
}

kotlin {
  jvmToolchain(17)
}

val syncWebAssets by tasks.registering(Sync::class) {
  from(rootProject.file("../frontend")) {
    exclude("assets/liquidGL.js")
  }
  into(file("src/main/assets/www"))
}

tasks.named("preBuild").configure {
  dependsOn(syncWebAssets)
}

dependencies {
  val composeBom = platform(libs.androidx.compose.bom)
  implementation(composeBom)
  androidTestImplementation(composeBom)

  // WebView AssetLoader for bundling TraceLab web app offline inside APK
  implementation(libs.androidx.webkit)

  // Core Android dependencies
  implementation(libs.androidx.core.ktx)
  implementation(libs.androidx.lifecycle.runtime.ktx)
  implementation(libs.androidx.activity.compose)

  // Arch Components
  implementation(libs.androidx.lifecycle.runtime.compose)
  implementation(libs.androidx.lifecycle.viewmodel.compose)

  // Compose
  implementation(libs.androidx.compose.ui)
  implementation(libs.androidx.compose.ui.tooling.preview)
  implementation(libs.androidx.compose.material3)
  // Tooling
  debugImplementation(libs.androidx.compose.ui.tooling)
  // Instrumented tests
  androidTestImplementation(libs.androidx.compose.ui.test.junit4)
  debugImplementation(libs.androidx.compose.ui.test.manifest)

  // Local tests: jUnit, coroutines, Android runner
  testImplementation(libs.junit)
  testImplementation(libs.kotlinx.coroutines.test)

  // Instrumented tests: jUnit rules and runners
  androidTestImplementation(libs.androidx.test.core)
  androidTestImplementation(libs.androidx.test.ext.junit)
  androidTestImplementation(libs.androidx.test.runner)
  androidTestImplementation(libs.androidx.test.espresso.core)

  // Navigation
  implementation(libs.androidx.navigation3.ui)
  implementation(libs.androidx.navigation3.runtime)
  implementation(libs.androidx.lifecycle.viewmodel.navigation3)
}
