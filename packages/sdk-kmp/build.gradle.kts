import org.jetbrains.kotlin.gradle.targets.js.nodejs.NodeJsEnvSpec
import org.jetbrains.kotlin.gradle.targets.js.nodejs.NodeJsRootPlugin
import org.jetbrains.kotlin.gradle.targets.js.npm.LockFileMismatchReport
import org.jetbrains.kotlin.gradle.targets.js.npm.NpmExtension

plugins {
    kotlin("multiplatform") version "2.5.0"
}

val sdkVersion = providers.gradleProperty("meshtasticSdkVersion").get()

kotlin {
    js {
        browser()
        nodejs()
        binaries.library()
        generateTypeScriptDefinitions()
        useEsModules()
    }
    sourceSets {
        jsMain.dependencies {
            api("org.meshtastic:sdk-core:$sdkVersion")
            api("org.meshtastic:sdk-storage-sqldelight:$sdkVersion")
        }
        jsTest.dependencies {
            implementation(kotlin("test"))
            implementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.11.0")
        }
    }
}

plugins.withType<NodeJsRootPlugin> {
    extensions.configure<NodeJsEnvSpec> { download.set(false) }
    extensions.configure<NpmExtension> {
        packageLockMismatchReport.set(LockFileMismatchReport.NONE)
        reportNewPackageLock.set(false)
    }
}

// The worker core ships as a resource at the root of the sdk-storage-sqldelight js klib.
val sqliteWorkerCore by tasks.registering(Sync::class) {
    val klibs = configurations.named("jsRuntimeClasspath").map { cfg ->
        cfg.incoming.artifactView { lenient(true) }.files.filter { it.name.startsWith("storage-sqldelight-js") }
    }
    from(klibs.map { files -> files.map { zipTree(it) } }) { include("sqlite-opfs-worker-core.mjs") }
    into(layout.buildDirectory.dir("sqlite-worker-core"))
}
