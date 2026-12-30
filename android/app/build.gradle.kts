plugins {
    id("com.android.application") version "8.13.0"
}

// 署名鍵は公開リポジトリに置かない。環境変数で渡す
val keystore: String? = System.getenv("KEYSTORE_FILE")

android {
    namespace = "io.github.siraisitaro.degreedojo"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.siraisitaro.degreedojo"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }

    if (keystore != null) {
        signingConfigs.create("release") {
            storeFile = file(keystore)
            storePassword = System.getenv("KEYSTORE_PASSWORD")
            keyAlias = "degree-dojo"
            keyPassword = System.getenv("KEYSTORE_PASSWORD")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0")
}
