package expo.modules.vedokfileutils

import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.net.URI
import java.security.MessageDigest

private const val STREAM_CHUNK_SIZE = 1_048_576 // 1 MiB

class VedokFileUtilsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("VedokFileUtils")

    AsyncFunction("sha256File") { rawUri: String ->
      val file = resolveLocalFile(rawUri)
      if (!file.exists() || !file.isFile) {
        throw CodedException("ERR_FILE_NOT_FOUND", "File not found at path: ${file.path}", null)
      }

      val digest = MessageDigest.getInstance("SHA-256")
      val buffer = ByteArray(STREAM_CHUNK_SIZE)
      BufferedInputStream(FileInputStream(file), STREAM_CHUNK_SIZE).use { input ->
        while (true) {
          val read = input.read(buffer)
          if (read == -1) break
          digest.update(buffer, 0, read)
        }
      }

      val hashBytes = digest.digest()
      val hex = StringBuilder(hashBytes.size * 2)
      for (b in hashBytes) {
        hex.append(String.format("%02x", b))
      }
      hex.toString()
    }

    AsyncFunction("setExcludedFromBackup") { rawUri: String ->
      // Android cloud backup exclusion is enforced globally via plugins/withNoBackup.js
      // (android:allowBackup="false", data_extraction_rules.xml, backup_rules.xml).
      val file = resolveLocalFile(rawUri)
      if (!file.exists()) {
        throw CodedException("ERR_FILE_NOT_FOUND", "Path not found: ${file.path}", null)
      }
      true
    }
  }

  private fun resolveLocalFile(rawUri: String): File {
    return when {
      rawUri.startsWith("file://") -> File(URI(rawUri))
      rawUri.contains("://") -> throw CodedException(
        "ERR_INVALID_URI",
        "Only local file:// URIs or filesystem paths are supported.",
        null,
      )
      else -> File(rawUri)
    }
  }
}
